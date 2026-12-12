import { sessionReview, sessionSummary } from './session-review.mjs';
import { randomUUID } from 'node:crypto';
import { approve, deterministicPlanner, plannerInput, readApproval, validatePlan, validateSession } from '../assisted-journey/plan.mjs';
import { discover, staticReads, workflowFromApproval, workflowLimits } from '../assisted-journey/browser.mjs';
import { runWorkflow } from '../outcome-core/src/workflow.ts';
import { savedReport, sdkVersion, workflowReport } from '../cli/report.mjs';
import { anthropicPlan, instruction, modelDraft } from './anthropic.mjs';
import { classifyEvidence } from '../outcome-core/src/evidence.ts';
import { parseExecutionDiagnostic } from '../../apps/local-dashboard/src/execution.ts';
import { parseLabels, parseReport } from '../../apps/local-dashboard/src/report.ts';
import { outcomeFindings } from '../assisted-journey/agent.mjs';
import { adaptiveAgent } from './adaptive-agent.mjs';
import { adaptiveTools, personas } from '../mcp-server/adaptive-tools.mjs';
import { externalAgent } from './external-agent.mjs';
import { provenance } from '../mcp-server/tools.mjs';
import { isDeepStrictEqual } from 'node:util';

const fail = (code) => { throw new Error(code); };
const exact = (value, keys) => {
  if (!value || Object.getPrototypeOf(value) !== Object.prototype || Object.keys(value).length !== keys.length ||
      keys.some((key) => !Object.hasOwn(value, key))) fail('INVALID_COMMAND');
};

export function createSession(project, model, hooks = {}, storage, access) {
  const { id, name, integrationRevision, scope: base, defaults, observers, fixture } = project;
  const completionTargets = project.completionTargets ?? (project.completionTarget ? [project.completionTarget] : []);
  const { fixtureModule: _module, ...publicScope } = base;
  const capabilities = { project: { id, name, ...publicScope, defaults, observers, templateLabel: project.templateLabel,
    fixtureNote: project.fixtureNote, generic: project.generic, defaultPersona: project.defaultPersona, completionTargets },
    model: Boolean(model.key && model.model) };
  const contractKey = (expected) => JSON.stringify(expected.map(({ id, role, count, fields }) =>
    [id, role, count, Object.keys(fields).sort().map((key) => [key, fields[key]])]));
  const stored = storage?.workspace.read(id);
  const revisions = new Map(stored?.revisions ?? []);
  const revisionKey = (revision) => integrationRevision + '/' + revision;
  const declaredSignature = (revision) => revisions.get(revisionKey(revision))?.signature ??
    (revision === base.contractRevision ? contractKey(defaults) : undefined);
  if (declaredSignature(base.contractRevision) !== contractKey(defaults)) fail('CONTRACT_REVISION_CONFLICT');
  const persist = (operation) => storage?.workspace.update(id, storage.settings, operation);
  let discovered;
  let preview;
  let review;
  let active;
  let adaptive;
  const reports = (stored?.reports ?? []).flatMap((entry) => {
    try {
      const report = parseReport(JSON.stringify(entry.report));
      if (!report.metadata?.contractRevision || report.workflowId !== base.workflowId) return [];
      const { contractRevision, contractBinding } = report.metadata;
      if (contractBinding && ![...revisions].some(([key, binding]) =>
        key.endsWith('/' + contractRevision) && binding?.id === contractBinding)) return [];
      const labelKey = contractBinding ?? contractRevision;
      parseLabels(JSON.stringify({ schemaVersion: 1, project: name, workflows: { [base.workflowId]: { [labelKey]: entry.sourceMap } } }));
      const details = (Array.isArray(entry.details) ? entry.details : []).flatMap((item) =>
        report.collection.some(({ ref }) => ref === item?.ref) && /^field-\d{1,2}$/u.test(item.field) &&
          observers.some(({ fields }) => fields.includes(item.label)) ? [{ ref: item.ref, field: item.field, label: item.label }] : []);
      const parsed = provenance.safeParse(entry.origin);
      const origin = parsed.success && contractBinding ? parsed.data : undefined;
      const execution = ['FAILED', 'TIMED_OUT'].includes(report.journey) ? parseExecutionDiagnostic(entry.execution) : undefined;
      return [{ report, sourceMap: entry.sourceMap, details, execution, origin }];
    } catch { return []; }
  });
  const journeys = stored?.journeys ?? [];
  const candidates = new Map((stored?.candidates ?? []).map((candidate) => {
    // An approval snapshot belongs to one process. A lost run is never resumed.
    const state = candidate.state === 'EXECUTING' ? 'INTERRUPTED'
      : candidate.state === 'APPROVAL_READY' ? 'APPROVAL_EXPIRED' : candidate.state;
    return [candidate.id, { ...candidate, state }];
  }));
  const sourceLabels = Object.create(null);
  for (const { report, sourceMap } of reports) {
    if (report.metadata.contractBinding) sourceLabels[report.metadata.contractBinding] = sourceMap;
  }
  const publicReport = (report) => {
    if (!storage || report.metadata.contractBinding) return report;
    // Legacy workspace reports have no trusted observer binding.
    const { contractRevision: _revision, ...metadata } = report.metadata;
    return { ...report, metadata };
  };
  const state = () => ({ progress: active?.stage ?? 'IDLE', reports: reports.map(({ report }) => publicReport(report)),
    diagnostics: reports.flatMap(({ report, details, execution }) => details?.length || execution
      ? [{ runId: report.metadata.runId, fields: details, ...(execution ? { execution } : {}) }] : []),
    journeys: journeys.map(({ id, title, updatedAt }) => ({ id, title, updatedAt })),
    labels: { schemaVersion: 1, project: name, workflows: { [base.workflowId]: sourceLabels } } });
  const validEvidence = (plan) => {
    if (plan.expected.some(({ id, role, fields }) => !observers.some((entry) => entry.id === id && entry.role === role &&
        Object.keys(fields).every((name) => entry.fields.includes(name))))) fail('UNKNOWN_OBSERVER');
    return plan;
  };
  const needsObserverPreflight = (plan) => Boolean(fixture.preflight && plan.steps.some(({ action }) => action === 'click') &&
    plan.expected.some(({ id }) => id === 'saved-result'));
  const scopeFor = (revision) => validateSession({ ...discovered.scope, contractRevision: revision });
  const ensureIdle = () => { if (active || adaptive?.running()) fail('BUSY'); };
  const task = (stage, work, candidateId) => {
    ensureIdle();
    const controller = new AbortController();
    const current = { stage, controller, candidateId };
    active = current;
    current.done = Promise.resolve().then(() => work(controller.signal)).finally(() => { active = undefined; });
    return current.done;
  };
  const write = async (candidate, operation = () => {}) => {
    const next = new Map(candidates);
    if (candidate) {
      if (!next.has(candidate.id) && next.size >= 60) fail('WORKSPACE_FULL');
      next.set(candidate.id, candidate);
    }
    await persist((entry) => {
      operation(entry);
      if (candidate) entry.candidates = [...next.values()];
    });
    if (candidate) candidates.set(candidate.id, candidate);
  };
  const lifecycle = (candidate) => ({
    candidateId: candidate.id, journeyId: candidate.journeyId, approvalId: candidate.approvalId,
    state: active?.candidateId === candidate.id && active.stage === 'CANCELLING' ? 'CANCELLING'
      : candidate.state === 'APPROVAL_READY' && review?.id !== candidate.approvalId ? 'APPROVAL_EXPIRED' : candidate.state,
    reviewed: candidate.reviewed ?? null, humanModified: candidate.humanModified ?? false, execution: candidate.execution,
  });
  const candidateFor = (candidateId, journeyId) => {
    const linked = journeyId ? [...candidates.values()].find((candidate) => candidate.journeyId === journeyId) : undefined;
    if (!candidateId) return linked;
    const candidate = candidates.get(candidateId) ?? fail('CANDIDATE_NOT_FOUND');
    if (linked && linked.id !== candidateId || journeyId && candidate.journeyId !== journeyId) fail('INVALID_JOURNEY');
    return candidate;
  };
  const candidateScope = (candidate, plan) => {
    if (project.generic && candidate.registrationRevision !== integrationRevision) fail('PLAN_REVIEW_REQUIRED');
    const scope = validateSession({ ...base, url: candidate.url, objective: candidate.plan.objective,
      contractRevision: plan?.contractRevision });
    if (new URL(scope.url).origin !== new URL(base.url).origin) fail('INVALID_JOURNEY');
    return scope;
  };
  const saveDraft = (candidate, journeyId, title, plan, scope) => {
    const humanModified = candidate && !isDeepStrictEqual({ ...plan, unknowns: [] }, { ...candidate.plan, unknowns: [] });
    const id = candidate?.journeyId ?? journeyId ?? randomUUID();
    const index = journeys.findIndex((entry) => entry.id === id);
    const next = journeys.slice();
    const draft = { id, title: title ?? next[index]?.title ?? 'External AI candidate',
      updatedAt: new Date().toISOString(), plan, url: scope.url, ...(project.generic ? { registrationRevision: integrationRevision } : {}) };
    if (index < 0 && next.length >= 60) fail('WORKSPACE_FULL');
    if (index < 0) next.push(draft);
    else next[index] = draft;
    return { id, next, humanModified };
  };
  const storeDraft = async ({ next }, candidate) => {
    await write(candidate, (entry) => { entry.journeys = next; });
    journeys.splice(0, journeys.length, ...next);
  };
  const openCandidate = async (candidate) => {
    ensureIdle();
    const draft = journeys.find(({ id }) => id === candidate.journeyId);
    const plan = draft?.plan ?? candidate.plan;
    const scope = candidateScope(candidate, plan);
    const validated = validEvidence(validatePlan(plan, scope));
    return task('OPENING_JOURNEY', async () => {
      if (candidate.state === 'HUMAN_REVIEW_REQUIRED') await write({ ...candidate, state: 'IN_REVIEW' });
      review = undefined;
      return { plan: validated, url: scope.url, title: draft?.title ?? 'External AI candidate', journeyId: candidate.journeyId };
    });
  };
  const historyShares = new Set(stored?.historyShares ?? []);
  const historical = (candidateId) => {
    const candidate = candidates.get(candidateId);
    return storage?.workspace.read(id).explorations?.find((entry) =>
      entry.candidateId === candidateId && entry.sessionId === candidate?.exploration?.sessionId);
  };
  const reportEntries = () => reports.map((entry) => ({ ...entry, report: publicReport(entry.report) }));
  const updateCandidate = (candidate) => task('SAVING', () => write(candidate));
  adaptive = adaptiveAgent({ scope: base, fixture, allowed: () => Boolean(access?.allowed(id)),
    ensureIdle: () => { if (active) fail('BUSY'); }, acquire: access?.acquireExploration, persist,
    readHistory({ candidateId, runId }) {
      if (Boolean(candidateId) === Boolean(runId)) fail('INVALID_COMMAND');
      const linked = candidateId ?? reports.find(({ report }) => report.metadata.runId === runId)?.origin?.candidateId;
      if (!historyShares.has(linked)) fail('HISTORY_REVIEW_REQUIRED');
      return historical(linked) ?? fail('EXPLORATION_NOT_FOUND');
    },
    history: stored?.explorations, reports: reportEntries, limits: hooks.adaptiveLimits,
    async createCandidate(contextId, steps, exploration, link) {
      const completion = project.generic && steps.at(-1)?.action === 'click' && completionTargets[0];
      const reviewedSteps = completion ? [...steps, { action: 'wait-visible', locator: completion }] : steps;
      const plan = validatePlan({ schemaVersion: 1, workflowId: base.workflowId, contractRevision: base.contractRevision,
        objective: base.objective, steps: reviewedSteps, preconditions: [], uiOutcomes: [], savedEvidence: [],
        unknowns: ['Review the observed interactions and declare trusted outcome expectations.'], expected: [] }, base);
      const candidate = { id: randomUUID(), contextId, plan, url: base.url, exploration, ...(project.generic ? { registrationRevision: integrationRevision } : {}),
        actions: plan.steps.map((step, index) => ({ ref: `action-${index + 1}`, step })), hypotheses: [],
        cleared: false, requested: true, state: 'HUMAN_REVIEW_REQUIRED', journeyId: null, approvalId: null, execution: null };
      await task('SAVING', () => write(candidate, (entry) => link(entry, candidate.id)));
      return candidate.id;
    },
  });
  const external = externalAgent({ discovery: () => discovered, completionTargets, command, ensureIdle, registrationRevision: project.generic ? integrationRevision : undefined,
    allowed: () => Boolean(access?.allowed(id)), lastSeen: () => access?.lastSeen(id) ?? null,
    candidates, lifecycle, openCandidate, updateCandidate, reportEntries, historyShares });
  async function command(action, payload) {
    if (action === 'testingsessions' || action === 'sessionreport') {
      exact(payload, action === 'testingsessions' ? [] : ['sessionId']);
      const archived = storage?.workspace.read(id).explorations ?? [];
      const current = adaptive.localSession();
      const available = (current ? [...archived.filter(({ sessionId }) => sessionId !== current.sessionId), current] : archived)
        .slice().reverse();
      if (action === 'testingsessions') return { sessions: available.map(sessionSummary) };
      const session = available.find(({ sessionId }) => sessionId === payload.sessionId);
      if (!session) fail('EXPLORATION_NOT_FOUND');
      const candidate = candidates.get(session.candidateId);
      const view = current?.sessionId === session.sessionId ? current : adaptive.localArchive(session);
      return sessionReview(view, candidate ? lifecycle(candidate) : null, reportEntries());
    }
    if (action === 'sharehistory') {
      exact(payload, ['candidateId', 'shared']);
      if (typeof payload.shared !== 'boolean' || !access?.allowed(id) || !historical(payload.candidateId)) fail('HISTORY_REVIEW_REQUIRED');
      const next = new Set(historyShares);
      if (payload.shared) next.add(payload.candidateId);
      else next.delete(payload.candidateId);
      await task('SAVING', async () => {
        await persist((entry) => { entry.historyShares = [...next]; });
        historyShares.clear();
        for (const candidateId of next) historyShares.add(candidateId);
      });
      return { shared: payload.shared };
    }
    if (['adaptivestate', 'adaptivepreview', 'adaptiverelease', 'adaptivecancel'].includes(action)) {
      exact(payload, action === 'adaptivepreview' ? ['persona'] : action === 'adaptiverelease' ? ['reviewId'] : []);
      if (action === 'adaptivepreview' && !personas.safeParse(payload.persona).success) fail('INVALID_COMMAND');
      return adaptive.dashboard(action, payload);
    }
    if (['externalstate', 'externalpreview', 'externalrelease', 'externalrevoke', 'externalclear', 'externalload'].includes(action)) {
      exact(payload, ['externalclear', 'externalload'].includes(action) ? ['contextId', 'candidateId'] :
        action === 'externalrelease' ? ['contextId'] : action === 'externalpreview' ? ['mode'] : []);
      if (action === 'externalpreview' && !['structural', 'semantic'].includes(payload.mode)) fail('INVALID_COMMAND');
      return external.dashboard(action, payload);
    }
    if (action === 'agentstate') {
      exact(payload, []);
      return { session: stored?.agent ?? null, findings: outcomeFindings(reports.map(({ report }) => report)) };
    }
    if (action === 'state' || action === 'cancel') {
      exact(payload, []);
      if (action === 'cancel') {
        active?.controller.abort();
        adaptive.cancel();
        if (active) active.stage = 'CANCELLING';
      }
      return state();
    }
    if (action === 'discover') {
      exact(payload, ['id', 'url', 'objective']);
      ensureIdle();
      if (payload.id !== id || typeof payload.url !== 'string') fail('INVALID_PROJECT');
      const scope = validateSession({ ...base, url: payload.url, objective: payload.objective });
      if (new URL(scope.url).origin !== new URL(base.url).origin) fail('INVALID_PROJECT');
      discovered = preview = review = undefined;
      return task('DISCOVERING', async (signal) => {
        const bounded = AbortSignal.any([signal, AbortSignal.timeout(30_000)]);
        const seed = await fixture.setup('discovery', bounded);
        const inventory = await (hooks.discover ?? discover)(scope, seed, bounded, { multiple: true });
        if (bounded.aborted) fail('CANCELLED');
        discovered = { scope, inventory };
        return { inventory };
      });
    }
    ensureIdle();
    if (action === 'openjourney') {
      exact(payload, ['id']);
      const entry = journeys.find(({ id }) => id === payload.id);
      if (!entry) fail('INVALID_JOURNEY');
      if (project.generic && entry.registrationRevision !== integrationRevision) fail('PLAN_REVIEW_REQUIRED');
      const scope = validateSession({ ...base, url: entry.url ?? base.url, objective: entry.plan.objective,
        contractRevision: entry.plan.contractRevision });
      if (new URL(scope.url).origin !== new URL(base.url).origin) fail('INVALID_JOURNEY');
      const plan = validEvidence(validatePlan(entry.plan, scope));
      discovered = { scope, inventory: { pages: [] } };
      preview = review = undefined;
      return { plan, url: scope.url, title: entry.title, candidateId: candidateFor(null, entry.id)?.id ?? null };
    }
    if (action === 'savejourney') {
      if (!payload) fail('INVALID_COMMAND');
      exact(payload, ['id', 'title', 'plan', ...(Object.hasOwn(payload, 'candidateId') ? ['candidateId'] : [])]);
      if (typeof payload.title !== 'string' || !/^[\p{L}\p{N}][\p{L}\p{N} &'().-]{0,63}$/u.test(payload.title)) fail('INVALID_JOURNEY');
      if (payload.id !== null && !journeys.some(({ id }) => id === payload.id)) fail('INVALID_JOURNEY');
      const candidate = candidateFor(payload.candidateId, payload.id);
      if (!candidate && !discovered) fail('DISCOVERY_REQUIRED');
      const scope = candidate ? candidateScope(candidate, payload.plan) : scopeFor(payload.plan?.contractRevision);
      const plan = validEvidence(validatePlan(payload.plan, scope));
      const draft = saveDraft(candidate, payload.id, payload.title, plan, scope);
      return task('SAVING', async () => {
        await storeDraft(draft, candidate && { ...candidate, journeyId: draft.id, state: 'SAVED', approvalId: null, reviewed: null, humanModified: draft.humanModified });
        review = undefined;
        return { id: draft.id };
      });
    }
    if (!discovered && !['review', 'execute'].includes(action)) fail('DISCOVERY_REQUIRED');
    if (action === 'generate') {
      exact(payload, ['provider', 'revision', 'previewId']);
      const scope = scopeFor(payload.revision);
      const input = plannerInput(scope, discovered.inventory);
      review = undefined;
      if (payload.provider === 'deterministic' && payload.previewId === null) {
        preview = undefined;
        return { provider: 'deterministic', plan: validatePlan(deterministicPlanner(input), scope) };
      }
      if (payload.provider !== 'anthropic' || typeof payload.previewId !== 'string' ||
          preview?.id !== payload.previewId || preview.revision !== payload.revision) fail('PREVIEW_REQUIRED');
      const selection = preview;
      preview = undefined;
      return task('GENERATING', async (signal) => {
        const result = await (hooks.model ?? anthropicPlan)(selection.input, { ...model, signal });
        if (signal.aborted) fail('CANCELLED');
        try {
          return { provider: 'anthropic', plan: validEvidence(validatePlan(modelDraft(input, result), scope)) };
        } catch { fail('MODEL_INVALID_OUTPUT'); }
      });
    }
    if (action === 'preview') {
      exact(payload, ['revision']);
      if (!capabilities.model) fail('MODEL_UNAVAILABLE');
      const input = { ...plannerInput(scopeFor(payload.revision), discovered.inventory), approvedButtons: base.clicks,
        permittedPages: base.pages, syntheticFiles: base.fileInputs,
        inputFixtures: (base.inputs ?? []).map(({ id, entries }) => ({ id, fixtures: entries.map((entry) => entry.id) })),
        selectFixtures: (base.selects ?? []).map(({ id, entries }) => ({ id, fixtures: entries.map((entry) => entry.id) })),
        registeredSources: observers.map(({ id, role, fields }) => ({ id, role, fields })) };
      preview = { id: randomUUID(), input, revision: payload.revision };
      return { ...preview, model: model.model, instruction };
    }
    if (action === 'review') {
      if (!payload) fail('INVALID_COMMAND');
      exact(payload, ['plan', 'resolved', ...['candidateId', 'journeyId'].filter((key) => Object.hasOwn(payload, key))]);
      review = undefined;
      if (payload.resolved !== true) fail('PLAN_REVIEW_REQUIRED');
      const candidate = candidateFor(payload.candidateId, payload.journeyId);
      if (!candidate && !discovered) fail('DISCOVERY_REQUIRED');
      const scope = candidate ? candidateScope(candidate, payload.plan) : scopeFor(payload.plan?.contractRevision);
      const plan = validEvidence(validatePlan({ ...payload.plan, unknowns: [] }, scope, { approved: true }));
      if (completionTargets.length && plan.steps.some(({ action, locator }) => action === 'wait-visible' &&
        !completionTargets.some(({ role, name }) => role === locator.role && name === locator.name))) fail('INVALID_WAIT_TARGET');
      const signature = contractKey(plan.expected);
      const previous = declaredSignature(scope.contractRevision);
      if (previous !== undefined && previous !== signature) fail('CONTRACT_REVISION_CONFLICT');
      if (!revisions.has(revisionKey(scope.contractRevision)) && revisions.size >= 100) fail('REVISION_LIMIT');
      const snapshot = approve(plan, scope, `approve ${scope.workflowId} ${scope.contractRevision}`);
      const approvalId = randomUUID();
      const prepared = { id: approvalId, snapshot, signature };
      if (needsObserverPreflight(plan)) {
        prepared.observerPreflight = await task('CHECKING_OBSERVER', async (signal) => {
          const code = await fixture.preflight(signal);
          if (signal.aborted) fail('CANCELLED');
          return code;
        });
      }
      if (candidate) {
        const draft = saveDraft(candidate, null, null, plan, scope);
        prepared.origin = { candidateId: candidate.id, journeyId: draft.id, approvalId,
          reviewedPlanRevision: snapshot.checksum,
          humanModified: draft.humanModified };
        await task('SAVING', () => storeDraft(draft, { ...candidate, journeyId: draft.id, approvalId,
          state: 'APPROVAL_READY', reviewed: prepared.origin, humanModified: draft.humanModified }));
      }
      review = prepared;
      return structuredClone({ id: approvalId, plan: snapshot.plan, url: snapshot.scope.url, journeyId: prepared.origin?.journeyId,
        ...(prepared.observerPreflight && { observerPreflight: prepared.observerPreflight }),
        pages: snapshot.scope.pages, routes: snapshot.scope.requests, staticReads: base.adaptive?.exact ? { resourceTypes: [], prefixes: [], paths: [] } : staticReads, limits: workflowLimits });
    }
    if (action === 'execute') {
      if (!discovered && !review && !candidates.size) fail('DISCOVERY_REQUIRED');
      const override = payload && Object.hasOwn(payload, 'allowUnverifiedObserver');
      exact(payload, ['id', 'approved', ...(override ? ['allowUnverifiedObserver'] : [])]);
      if (override && payload.allowUnverifiedObserver !== true) fail('INVALID_COMMAND');
      if (payload.approved !== true || !review || review.id !== payload.id) fail('PLAN_REVIEW_REQUIRED');
      const { snapshot, signature, origin } = review;
      const scope = snapshot.scope;
      const plan = readApproval(snapshot, scope);
      const key = revisionKey(scope.contractRevision);
      const binding = revisions.get(key) ?? { signature, id: randomUUID() };
      const nextRevisions = new Map(revisions).set(key, binding);
      const labelKey = storage ? binding.id : scope.contractRevision;
      const sourceMap = Object.fromEntries(plan.expected.map(({ id }, index) =>
        [`source-${index + 1}`, observers.find((observer) => observer.id === id).label]));
      let operation = { step: null, action: 'journey' };
      const candidate = origin ? candidates.get(origin.candidateId) : null;
      const runId = randomUUID();
      const running = candidate && { ...candidate, state: 'EXECUTING', execution: { ...origin, runId, verdict: null } };
      executionError = undefined;
      const started = Promise.withResolvers();
      const execution = task('RUNNING_JOURNEY', async (signal) => {
        try {
          let observerPreflight;
          if (needsObserverPreflight(plan)) {
            observerPreflight = await fixture.preflight(signal);
            if (signal.aborted) fail('CANCELLED');
            const allowed = observerPreflight !== 'MARKER_PRESENT' && override && review.observerPreflight === observerPreflight;
            if (observerPreflight !== 'READY' && !allowed) {
              review.observerPreflight = observerPreflight;
              started.resolve(observerPreflight);
              return;
            }
          }
          await write(running, (entry) => { entry.revisions = [...nextRevisions]; });
          review = undefined;
          started.resolve();
          revisions.set(key, binding);
          sourceLabels[labelKey] = sourceMap;
          const options = (hooks.workflow ?? workflowFromApproval)(scope, plan, fixture, {
            onExecution: (detail) => { operation = detail; },
            observerPreflight,
          });
          const sdk = await sdkVersion();
          const diagnosticCandidates = new Map();
          const wrapped = options.observers.map(({ id, observe }) => ({ id, async observe(context, observerSignal) {
            const value = await observe(context, observerSignal);
            if (!observerSignal.aborted) {
              try {
                const index = plan.expected.findIndex((source) => source.id === id);
                diagnosticCandidates.set(`source-${index + 1}`, fieldDiagnostics(plan.expected[index], value, index));
              } catch { /* diagnostic context stays optional */ }
            }
            return value;
          } }));
          const outcome = await runWorkflow({ ...options, observers: wrapped, signal, async journey(journeySignal) {
            const result = await options.journey(journeySignal);
            if (active && !signal.aborted) active.stage = 'COLLECTING_EVIDENCE';
            return result;
          } });
          const report = savedReport(workflowReport(scope.workflowId, outcome), sdk, scope.contractRevision);
          report.metadata.runId = runId;
          if (storage) report.metadata.contractBinding = binding.id;
          const details = outcome.decision.assessments.flatMap(({ ref, reason }) =>
            reason === 'SOURCE_FIELD_MISMATCH' ? diagnosticCandidates.get(ref) ?? [] : []);
          const execution = ['FAILED', 'TIMED_OUT'].includes(outcome.journey)
            ? parseExecutionDiagnostic({ ...operation, reason: outcome.journey === 'TIMED_OUT'
              ? 'JOURNEY_TIMEOUT' : operation.reason ?? 'OPERATION_FAILED' }) : undefined;
          const next = [...reports, { report, sourceMap, details, execution, origin }].slice(-60);
          const completed = running && { ...running, state: outcome.journey === 'CANCELLED' || outcome.collection.some(({ status }) => status === 'CANCELLED')
              ? 'CANCELLED' : 'COMPLETED',
            execution: { ...running.execution, verdict: report.decision.verdict } };
          await write(completed, (entry) => { entry.reports = next; });
          reports.splice(0, reports.length, ...next);
        } catch (error) {
          review = undefined;
          started.reject(error);
          if (running && candidates.get(running.id) === running) {
            const failed = { ...running, state: signal.aborted ? 'CANCELLED' : 'EXECUTION_FAILED' };
            try { await write(failed); } catch { candidates.set(failed.id, failed); }
          }
          throw error;
        }
      }, candidate?.id).catch(() => { executionError = 'EXECUTION_FAILED'; });
      const blockedObserver = await started.promise;
      if (blockedObserver) {
        await execution;
        return { ...state(), blockedObserver };
      }
      return state();
    }
    fail('INVALID_COMMAND');
  }
  let executionError;
  return { capabilities, discoveryProposals: adaptive.discoveryProposals, external: { ...external, tool: (name, args, signal) => Object.hasOwn(adaptiveTools, name)
    ? adaptive.tool(name, args, signal) : external.tool(name, args, signal) }, async command(action, payload) {
    const result = await command(action, payload);
    return action === 'state' && executionError ? { ...result, error: executionError } : result;
  }, busy: () => Boolean(active) || adaptive.running(),
    cancel: () => { active?.controller.abort(); adaptive.cancel(); },
    settle: () => Promise.allSettled([active?.done, adaptive.settle()]) };
}

function fieldDiagnostics(source, observation, index) {
  if (!observation || ![Object.prototype, null].includes(Object.getPrototypeOf(observation))) return [];
  // Preserve property descriptors so the existing classifier can reject accessors without invoking them.
  const data = Object.defineProperties({}, { ...Object.getOwnPropertyDescriptors(observation),
    id: { value: source.id, enumerable: true }, role: { value: source.role, enumerable: true } });
  return Object.keys(source.fields).sort().flatMap((field, position) => {
    const result = classifyEvidence({ journey: 'EXECUTED',
      expected: [{ ...source, fields: { [field]: source.fields[field] } }], observations: [data] });
    return result.assessments[0]?.reason === 'SOURCE_FIELD_MISMATCH'
      ? [{ ref: `source-${index + 1}`, field: `field-${position + 1}`, label: field }] : [];
  });
}

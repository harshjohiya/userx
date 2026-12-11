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
import { externalAgent } from './external-agent.mjs';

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
    fixtureNote: project.fixtureNote, completionTargets },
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
      const execution = ['FAILED', 'TIMED_OUT'].includes(report.journey) ? parseExecutionDiagnostic(entry.execution) : undefined;
      return [{ report, sourceMap: entry.sourceMap, details, execution }];
    } catch { return []; }
  });
  const journeys = stored?.journeys ?? [];
  const sourceLabels = Object.create(null);
  for (const { report, sourceMap } of reports) {
    if (report.metadata.contractBinding) sourceLabels[report.metadata.contractBinding] = sourceMap;
  }
  const state = () => ({ progress: active?.stage ?? 'IDLE', reports: reports.map(({ report }) => {
    if (!storage || report.metadata.contractBinding) return report;
    // Legacy workspace reports have no trusted observer binding.
    const { contractRevision: _revision, ...metadata } = report.metadata;
    return { ...report, metadata };
  }),
    diagnostics: reports.flatMap(({ report, details, execution }) => details?.length || execution
      ? [{ runId: report.metadata.runId, fields: details, ...(execution ? { execution } : {}) }] : []),
    journeys: journeys.map(({ id, title, updatedAt }) => ({ id, title, updatedAt })),
    labels: { schemaVersion: 1, project: name, workflows: { [base.workflowId]: sourceLabels } } });
  const validEvidence = (plan) => {
    if (plan.expected.some(({ id, role, fields }) => !observers.some((entry) => entry.id === id && entry.role === role &&
        Object.keys(fields).every((name) => entry.fields.includes(name))))) fail('UNKNOWN_OBSERVER');
    return plan;
  };
  const scopeFor = (revision) => validateSession({ ...discovered.scope, contractRevision: revision });
  const ensureIdle = () => { if (active) fail('BUSY'); };
  const task = async (stage, work) => {
    ensureIdle();
    const controller = new AbortController();
    active = { stage, controller };
    try { return await work(controller.signal); } finally { active = undefined; }
  };
  const external = externalAgent({ discovery: () => discovered, completionTargets, command, ensureIdle,
    allowed: () => Boolean(access?.allowed(id)), lastSeen: () => access?.lastSeen(id) ?? null });
  async function command(action, payload) {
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
      const scope = validateSession({ ...base, url: entry.url ?? base.url, objective: entry.plan.objective,
        contractRevision: entry.plan.contractRevision });
      if (new URL(scope.url).origin !== new URL(base.url).origin) fail('INVALID_JOURNEY');
      const plan = validEvidence(validatePlan(entry.plan, scope));
      discovered = { scope, inventory: { pages: [] } };
      preview = review = undefined;
      return { plan, url: scope.url, title: entry.title };
    }
    if (!discovered) fail('DISCOVERY_REQUIRED');
    if (action === 'savejourney') {
      exact(payload, ['id', 'title', 'plan']);
      if (typeof payload.title !== 'string' || !/^[\p{L}\p{N}][\p{L}\p{N} &'().-]{0,63}$/u.test(payload.title)) fail('INVALID_JOURNEY');
      const existing = journeys.findIndex(({ id }) => id === payload.id);
      if (payload.id !== null && existing < 0) fail('INVALID_JOURNEY');
      if (existing < 0 && journeys.length >= 60) fail('WORKSPACE_FULL');
      const scope = scopeFor(payload.plan?.contractRevision);
      const plan = validEvidence(validatePlan(payload.plan, scope));
      const draft = { id: existing < 0 ? randomUUID() : payload.id, title: payload.title, updatedAt: new Date().toISOString(), plan, url: scope.url };
      const next = journeys.slice();
      if (existing < 0) next.push(draft);
      else next[existing] = draft;
      return task('SAVING', async () => {
        await persist((entry) => { entry.journeys = next; });
        journeys.splice(0, journeys.length, ...next);
        review = undefined;
        return { id: draft.id };
      });
    }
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
      exact(payload, ['plan', 'resolved']);
      review = undefined;
      if (payload.resolved !== true) fail('PLAN_REVIEW_REQUIRED');
      const scope = scopeFor(payload.plan?.contractRevision);
      const plan = validEvidence(validatePlan({ ...payload.plan, unknowns: [] }, scope, { approved: true }));
      if (completionTargets.length && plan.steps.some(({ action, locator }) => action === 'wait-visible' &&
        !completionTargets.some(({ role, name }) => role === locator.role && name === locator.name))) fail('INVALID_WAIT_TARGET');
      const signature = contractKey(plan.expected);
      const previous = declaredSignature(scope.contractRevision);
      if (previous !== undefined && previous !== signature) fail('CONTRACT_REVISION_CONFLICT');
      if (!revisions.has(revisionKey(scope.contractRevision)) && revisions.size >= 100) fail('REVISION_LIMIT');
      const snapshot = approve(plan, scope, `approve ${scope.workflowId} ${scope.contractRevision}`);
      review = { id: randomUUID(), snapshot, signature };
      return structuredClone({ id: review.id, plan: snapshot.plan, url: snapshot.scope.url,
        pages: snapshot.scope.pages, routes: snapshot.scope.requests, staticReads, limits: workflowLimits });
    }
    if (action === 'execute') {
      exact(payload, ['id', 'approved']);
      if (payload.approved !== true || !review || review.id !== payload.id) fail('PLAN_REVIEW_REQUIRED');
      const { snapshot, signature } = review;
      review = undefined;
      const scope = snapshot.scope;
      const plan = readApproval(snapshot, scope);
      const key = revisionKey(scope.contractRevision);
      const binding = revisions.get(key) ?? { signature, id: randomUUID() };
      const nextRevisions = new Map(revisions).set(key, binding);
      const labelKey = storage ? binding.id : scope.contractRevision;
      const sourceMap = Object.fromEntries(plan.expected.map(({ id }, index) =>
        [`source-${index + 1}`, observers.find((observer) => observer.id === id).label]));
      let operation = { step: null, action: 'journey' };
      const options = (hooks.workflow ?? workflowFromApproval)(scope, plan, fixture, {
        onExecution: (detail) => { operation = detail; },
      });
      void task('RUNNING_JOURNEY', async (signal) => {
        await persist((entry) => { entry.revisions = [...nextRevisions]; });
        revisions.set(key, binding);
        sourceLabels[labelKey] = sourceMap;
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
        if (storage) report.metadata.contractBinding = binding.id;
        const details = outcome.decision.assessments.flatMap(({ ref, reason }) =>
          reason === 'SOURCE_FIELD_MISMATCH' ? diagnosticCandidates.get(ref) ?? [] : []);
        const execution = ['FAILED', 'TIMED_OUT'].includes(outcome.journey)
          ? parseExecutionDiagnostic({ ...operation, reason: outcome.journey === 'TIMED_OUT'
            ? 'JOURNEY_TIMEOUT' : operation.reason ?? 'OPERATION_FAILED' }) : undefined;
        const next = [...reports, { report, sourceMap, details, execution }].slice(-60);
        await persist((entry) => { entry.reports = next; });
        reports.splice(0, reports.length, ...next);
        return report;
      }).catch(() => { executionError = 'EXECUTION_FAILED'; });
      executionError = undefined;
      return state();
    }
    fail('INVALID_COMMAND');
  }
  let executionError;
  return { capabilities, external, async command(action, payload) {
    const result = await command(action, payload);
    return action === 'state' && executionError ? { ...result, error: executionError } : result;
  }, busy: () => Boolean(active), cancel: () => active?.controller.abort() };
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

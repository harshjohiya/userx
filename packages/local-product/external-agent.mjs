import { randomUUID } from 'node:crypto';
import { plannerInput, validatePlan } from '../assisted-journey/plan.mjs';
import { modelDraft } from '../assisted-journey/planning-contract.mjs';
import { outcomeFindings } from '../assisted-journey/agent.mjs';
import { comparisonIdentity } from '../../apps/local-dashboard/src/report.ts';
import { planningContext, provenance } from '../mcp-server/tools.mjs';
import { safeText } from './model-context.mjs';

const fail = (code) => { throw new Error(code); };
const lifetime = 30 * 60 * 1000;
const assessments = ({ decision }) => decision.assessments.map(({ ref, role, reason, check }) => ({ ref, role, reason, status: check }));
const summary = ({ metadata, decision }) => ({ runId: metadata.runId, verdict: decision.verdict, journey: decision.journey });

function observedActions(scope, inventory, completionTargets) {
  const { pages } = plannerInput(scope, inventory);
  const steps = (pages ?? []).flatMap(({ path, controls }) => [
    { action: 'navigate', path },
    ...controls.flatMap((control) => {
      if (control.kind === 'control') {
        const locator = { role: control.role, name: control.name };
        return control.role === 'button' && scope.clicks.includes(control.name) ? [{ action: 'click', locator }] : [];
      }
      const { id: inputId } = control;
      if (control.kind === 'file') return [{ action: 'attach', inputId, fixture: scope.fileInputs.find(({ id }) => id === inputId).fixture }];
      const bindings = control.kind === 'input' ? scope.inputs : scope.selects;
      return bindings.find(({ id }) => id === inputId).entries.slice(0, 1).map(({ id: fixture }) =>
        ({ action: control.kind === 'input' ? 'fill' : 'select', inputId, fixture }));
    }),
  ]);
  steps.push(...completionTargets.map((locator) => ({ action: 'wait-visible', locator })));
  return [...new Map(steps.map((step) => [stepKey(step), step])).values()].slice(0, 120)
    .map((step, index) => ({ ref: `action-${index + 1}`, step }));
}

const stepKey = (step) => JSON.stringify([step.action, step.path ?? step.inputId ?? step.locator?.role, step.fixture ?? step.locator?.name]);

export function externalAgent({ discovery, completionTargets, command, ensureIdle, allowed, lastSeen,
  candidates, updateCandidate, lifecycle, openCandidate, reportEntries, historyShares, registrationRevision }) {
  let latest, shared, validation;
  const fresh = (entry) => entry && entry.discovery === discovery() && entry.expires > Date.now();
  const release = (contextId) => {
    if (!fresh(shared)) fail(shared ? 'STALE_CONTEXT' : 'CONTEXT_REVIEW_REQUIRED');
    if (contextId && shared.input.contextId !== contextId) fail('STALE_CONTEXT');
    return shared;
  };
  const byId = (id) => candidates.get(id) ?? fail('CANDIDATE_NOT_FOUND');
  const selected = (contextId, id) => {
    release(contextId);
    const candidate = byId(id);
    if (candidate.contextId !== contextId) fail('STALE_CONTEXT');
    return candidate;
  };
  const approval = (candidate) => candidate?.requested && lifecycle(candidate).state === 'HUMAN_REVIEW_REQUIRED'
    ? { candidateId: candidate.id, state: 'HUMAN_REVIEW_REQUIRED' } : null;
  const invalidate = () => { latest = shared = validation = undefined; };
  return {
    reviewed: () => Boolean(fresh(shared)),
    async dashboard(action, payload) {
      if (action === 'externalstate') {
        const evidence = new Map(reportEntries().filter(({ origin }) => origin)
          .map(({ report }) => [report.metadata.runId, assessments(report)]));
        const visible = [...candidates.values()].reverse().map((candidate) => ({
          id: candidate.id, contextId: candidate.contextId, actions: candidate.actions, hypotheses: candidate.hypotheses,
          cleared: candidate.cleared, approvalRequested: Boolean(approval(candidate)),
          exploration: candidate.exploration ?? null, historyShared: historyShares.has(candidate.id),
          canClear: fresh(shared) && shared.input.contextId === candidate.contextId && candidate.state === 'HUMAN_REVIEW_REQUIRED',
          ...lifecycle(candidate), assessments: evidence.get(candidate.execution?.runId) ?? [],
        }));
        return { enabled: allowed(), lastSeen: lastSeen(), preview: fresh(latest) ? latest.input : null,
          inputMode: fresh(latest) ? latest.mode : null, reviewed: Boolean(fresh(shared)),
          candidate: visible[0] ?? null, candidates: visible, validation: fresh(shared) ? validation ?? null : null };
      }
      if (action === 'externalload') {
        const candidate = byId(payload.candidateId);
        if (candidate.contextId !== payload.contextId) fail('STALE_CONTEXT');
        return openCandidate(candidate);
      }
      if (!allowed()) fail('EXTERNAL_ACCESS_REQUIRED');
      ensureIdle();
      if (action === 'externalpreview') {
        const discovered = discovery();
        if (!discovered?.inventory.pages?.length) fail('DISCOVERY_REQUIRED');
        invalidate();
        const { scope, inventory } = discovered;
        const local = observedActions(scope, inventory, completionTargets);
        const structural = payload.mode === 'structural';
        const objective = structural ? 'Draft a synthetic journey using the allowed actions.' : scope.objective;
        if (!structural && (!safeText(objective, 280) || local.some(({ step }) => Object.values(step).some((value) =>
          typeof value === 'string' ? !safeText(value, 120) : !safeText(value.name, 120))))) fail('INVALID_SEMANTIC_CONTEXT');
        const actions = structural ? local.map(({ ref, step }) => ({ ref, step: step.path !== undefined
          ? { action: step.action, path: '/' + ref } : step.inputId !== undefined
            ? { action: step.action, inputId: ref, fixture: 'synthetic' } :
            { action: step.action, locator: { role: step.locator.role, name: ref } } })) : local;
        const input = planningContext.parse({ version: 1, contextId: randomUUID(), objective, actions,
          evidenceRoles: ['refreshed-ui', 'independent-saved-state'] });
        latest = { discovery: discovered, input, mode: payload.mode,
          local: new Map(local.map(({ ref, step }) => [ref, step])), expires: Date.now() + lifetime };
        return { input };
      }
      if (action === 'externalrelease') {
        if (!fresh(latest) || latest.input.contextId !== payload.contextId) fail('STALE_CONTEXT');
        shared = latest;
        return { reviewed: true };
      }
      if (action === 'externalrevoke') {
        invalidate();
        return { reviewed: false };
      }
      if (action === 'externalclear') {
        const candidate = selected(payload.contextId, payload.candidateId);
        await updateCandidate({ ...candidate, cleared: true });
        return { cleared: true };
      }
      fail('INVALID_COMMAND');
    },
    async tool(name, args, signal) {
      if (signal.aborted) fail('CANCELLED');
      if (name === 'get_planning_context') return release().input;
      if (name === 'read_application_map') {
        const { version, contextId, actions } = release().input;
        return { version, contextId, actions };
      }
      if (name === 'submit_candidate') {
        ensureIdle();
        const { input, local, discovery: { scope } } = release(args.contextId);
        const byStep = new Map(input.actions.map((entry) => [stepKey(entry.step), entry]));
        const actions = args.draft.steps.map((step) => byStep.get(stepKey(step)));
        let plan;
        try {
          if (actions.some((entry) => !entry)) fail('INVALID_CANDIDATE');
          plan = validatePlan(modelDraft(scope, { steps: actions.map(({ ref }) => local.get(ref)), expected: [], preconditions: [], uiOutcomes: [],
            savedEvidence: [], unknowns: ['Review the actions and declare trusted outcome expectations.'] }), scope);
        } catch {
          validation = { valid: false, code: 'INVALID_CANDIDATE' };
          fail('INVALID_CANDIDATE');
        }
        const candidate = { id: randomUUID(), contextId: input.contextId, plan, url: scope.url, ...(registrationRevision ? { registrationRevision } : {}),
          actions: actions.map(({ ref }) => ({ ref, step: local.get(ref) })), hypotheses: [...new Set(args.hypotheses)],
          cleared: false, requested: false, state: 'HUMAN_REVIEW_REQUIRED', journeyId: null, approvalId: null, execution: null };
        await updateCandidate(candidate);
        validation = { valid: true, code: 'VALIDATED_DRAFT' };
        return { candidateId: candidate.id, valid: true, actions };
      }
      if (name === 'save_reviewed_plan' || name === 'prepare_approval_request') {
        ensureIdle();
        const candidate = selected(args.contextId, args.candidateId);
        if (name === 'save_reviewed_plan') {
          if (candidate.journeyId) return { journeyId: candidate.journeyId };
          if (!candidate.cleared) fail('PLAN_REVIEW_REQUIRED');
          const { id: journeyId } = await command('savejourney', {
            id: null, candidateId: candidate.id, title: 'External AI candidate', plan: candidate.plan,
          });
          return { journeyId };
        }
        if (!candidate.requested && candidate.state === 'HUMAN_REVIEW_REQUIRED') {
          await updateCandidate({ ...candidate, requested: true });
        }
        return { candidateId: candidate.id, state: lifecycle(candidate).state };
      }
      const candidate = args.candidateId ? byId(args.candidateId) : null;
      const reports = reportEntries();
      const latestReport = candidate
        ? reports.find(({ report, origin }) => report.metadata.runId === candidate.execution?.runId && origin?.candidateId === candidate.id)
        : reports.at(-1);
      const reportFor = (id) => reports.find(({ report, origin }) =>
        report.metadata.runId === id && (!candidate || origin?.candidateId === candidate.id));
      if (name === 'get_execution_status') {
        const { progress } = await command('state', {});
        const selected = candidate ?? [...candidates.values()].at(-1);
        const status = selected ? lifecycle(selected) : null;
        return { progress: candidate && !['EXECUTING', 'CANCELLING'].includes(status.state) ? 'IDLE' : progress,
          latest: latestReport ? summary(latestReport.report) : null, approval: approval(selected), candidate: status };
      }
      if (name === 'get_findings_report') {
        const entry = args.runId ? reportFor(args.runId) : latestReport;
        if (!entry && args.runId) fail('RUN_NOT_FOUND');
        if (!entry) return { report: null, findings: [] };
        const { report, origin } = entry;
        return { report: { ...summary(report), ...(origin ? { provenance: provenance.parse(origin) } : {}),
          assessments: assessments(report) },
          findings: outcomeFindings([report]).map(({ runId, code, ref }) => ({ runId, code, ref })) };
      }
      if (name === 'compare_runs') {
        const first = reportFor(args.first);
        const second = reportFor(args.second);
        if (!first || !second) fail('RUN_NOT_FOUND');
        return { compatibility: comparisonIdentity(first.report, second.report), first: summary(first.report), second: summary(second.report) };
      }
      fail('INVALID_COMMAND');
    },
  };
}

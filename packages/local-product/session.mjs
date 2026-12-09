import { randomUUID } from 'node:crypto';
import { approve, deterministicPlanner, plannerInput, readApproval, validatePlan, validateSession } from '../assisted-journey/plan.mjs';
import { discover, staticReads, workflowFromApproval, workflowLimits } from '../assisted-journey/browser.mjs';
import { runWorkflow } from '../outcome-core/src/workflow.ts';
import { savedReport, sdkVersion, workflowReport } from '../cli/report.mjs';
import { anthropicPlan, instruction, modelDraft } from './anthropic.mjs';

const fail = (code) => { throw new Error(code); };
const exact = (value, keys) => {
  if (!value || Object.getPrototypeOf(value) !== Object.prototype || Object.keys(value).length !== keys.length ||
      keys.some((key) => !Object.hasOwn(value, key))) fail('INVALID_COMMAND');
};

export function createSession(project, model, hooks = {}) {
  const { id, name, scope: base, defaults, observers, fixture } = project;
  const { fixtureModule: _module, ...publicScope } = base;
  const capabilities = { project: { id, name, ...publicScope, defaults, observers }, model: Boolean(model.key && model.model) };
  const contractKey = (expected) => JSON.stringify(expected.map(({ id, role, count, fields }) =>
    [id, role, count, Object.entries(fields).sort(([a], [b]) => a.localeCompare(b))]));
  const revisions = new Map([[base.contractRevision, contractKey(defaults)]]);
  let discovered;
  let preview;
  let review;
  let active;
  const reports = [];
  const sourceLabels = Object.create(null);
  const state = () => ({ progress: active?.stage ?? 'IDLE', reports,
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
  async function command(action, payload) {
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
    if (!discovered) fail('DISCOVERY_REQUIRED');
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
        permittedPages: base.pages, syntheticFiles: base.fileInputs, registeredSources: observers.map(({ id, role, fields }) => ({ id, role, fields })) };
      preview = { id: randomUUID(), input, revision: payload.revision };
      return { ...preview, model: model.model, instruction };
    }
    if (action === 'review') {
      exact(payload, ['plan', 'resolved']);
      review = undefined;
      if (payload.resolved !== true) fail('PLAN_REVIEW_REQUIRED');
      const scope = scopeFor(payload.plan?.contractRevision);
      const plan = validEvidence(validatePlan({ ...payload.plan, unknowns: [] }, scope, { approved: true }));
      const signature = contractKey(plan.expected);
      if (revisions.has(scope.contractRevision) && revisions.get(scope.contractRevision) !== signature) fail('CONTRACT_REVISION_CONFLICT');
      if (!revisions.has(scope.contractRevision) && revisions.size >= 100) fail('REVISION_LIMIT');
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
      revisions.set(scope.contractRevision, signature);
      sourceLabels[scope.contractRevision] = Object.fromEntries(plan.expected.map(({ id }, index) =>
        [`source-${index + 1}`, observers.find((observer) => observer.id === id).label]));
      const options = (hooks.workflow ?? workflowFromApproval)(scope, plan, fixture);
      void task('RUNNING_JOURNEY', async (signal) => {
        const sdk = await sdkVersion();
        const outcome = await runWorkflow({ ...options, signal, async journey(journeySignal) {
          const result = await options.journey(journeySignal);
          if (active && !signal.aborted) active.stage = 'COLLECTING_EVIDENCE';
          return result;
        } });
        const report = savedReport(workflowReport(scope.workflowId, outcome), sdk, scope.contractRevision);
        reports.push(report);
        if (reports.length > 60) reports.shift();
        return report;
      }).catch(() => { executionError = 'EXECUTION_FAILED'; });
      executionError = undefined;
      return state();
    }
    fail('INVALID_COMMAND');
  }
  let executionError;
  return { capabilities, async command(action, payload) {
    const result = await command(action, payload);
    return action === 'state' && executionError ? { ...result, error: executionError } : result;
  }, cancel: () => active?.controller.abort() };
}

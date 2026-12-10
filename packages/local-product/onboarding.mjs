import { randomUUID } from 'node:crypto';
import { discoverApplication, discoveryLimits, simplePath } from '../assisted-journey/application-map.mjs';
import { goalExplorer, persona, redactAgent } from '../assisted-journey/agent.mjs';
import { deterministicPlanner, validatePlan, validateSession } from '../assisted-journey/plan.mjs';
import { anthropicPlan, instruction, modelDraft } from './anthropic.mjs';
import { reviewedInput } from './model-context.mjs';

const fail = (code) => { throw new Error(code); };
const exact = (value, keys) => {
  if (!value || Object.getPrototypeOf(value) !== Object.prototype || Object.keys(value).length !== keys.length ||
      keys.some((key) => !Object.hasOwn(value, key))) fail('INVALID_COMMAND');
};
const identifier = /^[a-z][a-z0-9-]{0,63}$/u;
const authKey = /^USERX_DISCOVERY_[A-Z0-9_]{1,48}$/u;

export function discoverySettings(raw) {
  exact(raw, ['id', 'name', 'url', 'objective', 'boundaries', 'profileId']);
  const { id, name, objective, profileId, boundaries: b } = raw;
  exact(b, ['authorized', 'staging', 'paths', 'reads', 'pages', 'requests', 'depth', 'seconds', 'scripts', 'auth']);
  if (typeof id !== 'string' || !identifier.test(id) || typeof name !== 'string' ||
      !/^[\p{L}\p{N}][\p{L}\p{N} &'().-]{0,63}$/u.test(name) ||
      typeof raw.url !== 'string' || (profileId !== null && (typeof profileId !== 'string' || !identifier.test(profileId))) ||
      typeof b.scripts !== 'boolean') fail('INVALID_PROJECT');
  for (const [key, max] of Object.entries(discoveryLimits)) {
    if (!Number.isInteger(b[key]) || b[key] > max || b[key] < (key === 'depth' ? 0 : 1)) fail('INVALID_PROJECT');
  }
  const paths = (value, max, pattern) => {
    if (!Array.isArray(value) || value.length > max || new Set(value).size !== value.length ||
        value.some((item) => typeof item !== 'string' || item.length > 180 || !pattern(item))) fail('INVALID_PROJECT');
    return value;
  };
  const allowed = paths(b.paths, 12, (path) => simplePath.test(path));
  paths(b.reads, 28, (read) => {
    const [path, query, tail] = read.split('?');
    return simplePath.test(path) && tail === undefined && (query === undefined || query === '*' || /^[a-zA-Z0-9_%&=.,+-]+$/u.test(query));
  });
  if (b.auth !== null) {
    exact(b.auth, ['cookie', 'environment']);
    if (typeof b.auth.cookie !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/u.test(b.auth.cookie) ||
        typeof b.auth.environment !== 'string' || !authKey.test(b.auth.environment)) fail('INVALID_PROJECT');
  }
  const scope = validateSession({ schemaVersion: 1, authorized: b.authorized, staging: b.staging, url: raw.url,
    workflowId: id, contractRevision: 'r1', objective, pages: allowed, requests: [], labels: [], clicks: [],
    fileInputs: [], fixtureModule: './discovery.mjs' });
  return { settings: { ...raw, url: scope.url }, scope };
}

const operations = ['create', 'add', 'upload', 'update', 'edit', 'delete', 'remove', 'search', 'view', 'open', 'submit'];
const intent = (text) => operations.filter((word) => new RegExp('\\b' + word + '\\b', 'iu').test(text));
const fillable = ['text', 'email', 'tel', 'url', 'search', 'textarea', 'number', 'date', 'time', 'datetime-local', 'month', 'week'];
const words = (text) => new Set(text.toLowerCase().match(/[a-z0-9]+/gu) ?? []);

export function planningContext(scope, map) {
  const refs = new Map();
  const pageRefs = new Map(map.pages.map(({ path }, index) => [path, '/page-' + (index + 1)]));
  const pages = map.pages.map((page, index) => {
    const path = pageRefs.get(page.path);
    refs.set(path, { action: 'navigate', path: page.path });
    const controls = page.controls.flatMap((control, position) => {
      if (control.disabled) return [];
      const id = 'control-' + (index + 1) + '-' + (position + 1);
      const action = control.field ? (control.type === 'file' ? 'attach' :
        control.type === 'select' && control.options.some(({ disabled }) => !disabled) ? 'select' :
          fillable.includes(control.type) ? 'fill' : null) : control.locator && control.submit ? 'click' :
        control.locator && ['heading', 'link'].includes(control.role) ? 'wait-visible' : null;
      if (!action || (control.field && !control.selector && !control.locator)) return [];
      const local = { action, path: page.path, id, role: control.role, name: control.name,
        selector: control.selector, locator: control.locator, type: control.type };
      refs.set(id, local);
      const terms = words(scope.objective);
      const relevance = [...words(control.name)].filter((term) => term.length > 2 && terms.has(term)).length;
      return [{ id, action, role: control.locator?.role ?? null, type: control.type, form: control.form, required: control.required,
        relevance, ...(action === 'select' ? { declaredOptionRequired: true } : {}) }];
    });
    const forms = page.forms.map((form, formIndex) => ({ method: form.method, fields: form.controls,
      unresolved: page.controls.filter((control) => control.form === formIndex && control.required &&
        !controls.some(({ id }) => refs.get(id).name === control.name && refs.get(id).path === page.path &&
          refs.get(id).type === control.type && ['fill', 'select', 'attach'].includes(refs.get(id).action))).length }));
    return { path, controls, forms, links: (page.links ?? []).flatMap((next) => pageRefs.has(next) ? [pageRefs.get(next)] : []) };
  });
  // The provider receives no application strings, request paths, objective text, field values or environment data.
  const input = { workflowId: 'discovery', contractRevision: 'r1', objective: 'Draft a synthetic journey', applicationMap: pages,
    intent: intent(scope.objective), ...(map.exploration && { persona: map.exploration.persona, progress: map.exploration.status }),
    requiredEvidence: ['refreshed-ui', 'independent-saved-state'] };
  return { input, refs };
}


export function candidate(context, raw, scope, map) {
  const plan = modelDraft(context.input, raw);
  const aliases = [...context.refs.values()];
  const entries = [{ id: 'synthetic', value: 'synthetic' }];
  const proposal = { ...context.input, pages: context.input.applicationMap.map(({ path }) => path), requests: [],
    labels: [...context.refs.keys()], clicks: [...context.refs].filter(([, item]) => item.action === 'click').map(([id]) => id),
    fileInputs: aliases.filter(({ action }) => action === 'attach').map(({ id }) => ({ id, fixture: 'synthetic' })),
    inputs: aliases.filter(({ action }) => action === 'fill').map(({ id }) => ({ id, entries })),
    selects: aliases.filter(({ action }) => action === 'select').map(({ id }) => ({ id, entries })) };
  if (plan.expected.length) fail('MODEL_INVALID_OUTPUT');
  const validated = validatePlan(plan, proposal, { draftOnly: true });
  let page;
  const steps = validated.steps.map((step) => {
    const ref = context.refs.get(step.path ?? step.inputId ?? step.locator.name);
    if (!ref || ref.action !== step.action || (step.locator && ref.role !== step.locator.role)) fail('MODEL_INVALID_OUTPUT');
    if (step.action === 'navigate') page = ref.path;
    if (ref.path !== page) fail('MODEL_INVALID_OUTPUT');
    return ref;
  });
  const multiple = /\b(?:then|followed by)\b/iu.test(scope.objective) &&
    intent(scope.objective).filter((word) => ['create', 'add', 'upload', 'update', 'edit', 'delete', 'remove', 'submit'].includes(word)).length > 1;
  const recordType = /\b(?:add|create|upload)\s+(?:(?:a|an|one)\s+)?([\p{L}][\p{L}-]{0,30})(?=\s|[.!?,]|$)/iu.exec(scope.objective)?.[1];
  const proposedFields = [...new Set(steps.filter(({ action }) => ['fill', 'select', 'attach'].includes(action))
    .map(({ name }) => name).filter(Boolean))];
  const evidence = {
    records: recordType ? `Proposed record type ${recordType}. Confirm the application schema and any related records.` :
      'Declare the record types created or changed by this journey.',
    countsAndFields: recordType && !multiple ? 'Proposed count of one record for the synthetic fixture. ' +
      (proposedFields.length ? 'Compare the saved counterparts of ' + proposedFields.join(', ') + ' and verify owner and parent scope.' :
        'Declare the expected fields, including the fixture marker, owner and parent scope.') :
      'Declare expected counts and fields, including the fixture marker, owner and parent scope.',
    readCandidates: map.observedReads.slice(0, 12),
    ownership: 'Scope an authorized read-only credential to the synthetic account, tenant and unique run marker.',
    freshness: 'Read after the write, verify the run identity, and return the complete result including duplicates.',
    configuration: 'Register a refreshed UI observer and an independent persisted-state observer in the local registry. Verify endpoint authorization and pagination before approving.',
  };
  return { ...validated, workflowId: scope.workflowId, objective: scope.objective, steps, evidence, incomplete: true,
    unknowns: [...new Set([...validated.unknowns, 'Execution permission and saved-state evidence require developer registration.',
      ...(multiple ? ['This objective may require multiple mutations. Split it into separately approved single-write journeys.'] : [])])],
    usability: map.pages.flatMap(({ path, controls }) => controls.flatMap(({ name, disabled, locator, role, field }) =>
      disabled || (!locator && (field || role === 'button')) ? [{ path, name, issue: disabled ? 'Disabled or read-only' : 'Missing or ambiguous accessible locator' }] : [])).slice(0, 20) };
}

export function onboardingSession({ scope, settings }, model, hooks = {}, workspace) {
  let active, map, mapId, review, preview, draft;
  let currentScope = scope;
  let saved = workspace?.read(settings.id).agent;
  const persist = async (value) => {
    await workspace?.update(settings.id, settings, (entry) => { entry.agent = value; });
    saved = value;
  };
  const { fixtureModule: _module, ...caps } = scope;
  const { auth: _auth, authorized: _authorized, ...explorationBounds } = settings.boundaries;
  const state = () => ({ progress: active?.stage ?? 'IDLE', reports: [], journeys: [], diagnostics: [],
    labels: { schemaVersion: 1, project: settings.name, workflows: { [scope.workflowId]: {} } } });
  const task = async (stage, work) => {
    if (active) fail('BUSY');
    const controller = new AbortController();
    active = { stage, controller };
    try { return await work(controller.signal); } finally { active = undefined; }
  };
  return {
    capabilities: { model: Boolean(model.key && model.model), project: { ...caps, id: settings.id, name: settings.name,
      discovery: true, explorationBounds, defaults: [], observers: [] } },
    busy: () => Boolean(active),
    cancel: () => active?.controller.abort(),
    transfer: () => draft,
    async command(action, payload) {
      if (action === 'state' || action === 'cancel') {
        exact(payload, []);
        if (action === 'cancel') active?.controller.abort();
        return state();
      }
      if (action === 'agentstate') {
        exact(payload, []);
        return { session: saved ?? null, findings: [] };
      }
      if (active) fail('BUSY');
      if (action === 'applicationmap') {
        const guided = Object.hasOwn(payload, 'persona');
        exact(payload, guided ? ['persona', 'objective'] : []);
        const profile = guided ? persona(payload.persona) : null;
        currentScope = guided ? validateSession({ ...scope, objective: payload.objective }) : scope;
        map = mapId = review = preview = draft = undefined;
        return task('DISCOVERING', async (signal) => {
          map = await discoverApplication(currentScope, settings.boundaries, signal,
            profile && goalExplorer(currentScope.objective, profile));
          mapId = randomUUID();
          if (map.exploration) await persist({ ...redactAgent(map.exploration), candidates: [],
            responses: map.responses, requests: map.requests, calls: [], observations: map.pages.map((page, index) => ({
              ref: 'page-' + (index + 1), controls: page.controls.length, forms: page.forms.length,
              links: page.links.length, validation: page.validation.length,
            })) });
          return { map, mapId };
        });
      }
      if (action === 'reviewmap') {
        exact(payload, ['mapId']);
        if (!map?.pages.length || mapId !== payload.mapId) fail('MAP_REVIEW_REQUIRED');
        review = planningContext(currentScope, map);
        preview = draft = undefined;
        return { reviewed: true, references: [...review.refs].map(([ref, { action, name, path }]) => ({ ref, action, name, path })) };
      }
      if (action === 'preview' || action === 'generate') {
        if (!review) fail('MAP_REVIEW_REQUIRED');
        if (action === 'preview') {
          const selectedMode = Object.hasOwn(payload, 'mode');
          exact(payload, selectedMode ? ['mode', 'semantic'] : []);
          preview = undefined;
          if (!model.key || !model.model) fail('MODEL_UNAVAILABLE');
          const mode = payload.mode ?? 'structural';
          preview = { id: randomUUID(), input: reviewedInput(review, mode, payload.semantic ?? null), mode, model: model.model, instruction };
          return preview;
        }
        exact(payload, ['provider', 'previewId']);
        draft = undefined;
        if (payload.provider === 'deterministic' && payload.previewId === null) {
          preview = undefined;
          await task('GENERATING', async () => {
            draft = candidate(review, deterministicPlanner(review.input), currentScope, map);
            if (map.exploration) await saveCandidate('deterministic', null);
          });
        } else {
          if (payload.provider !== 'anthropic' || !preview || payload.previewId !== preview.id) fail('PREVIEW_REQUIRED');
          const { input, mode } = preview;
          preview = undefined;
          await task('GENERATING', async (signal) => {
            let metrics, validationError;
            try {
              const output = await (hooks.model ?? anthropicPlan)(input, { ...model, signal, onUsage: (usage) => { metrics = usage; } });
              if (signal.aborted) fail('CANCELLED');
              try { draft = candidate(review, output, currentScope, map); }
              catch { validationError = 'MODEL_INVALID_OUTPUT'; fail(validationError); }
            } finally {
              if (map.exploration && (draft || metrics)) {
                await saveCandidate(hooks.model ? 'fixture' : 'anthropic', mode, metrics && { ...metrics, validationError });
              }
            }
          });
        }
        return { provider: payload.provider, draft };
      }
      fail('PLAN_REVIEW_REQUIRED');
    },
  };

  async function saveCandidate(provider, mode, metrics) {
    const aliases = new Map([...review.refs].map(([alias, step]) => [step, alias]));
    const entry = draft && { provider, mode, actions: draft.steps.map((step) => ({ action: step.action, ref: aliases.get(step) })),
      unresolved: draft.unknowns.length, incomplete: true };
    await persist({ ...saved, candidates: entry ? [...saved.candidates, entry].slice(-8) : saved.candidates,
      calls: metrics ? [...saved.calls, { mode, ...metrics }].slice(-12) : saved.calls });
  }
}
export function transferCandidate(draft, scope, completionTargets = []) {
  if (!draft) return undefined;
  const steps = [];
  for (const step of draft.steps) {
    if (step.action === 'navigate') {
      if (!scope.pages.includes(step.path)) break;
      steps.push({ action: step.action, path: step.path });
    } else if (step.action === 'click' || step.action === 'wait-visible') {
      if (!step.locator || !scope.labels.includes(step.locator.name) ||
          (step.action === 'wait-visible' && !completionTargets.some(({ role, name }) =>
            role === step.locator.role && name === step.locator.name)) ||
          (step.action === 'click' && (!scope.clicks.includes(step.locator.name) || !scope.requests.some(({ method }) => method === 'POST')))) break;
      steps.push({ action: step.action, locator: step.locator });
    } else {
      const bindingId = step.name.toLowerCase().replace(/[^a-z0-9]+/gu, '-').replace(/^-|-$/gu, '');
      const bindings = step.action === 'attach' ? scope.fileInputs : step.action === 'fill' ? scope.inputs : scope.selects;
      const binding = bindings?.find((entry) => step.action === 'attach' ? step.selector === '#' + entry.id :
        (step.selector && step.selector === entry.selector) || (bindingId && entry.id === bindingId));
      if (!binding) break;
      steps.push({ action: step.action, inputId: binding.id, fixture: binding.fixture ?? binding.entries[0].id });
    }
  }
  if (!steps.length) return undefined;
  const bound = validateSession({ ...scope, objective: draft.objective });
  const plan = validatePlan({ schemaVersion: 1, workflowId: scope.workflowId, contractRevision: scope.contractRevision,
    objective: draft.objective, steps, expected: [], preconditions: draft.preconditions, uiOutcomes: draft.uiOutcomes,
    savedEvidence: draft.savedEvidence, unknowns: [...draft.unknowns.slice(0, 9),
      'Review transferred action bindings and configure the complete evidence contract.',
      ...(steps.length !== draft.steps.length ? ['Some proposed actions did not match the trusted registration. Review the remaining steps.'] : [])] }, bound);
  return { id: randomUUID(), title: 'Discovered journey', updatedAt: new Date().toISOString(), plan, url: scope.url };
}

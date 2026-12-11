import { adaptiveScope, readControl } from './adaptive-policy.mjs';
import { classifyEvidence } from '../outcome-core/src/evidence.ts';
import { createHash } from 'node:crypto';

export const roles = ['button', 'link', 'heading', 'textbox', 'checkbox', 'combobox'];
const slug = /^[a-z][a-z0-9-]{0,63}$/u;
const revision = /^r[1-9]\d{0,5}$/u;
const pathPattern = /^\/(?:[a-zA-Z0-9._~-]+(?:\/[a-zA-Z0-9._~-]+)*)?$/u;
const selectorId = /^[A-Za-z][A-Za-z0-9_-]{0,79}$/u;
const selector = /^(?:[.#][a-zA-Z][a-zA-Z0-9_-]* +)?(?:[.#]?[a-zA-Z][a-zA-Z0-9_-]*)(?:\[name="[a-zA-Z][a-zA-Z0-9_-]*"\])?$/u;
const routePart = /^[a-zA-Z0-9_-]{1,80}$/u;
const loopback = new Set(['localhost', '127.0.0.1', '[::1]']);

function reject(code) { throw new Error(code); }

function shape(value, keys, code) {
  if (!value || typeof value !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) reject(code);
  const names = Reflect.ownKeys(value);
  if (names.length !== keys.length || names.some((key) => !keys.includes(key) ||
      !Object.hasOwn(Object.getOwnPropertyDescriptor(value, key), 'value'))) reject(code);
  return value;
}

function string(value, limit, code) {
  if (typeof value !== 'string' || !value.trim() || value.length > limit || /[\x00-\x1f\x7f]/u.test(value)) reject(code);
  return value;
}

function list(value, max, code) {
  if (!Array.isArray(value) || value.length > max || Object.keys(value).length !== value.length) reject(code);
  for (let index = 0; index < value.length; index++) {
    if (!Object.hasOwn(Object.getOwnPropertyDescriptor(value, index) ?? {}, 'value')) reject(code);
  }
  return value;
}

function pathname(value, code, params = []) {
  if (typeof value !== 'string') reject(code);
  const staticPath = value.split('/').map((part) => part.startsWith(':') && params.includes(part.slice(1)) ? 'fixture' : part).join('/');
  if (!pathPattern.test(staticPath) || /(?:^|\/)\.{1,2}(?:\/|$)/u.test(staticPath)) reject(code);
  return value;
}

function authorizedUrl(value, staging, code) {
  let url;
  try { url = new URL(value); } catch { reject(code); }
  if (url.username || url.password || url.search || url.hash ||
      !(loopback.has(url.hostname) ? ['http:', 'https:'].includes(url.protocol) : staging && url.protocol === 'https:')) reject(code);
  return url;
}

export function validateSession(raw) {
  const code = 'INVALID_SESSION';
  const extra = ['inputs', 'selects', 'routeParams', 'controls', 'adaptive'].filter((key) => raw && Object.hasOwn(raw, key));
  const session = shape(raw, ['schemaVersion', 'authorized', 'staging', 'url', 'workflowId', 'contractRevision',
    'objective', 'pages', 'requests', 'labels', 'clicks', 'fileInputs', 'fixtureModule', ...extra], code);
  if (session.schemaVersion !== 1 || session.authorized !== true || typeof session.staging !== 'boolean' ||
      typeof session.workflowId !== 'string' || !slug.test(session.workflowId) ||
      typeof session.contractRevision !== 'string' || !revision.test(session.contractRevision) ||
      typeof session.fixtureModule !== 'string' || !/^\.\/[a-zA-Z0-9_-]+\.mjs$/u.test(session.fixtureModule)) reject(code);
  const url = authorizedUrl(session.url, session.staging, code);
  const routeParams = list(session.routeParams ?? [], 5, code).map((name) => {
    if (typeof name !== 'string' || !slug.test(name)) reject(code);
    return name;
  });
  if (new Set(routeParams).size !== routeParams.length) reject(code);
  const pages = list(session.pages, 12, code).map((item) => pathname(item, code, routeParams));
  if (!pages.includes(url.pathname) || new Set(pages).size !== pages.length) reject(code);
  const requests = list(session.requests, 28, code).map((entry) => {
    const keys = ['origin', 'method', 'path'];
    if (entry && Object.hasOwn(entry, 'query')) keys.push('query');
    const { origin, method, path, query = '' } = shape(entry, keys, code);
    if (!['GET', 'POST', 'OPTIONS'].includes(method) || typeof path !== 'string') reject(code);
    const parsed = authorizedUrl(origin, session.staging, code);
    if (parsed.origin !== origin || (path.endsWith('/*') && method !== 'GET')) reject(code);
    if (typeof query !== 'string' || (query && !/^\?[a-zA-Z0-9_%&=,[\].+-]{1,240}$/u.test(query)) && !(query === '*' && method === 'GET')) reject(code);
    pathname(path.endsWith('/*') ? path.slice(0, -2) : path, code, routeParams);
    return { origin, method, path, ...(query ? { query } : {}) };
  });
  if (requests.filter(({ method }) => method === 'POST').length > 1) reject(code);
  const labels = list(session.labels, 40, code).map((item) => string(item, 90, code));
  const clicks = list(session.clicks, 12, code).map((item) => string(item, 90, code));
  if (clicks.some((item) => !labels.includes(item))) reject(code);
  const fileInputs = list(session.fileInputs, 10, code).map((entry) => {
    const { id, fixture } = shape(entry, ['id', 'fixture'], code);
    if (typeof id !== 'string' || !selectorId.test(id) || typeof fixture !== 'string' || !slug.test(fixture)) reject(code);
    return { id, fixture };
  });
  if (new Set(fileInputs.map(({ id }) => id)).size !== fileInputs.length) reject(code);
  const bindings = (raw = []) => list(raw, 12, code).map((entry) => {
    const { id, selector: locator, entries } = shape(entry, ['id', 'selector', 'entries'], code);
    if (typeof id !== 'string' || !slug.test(id) || typeof locator !== 'string' || !selector.test(locator)) reject(code);
    const values = list(entries, 12, code).map((item) => {
      const { id, value } = shape(item, ['id', 'value'], code);
      if (typeof id !== 'string' || !slug.test(id)) reject(code);
      return { id, value: string(value, 150, code) };
    });
    if (!values.length || new Set(values.map(({ id }) => id)).size !== values.length) reject(code);
    return { id, selector: locator, entries: values };
  });
  const controls = list(session.controls ?? [], 12, code).map((entry) => {
    const { name, selector: locator } = shape(entry, ['name', 'selector'], code);
    if (!clicks.includes(name) || typeof locator !== 'string' || !selector.test(locator)) reject(code);
    return { name, selector: locator };
  });
  const inputs = bindings(session.inputs);
  const selects = bindings(session.selects);
  for (const values of [inputs, selects, controls.map(({ name }) => ({ id: name }))]) {
    if (new Set(values.map(({ id }) => id)).size !== values.length) reject(code);
  }
  const scope = { schemaVersion: 1, authorized: true, staging: session.staging, url: url.href, workflowId: session.workflowId,
    contractRevision: session.contractRevision, objective: string(session.objective, 320, code), pages, requests,
    labels, clicks, fileInputs, fixtureModule: session.fixtureModule,
    ...(extra.includes('routeParams') ? { routeParams } : {}),
    ...(extra.includes('inputs') ? { inputs } : {}),
    ...(extra.includes('selects') ? { selects } : {}),
    ...(extra.includes('controls') ? { controls } : {}) };
  return session.adaptive === undefined ? scope : { ...scope, adaptive: adaptiveScope(session.adaptive, scope) };
}

export function bindFixturePath(path, scope, parameters) {
  return path.split('/').map((part) => {
    if (!part.startsWith(':')) return part;
    const id = part.slice(1);
    const value = parameters?.[id];
    if (!scope.routeParams?.includes(id) || typeof value !== 'string' || !routePart.test(value)) reject('LOCAL_FIXTURE_REQUIRED');
    return value;
  }).join('/');
}

function validateStep(raw, scope) {
  const code = 'INVALID_STEP';
  const action = raw && typeof raw === 'object' ? Object.getOwnPropertyDescriptor(raw, 'action')?.value : undefined;
  if (action === 'navigate') {
    const { path } = shape(raw, ['action', 'path'], code);
    if (!scope.pages.includes(path)) reject(code);
    return { action, path };
  }
  if (action === 'attach') {
    const { inputId, fixture } = shape(raw, ['action', 'inputId', 'fixture'], code);
    if (!scope.fileInputs.some((entry) => entry.id === inputId && entry.fixture === fixture)) reject(code);
    return { action, inputId, fixture };
  }
  if (action === 'fill' || action === 'select') {
    const { inputId, fixture } = shape(raw, ['action', 'inputId', 'fixture'], code);
    const bindings = action === 'fill' ? scope.inputs : scope.selects;
    if (!bindings?.some((entry) => entry.id === inputId && entry.entries.some(({ id }) => id === fixture))) reject(code);
    return { action, inputId, fixture };
  }
  if (action === 'read-click') {
    const { locator } = shape(raw, ['action', 'locator'], code);
    const { role, name } = shape(locator, ['role', 'name'], code);
    if (!scope.pages.some((page) => readControl(scope, page, { role, name }))) reject(code);
    return { action, locator: { role, name } };
  }
  if (action !== 'click' && action !== 'wait-visible') reject(code);
  const { locator } = shape(raw, ['action', 'locator'], code);
  const { role, name } = shape(locator, ['role', 'name'], code);
  if (!roles.includes(role) || !scope.labels.includes(name) ||
      (action === 'click' && (role !== 'button' || !scope.clicks.includes(name)))) reject(code);
  return { action, locator: { role, name } };
}

export function validatePlan(raw, scope, { approved = false, draftOnly = false } = {}) {
  const code = 'INVALID_PLAN';
  const plan = shape(raw, ['schemaVersion', 'workflowId', 'contractRevision', 'objective', 'preconditions',
    'steps', 'uiOutcomes', 'savedEvidence', 'unknowns', 'expected'], code);
  if (plan.schemaVersion !== 1 || plan.workflowId !== scope.workflowId || plan.contractRevision !== scope.contractRevision ||
      plan.objective !== scope.objective) reject(code);
  const descriptions = (values) => list(values, 12, code).map((value) => string(value, 220, code));
  const steps = list(plan.steps, 16, code).map((step) => validateStep(step, scope));
  const clicks = steps.filter(({ action }) => action === 'click');
  if (!steps.length || steps[0].action !== 'navigate' || clicks.length > 1 ||
      (clicks.length === 1 && !draftOnly && !scope.requests.some(({ method }) => method === 'POST'))) reject(code);
  if (clicks.length) {
    const submitIndex = steps.indexOf(clicks[0]);
    if (steps.slice(submitIndex + 1).some(({ action }) => action === 'read-click')) reject(code);
  }
  const unknowns = descriptions(plan.unknowns);
  const expected = list(plan.expected, 12, code);
  if (expected.length) {
    for (const entry of expected) {
      const source = shape(entry, ['id', 'role', 'count', 'fields'], code);
      if (typeof source.id !== 'string' || !slug.test(source.id)) reject(code);
      if (Object.keys(source.fields ?? {}).some((field) => !slug.test(field))) reject(code);
    }
    const analysis = classifyEvidence({ journey: 'EXECUTED', expected, observations: [] });
    if (analysis.assessments.length !== expected.length) reject(code);
  }
  if (approved && (unknowns.length || !expected.some(({ role }) => role === 'saved') || !expected.some(({ role }) => role === 'ui'))) reject('PLAN_REVIEW_REQUIRED');
  return { schemaVersion: 1, workflowId: scope.workflowId, contractRevision: scope.contractRevision, objective: scope.objective,
    preconditions: descriptions(plan.preconditions), steps, uiOutcomes: descriptions(plan.uiOutcomes),
    savedEvidence: descriptions(plan.savedEvidence), unknowns, expected: structuredClone(expected) };
}

function deterministicMapPlan(input) {
  const ranked = input.applicationMap.flatMap((page) => page.controls.filter(({ action }) => action === 'click')
    .map((submit) => ({ page, submit }))).sort((a, b) => b.submit.relevance - a.submit.relevance);
  const selected = ranked[0];
  const page = selected?.page ?? input.applicationMap[0];
  const steps = page ? [{ action: 'navigate', path: page.path }] : [];
  const unknowns = ['Register independently authorized refreshed UI and saved-state observers.'];
  if (selected) {
    const { submit } = selected;
    const inputs = page.controls.filter(({ action, form }) => ['fill', 'select', 'attach'].includes(action) && form === submit.form);
    for (const field of inputs.slice(0, 13)) steps.push({ action: field.action, inputId: field.id, fixture: 'synthetic' });
    steps.push({ action: 'click', locator: { role: 'button', name: submit.id } });
    unknowns.push('Declare synthetic field values, the exact write route and the terminal visible control.');
    if (page.forms[submit.form]?.unresolved || inputs.length > 13) unknowns.push('The form has required fields that need manual registration.');
  } else {
    unknowns.push('No unambiguous supported submit was discovered. Review authentication, route coverage and required actions.');
  }
  return { steps, preconditions: ['Use isolated synthetic data and a clean fixture.'],
    uiOutcomes: ['Confirm a workflow-specific completion control and verify the result after a refresh.'],
    savedEvidence: ['Register a scoped read of all matching persisted records after the action.'],
    unknowns, expected: [] };
}


export function deterministicPlanner(input) {
  if (input.applicationMap) return deterministicMapPlan(input);
  const { workflowId, contractRevision, objective, path, controls } = input;
  const steps = [{ action: 'navigate', path }];
  const file = /\b(upload|audio|recording)\b/iu.test(objective) ? controls.find(({ kind }) => kind === 'file') : undefined;
  if (file) steps.push({ action: 'attach', inputId: file.id, fixture: file.fixture });
  const field = controls.find(({ kind }) => kind === 'input');
  if (!file && field) steps.push({ action: 'fill', inputId: field.id, fixture: field.fixture });
  return { schemaVersion: 1, workflowId, contractRevision, objective,
    preconditions: ['Use an authorized synthetic fixture and a clean starting state.'], steps,
    uiOutcomes: ['Verify refreshed UI evidence for the objective.'],
    savedEvidence: ['Supply an independent, authorized saved-state observer for the expected result.'],
    unknowns: ['Confirm the action that submits the workflow.', 'Choose a terminal UI observation and the saved-state contract.'], expected: [] };
}

export function reviewedDiscovery(scope, discovery) {
  const entries = (value, max) => Array.isArray(value) ? value.slice(0, max) : [];
  const controls = entries(discovery?.controls, 40).flatMap((item) => {
    if (item?.kind === 'input' || item?.kind === 'select') {
      const approved = (item.kind === 'input' ? scope.inputs : scope.selects)?.some(({ id }) => id === item.id);
      return approved ? [{ kind: item.kind, id: item.id }] : [];
    }
    if (item?.kind === 'file') {
      const binding = scope.fileInputs.find(({ id }) => id === item.id);
      return binding ? [{ kind: 'file', id: binding.id }] : [];
    }
    if (item?.kind !== 'control' || !roles.includes(item.role) || !scope.labels.includes(item.name)) return [];
    return [{ kind: 'control', role: item.role, name: item.name }];
  });
  const links = [...new Set(entries(discovery?.links, 12).filter((path) => scope.pages.includes(path)))];
  const forms = entries(discovery?.forms, 12).flatMap((form) =>
    ['GET', 'POST'].includes(form?.method) && Number.isInteger(form.controls) && form.controls >= 0 && form.controls <= 100
      ? [{ method: form.method, controls: form.controls }] : []);
  return { controls, links, forms };
}

export function plannerInput(scope, discovery) {
  // Select only reviewed strings and structured controls. Page instructions and fixture values never enter the provider input.
  const found = reviewedDiscovery(scope, discovery);
  const controls = found.controls.map((item) => item.kind === 'file'
    ? { ...item, fixture: scope.fileInputs.find(({ id }) => id === item.id).fixture }
    : item.kind === 'input' || item.kind === 'select'
      ? { ...item, fixture: (item.kind === 'input' ? scope.inputs : scope.selects).find(({ id }) => id === item.id).entries[0].id } : item);
  const pages = Array.isArray(discovery?.pages) ? discovery.pages.slice(0, 4).flatMap((entry) => scope.pages.includes(entry?.path)
    ? [{ path: entry.path, ...reviewedDiscovery(scope, entry) }] : []) : [];
  return { workflowId: scope.workflowId, contractRevision: scope.contractRevision, objective: scope.objective,
    ...(pages.length ? { pages } : {}),
    path: new URL(scope.url).pathname, controls, links: found.links, forms: found.forms };
}

export async function propose(scope, discovery, provider = deterministicPlanner) {
  return validatePlan(await provider(plannerInput(scope, discovery)), scope);
}

export function approve(raw, scope, confirmation) {
  if (confirmation !== `approve ${scope.workflowId} ${scope.contractRevision}`) reject('PLAN_REVIEW_REQUIRED');
  const reviewedScope = validateSession(scope);
  const plan = validatePlan(raw, reviewedScope, { approved: true });
  return { schemaVersion: 2, scope: reviewedScope, plan, checksum: approvalChecksum(reviewedScope, plan) };
}

function approvalChecksum(scope, plan) {
  return createHash('sha256').update(JSON.stringify({ scope, plan })).digest('hex');
}

export function readApproval(raw, scope) {
  const approval = shape(raw, ['schemaVersion', 'scope', 'plan', 'checksum'], 'PLAN_REVIEW_REQUIRED');
  if (approval.schemaVersion !== 2 || JSON.stringify(validateSession(approval.scope)) !== JSON.stringify(scope)) reject('PLAN_REVIEW_REQUIRED');
  const plan = validatePlan(approval.plan, scope, { approved: true });
  if (approval.checksum !== approvalChecksum(scope, plan)) reject('PLAN_REVIEW_REQUIRED');
  return plan;
}

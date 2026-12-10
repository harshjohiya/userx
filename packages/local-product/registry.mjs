import { approve, validateSession } from '../assisted-journey/plan.mjs';

const identity = /^[a-z][a-z0-9-]{0,63}$/u;
const label = /^[\p{L}\p{N}][\p{L}\p{N} &'().-]{0,63}$/u;
const bad = () => { throw new Error('INVALID_PROJECT'); };
const keyset = (value, keys) => value && Object.getPrototypeOf(value) === Object.prototype &&
  Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key));

export function buildRegistry(entries) {
  if (!Array.isArray(entries) || !entries.length || entries.length > 24) bad();
  const profiles = new Map();
  const workflows = new Set();
  for (const entry of entries) {
    if (!entry || typeof entry.id !== 'string' || !identity.test(entry.id) || typeof entry.name !== 'string' || !label.test(entry.name) || profiles.has(entry.id) ||
        typeof entry.integrationRevision !== 'string' || !/^r[1-9]\d{0,5}$/u.test(entry.integrationRevision) ||
        typeof entry.fixture?.setup !== 'function' || !Array.isArray(entry.observers)) bad();
    const scope = validateSession(entry.scope);
    const completionTarget = entry.completionTarget;
    const completionTargets = entry.completionTargets ?? (completionTarget === undefined ? [] : [completionTarget]);
    if (!Array.isArray(completionTargets) || completionTargets.length > 12 ||
        completionTargets.some((target) => !keyset(target, ['role', 'name']) ||
          !['heading', 'button', 'link', 'textbox', 'checkbox', 'combobox'].includes(target.role) ||
          !scope.labels.includes(target.name)) ||
        new Set(completionTargets.map(({ role, name }) => JSON.stringify([role, name]))).size !== completionTargets.length) bad();
    if (workflows.has(scope.workflowId)) bad();
    workflows.add(scope.workflowId);
    const observers = entry.observers.map((observer) => {
      if (!keyset(observer, ['id', 'role', 'label', 'fields']) || typeof observer.id !== 'string' || !identity.test(observer.id) ||
          typeof observer.label !== 'string' || !label.test(observer.label) ||
          !['ui', 'saved'].includes(observer.role) || !Array.isArray(observer.fields) ||
          !observer.fields.every((key) => typeof key === 'string' && identity.test(key)) ||
          typeof (observer.role === 'ui' ? entry.fixture.ui : entry.fixture.saved)?.[observer.id] !== 'function') bad();
      return structuredClone(observer);
    });
    if (new Set(observers.map(({ id }) => id)).size !== observers.length) bad();
    const plan = { schemaVersion: 1, workflowId: scope.workflowId, contractRevision: scope.contractRevision,
      objective: scope.objective, steps: [{ action: 'navigate', path: new URL(scope.url).pathname }],
      preconditions: [], uiOutcomes: [], savedEvidence: [], unknowns: [], expected: entry.defaults };
    const { expected: defaults } = approve(plan, scope, `approve ${scope.workflowId} ${scope.contractRevision}`).plan;
    if (defaults.some((source) => !observers.some((observer) => observer.id === source.id && observer.role === source.role &&
        Object.keys(source.fields).every((key) => observer.fields.includes(key))))) bad();
    profiles.set(entry.id, { ...entry, scope, defaults, observers, completionTargets: structuredClone(completionTargets) });
  }
  return profiles;
}

export function projectSettings(raw, profiles) {
  if (!keyset(raw, ['id', 'name', 'profileId', 'url']) || typeof raw.id !== 'string' || !identity.test(raw.id) ||
      typeof raw.name !== 'string' || !label.test(raw.name) ||
      typeof raw.url !== 'string') bad();
  const profile = profiles.get(raw.profileId);
  if (!profile) bad();
  const scope = validateSession({ ...profile.scope, url: raw.url });
  if (new URL(scope.url).origin !== new URL(profile.scope.url).origin) bad();
  const original = raw.id === profile.id;
  const workflowId = original ? scope.workflowId : raw.id;
  if (!original && [...profiles.values()].some((entry) => entry.scope.workflowId === workflowId)) bad();
  return { settings: { ...raw, url: scope.url }, definition: { ...profile, id: raw.id, name: raw.name,
    scope: { ...scope, workflowId } } };
}

import { z } from 'zod';
import { safeText } from './model-context.mjs';
import { discoverySeed, simplePath } from '../assisted-journey/application-map.mjs';
import { discoveryTransport } from '../assisted-journey/discovery-transport.mjs';
import { buildRegistry } from './registry.mjs';

const path = z.string().max(100).regex(simplePath);
const readable = z.enum(['script', 'stylesheet', 'fetch', 'xhr', 'image', 'font']);
const locator = z.strictObject({ page: path, role: z.enum(['button', 'link', 'tab', 'menuitem', 'dialog', 'heading', 'textbox']),
  name: z.string().refine((name) => safeText(name, 90)) });
const selectors = /^[a-z][a-z0-9_-]*(?:\.[a-z][a-z0-9_-]*)?$|^[.#][a-z][a-z0-9_-]*$/iu;
const field = z.string().regex(/^[a-z][a-z0-9-]{0,63}$/u);
const syntheticText = z.string().min(1).max(150).refine((value) => Boolean(value.trim()) && !/[\x00-\x1f\x7f]/u.test(value));
const scalar = z.union([z.string().max(150), z.number(), z.boolean(), z.null()]);
export const probeInput = z.strictObject({ paths: z.array(path).max(12), reads: z.array(path).max(20), scripts: z.boolean() });
const savedSchema = z.strictObject({ path, collection: field.or(z.literal('')), markerField: field,
  markerValue: syntheticText, count: z.number().int().min(0).max(100),
  fields: z.array(z.strictObject({ name: field, value: scalar })).max(8), complete: z.literal(true),
  auth: z.strictObject({ cookie: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/u),
    environment: z.string().regex(/^USERX_DISCOVERY_[A-Z0-9_]{1,48}$/u) }).nullable() });
export const observerProbeInput = z.strictObject({ saved: savedSchema, isolated: z.literal(true) });
const configSchema = z.strictObject({
  persona: z.enum(['first-time', 'non-technical', 'experienced']),
  external: z.boolean(), isolated: z.literal(true), pages: z.array(path).min(1).max(12),
  reads: z.array(z.strictObject({ path, type: readable })).max(20),
  controls: z.array(locator.extend({ interaction: z.enum(['observe', 'read', 'mutation']), target: path.optional() })).min(1).max(24),
  goal: locator, completion: locator.pick({ role: true, name: true }).nullable().optional(),
  write: z.strictObject({ path, fields: z.array(z.strictObject({ selector: z.string().regex(/^#[a-z][a-z0-9_-]{0,79}$/iu),
    value: syntheticText })).max(10) }).nullable(),
  ui: z.strictObject({ selector: z.string().max(80).regex(selectors), text: syntheticText,
    count: z.number().int().min(0).max(100) }),
  saved: savedSchema.nullable(),
});

const fail = () => { throw new Error('INVALID_GENERIC_REGISTRATION'); };
const invalidReview = (issues) => { throw Object.assign(new Error('INVALID_GENERIC_REGISTRATION'), { issues }); };
const invalidField = (path) => {
  if (path[0] === 'write') return path[1] === 'path' ? 'Enter an exact same-origin POST path, such as /api/records.' :
    'Use non-empty synthetic input values of at most 150 characters.';
  if (path[0] === 'ui') {
    if (path[1] === 'selector') return 'Enter a simple visible result selector, such as #status or .record-title.';
    if (path[1] === 'text') return 'Enter exact visible text of at most 150 characters for the refreshed result.';
    return 'Enter a whole-number expected UI count from 0 to 100.';
  }
  if (path[0] === 'saved') {
    if (path[1] === 'auth') return 'For separate credentials, enter a valid cookie name and a USERX_DISCOVERY_ environment variable.';
    if (path[1] === 'complete') return 'Confirm that the saved-state read is authorized, independent and complete.';
    if (path[1] === 'path') return 'Enter an exact same-origin GET path for the saved-state observer.';
    if (path[1] === 'markerValue') return 'Enter a synthetic marker value of at most 150 characters.';
    if (path[1] === 'count') return 'Enter a whole-number expected saved count from 0 to 100.';
    return 'Use lowercase letters, numbers and hyphens for the marker, collection and comparison field names.';
  }
  if (path[0] === 'isolated') return 'Confirm that the application and test data are isolated.';
  if (path[0] === 'pages') return 'Discover and keep at least one reviewed page.';
  if (path[0] === 'reads') return 'Select at most 20 exact discovered read routes.';
  if (path[0] === 'controls' || path[0] === 'goal') return 'Choose a goal from the discovered controls and review at most 24 controls.';
  return 'Check the default persona and the selected completion control.';
};
export const controlKey = ({ page, role, name }) => JSON.stringify([page, role, name]);
const attested = { status: 'ok', authorized: true, independentOfAction: true, scoped: true, fresh: true, complete: true };
const unavailable = { status: 'unavailable' };
const observerTimeoutMs = 2500;

async function readSaved(origin, saved, signal) {
  if (saved.auth && !process.env[saved.auth.environment]) return { code: 'CREDENTIAL_MISSING' };
  let cookie;
  try { cookie = discoverySeed({ auth: saved.auth }, origin); }
  catch { return { code: 'CREDENTIAL_INVALID' }; }

  const deadline = AbortSignal.timeout(observerTimeoutMs);
  const bounded = AbortSignal.any([signal, deadline]);
  let response;
  try {
    response = await discoveryTransport(origin, cookie, bounded)
      .read(new URL(saved.path, origin).href, 'GET', observerTimeoutMs, true);
  } catch (error) {
    if (signal.aborted) throw new Error('CANCELLED');
    if (deadline.aborted) return { code: 'TIMEOUT' };
    if (error.message === 'DISCOVERY_RESPONSE_LIMIT') return { code: 'RESPONSE_LIMIT' };
    if (error.message === 'DISCOVERY_ORIGIN_BLOCKED') return { code: 'ORIGIN_BLOCKED' };
    return { code: 'CONNECTION_FAILED' };
  }
  if ([401, 403].includes(response.status)) return { code: 'AUTH_REJECTED', status: 'unauthorized' };
  if (response.status >= 300 && response.status < 400) return { code: 'REDIRECT' };
  if (response.status !== 200) return { code: 'HTTP_ERROR' };
  const mediaType = response.headers['content-type']?.split(';', 1)[0].trim().toLowerCase();
  if (!/^application\/(?:[a-z0-9._+-]+\+)?json$/u.test(mediaType ?? '')) return { code: 'CONTENT_TYPE' };
  let data;
  try { data = JSON.parse(response.body.toString('utf8')); }
  catch { return { code: 'INVALID_JSON' }; }
  let rows = data;
  if (saved.collection) rows = data && Object.hasOwn(data, saved.collection) ? data[saved.collection] : undefined;
  if (!Array.isArray(rows) || rows.length > 1000) return { code: 'COLLECTION_INVALID', status: 'malformed' };
  if (rows.some((row) => !row || !Object.hasOwn(row, saved.markerField) || typeof row[saved.markerField] !== 'string')) {
    return { code: 'MARKER_FIELD_INVALID', status: 'malformed' };
  }
  const records = rows.filter((row) => row[saved.markerField] === saved.markerValue)
    .map((row) => Object.fromEntries(saved.fields.filter(({ name }) => Object.hasOwn(row, name))
      .map(({ name }) => [name, row[name]])));
  return { code: 'READY', records };
}

export async function checkSavedObserver(origin, saved, signal) {
  const { code, records } = await readSaved(origin, saved, signal);
  return records?.length ? 'MARKER_PRESENT' : code;
}

export function catalogFor(map, { assistant = false } = {}) {
  return { pages: map.pages.map(({ path }) => path), suggestedPages: [...new Set(map.pages.flatMap(({ suggestedPaths }) => suggestedPaths))],
    controls: map.pages.flatMap((page) => page.controls.filter(({ locator, name, field: isField }) => locator && !isField && safeText(name, 90))
      .map(({ role, name, submit, disabled, target, form }) => ({ page: page.path, role, name, submit, disabled,
        ...(assistant && { form }), ...(target ? { target } : {}) }))).slice(0, 48),
    fields: map.pages.flatMap((page) => page.controls.filter(({ field, selector, type }) => field && selector &&
      ['text', 'search', 'textarea', 'email', 'tel', 'url', 'number'].includes(type))
      .map(({ selector, name, required, type, form, disabled }) => ({ selector, name: safeText(name, 90) ? name : selector,
        required, page: page.path, ...(assistant && { type, form, disabled }) }))).slice(0, 24),
    resources: map.resources, forms: map.pages.flatMap(({ path, forms }) => forms.map((form, index) =>
      ({ page: path, ...(assistant && { index }), ...form }))),
    ...(assistant && { signals: map.pages.flatMap(({ path, signals }) => (signals ?? []).filter(({ text }) => safeText(text, 90))
      .map((signal) => ({ page: path, ...signal }))).slice(0, 24) }),
    authenticatedBoundary: map.authBoundary === true, redirects: map.redirects };
}

export function reviewGeneric(raw, proposal) {
  const config = configSchema.safeParse(raw);
  if (!config.success) invalidReview([...new Set(config.error.issues.map(({ path }) => invalidField(path)))]);
  const value = config.data;
  const proposed = new Map(proposal.controls.map((control) => [controlKey(control), control]));
  const issues = [];
  if (value.pages.some((page) => !proposal.pages.includes(page))) issues.push('Discover every selected page before saving it.');
  if (value.controls.some((item) => {
    const match = proposed.get(controlKey(item));
    return !match || item.target !== match.target || (item.interaction === 'read' && match.submit) || !value.pages.includes(item.page);
  })) issues.push('Choose controls on discovered pages. Submit buttons require a write review.');
  if (!value.controls.some((control) => controlKey(control) === controlKey(value.goal))) {
    issues.push('Include the selected goal in the reviewed controls.');
  }
  if (value.reads.some(({ path, type }) => !proposal.resources.some((item) => item.path === path && item.type === type))) {
    issues.push('Discover the selected resource paths before including them as reads.');
  }
  if (value.write?.fields.some(({ selector }) => !proposal.fields.some((entry) => entry.selector === selector &&
    value.controls.some((control) => control.interaction === 'mutation' && control.page === entry.page)))) {
    issues.push('Choose synthetic inputs from the discovered page containing the write control.');
  }
  if (value.controls.filter(({ interaction }) => interaction === 'mutation').length !== (value.write ? 1 : 0)) {
    issues.push('Review one write button and its exact POST path, or leave writes out of this configuration.');
  }
  if (value.completion && !value.controls.some(({ role, name }) => role === value.completion.role && name === value.completion.name)) {
    issues.push('Choose a completion signal from the reviewed controls.');
  }
  if (new Set(value.saved?.fields.map(({ name }) => name)).size !== (value.saved?.fields.length ?? 0)) {
    issues.push('Enter each saved-state comparison field once.');
  }
  if (issues.length) invalidReview(issues);
  return value;
}

function cookieSeed(settings) {
  const origin = new URL(settings.url);
  const auth = settings.boundaries.auth;
  if (!auth) return {};
  const adaptiveCookie = discoverySeed(settings.boundaries, origin);
  return { adaptiveCookie, storageState: { origins: [], cookies: [{ name: auth.cookie,
    value: adaptiveCookie.slice(auth.cookie.length + 1), domain: origin.hostname, path: '/', expires: -1,
    httpOnly: true, secure: origin.protocol === 'https:', sameSite: 'Strict' }] } };
}

export function genericDefinition(settings, raw, revision) {
  const config = configSchema.safeParse(raw);
  if (!config.success) fail();
  const { pages, reads, controls, goal, completion, write, ui, saved, persona } = config.data;
  const application = new URL(settings.url);
  const { origin } = application;
  const mutations = controls.filter(({ interaction }) => interaction === 'mutation');
  if (mutations.length !== (write ? 1 : 0) || (write && settings.boundaries.authorized !== true) ||
      new Set(saved?.fields.map(({ name }) => name)).size !== (saved?.fields.length ?? 0)) fail();
  const inputs = (write?.fields ?? []).map(({ selector, value }, index) => ({ id: 'field-' + (index + 1), selector,
    entries: [{ id: 'synthetic', value }] }));
  const fields = Object.fromEntries((saved?.fields ?? []).map(({ name, value }) => [name, value]));
  const fieldNames = Object.keys(fields);
  const preflight = write && saved ? (signal) => checkSavedObserver(application, saved, signal) : undefined;
  const scope = { schemaVersion: 1, authorized: true, staging: settings.boundaries.staging, url: settings.url,
    workflowId: settings.id, contractRevision: 'r1', objective: settings.objective, pages,
    requests: [...new Set(reads.map(({ path }) => path))].map((path) => ({ origin, path, method: 'GET' })),
    labels: [...new Set(controls.map(({ name }) => name))], clicks: mutations.map(({ name }) => name),
    fixtureModule: './configured.mjs', inputs, fileInputs: [],
    adaptive: { synthetic: true, exact: true, pages, reads, controls: controls.map(({ interaction, ...control }) => ({
      ...control, ...(interaction === 'observe' ? {} : { interaction }),
      ...(interaction === 'mutation' ? { inputs: inputs.map(({ id }) => id) } : {}),
    })).map(({ target, ...control }) => control.interaction === 'read' && target ? { ...control, target } : control), goal },
  };
  if (write) scope.requests.push({ method: 'POST', origin, path: write.path });
  if (completion && !controls.some(({ role, name }) => role === completion.role && name === completion.name)) fail();
  const definition = { id: settings.id, name: settings.name, integrationRevision: 'r' + revision, scope, defaultPersona: persona,
    templateLabel: 'Use configured evidence', generic: true, completionTargets: completion ? [completion] : [],
    observers: [{ id: 'visible-result', role: 'ui', label: 'Refreshed UI matches', fields: ['text'] },
      { id: 'saved-result', role: 'saved', label: 'Independent saved records', fields: fieldNames }],
    defaults: [{ id: 'visible-result', role: 'ui', count: ui.count, fields: { text: ui.text } },
      { id: 'saved-result', role: 'saved', count: saved?.count ?? 1, fields }],
    fixture: {
      preflight,
      async setup(phase, signal, observerPreflight) {
        const seed = cookieSeed(settings);
        if (phase !== 'execution' || !preflight) return seed;
        const baseline = observerPreflight ?? await preflight(signal);
        if (baseline === 'MARKER_PRESENT') throw new Error('LOCAL_FIXTURE_REQUIRED');
        return { ...seed, freshMarker: baseline === 'READY' };
      },
      ui: { 'visible-result': async (page, _seed, signal) => {
        const response = await page.reload({ waitUntil: 'domcontentloaded', timeout: 4000 });
        if (!response?.ok() || signal.aborted || !pages.includes(new URL(page.url()).pathname) ||
            new URL(page.url()).origin !== origin) return unavailable;
        await page.waitForLoadState('networkidle', { timeout: 2000 });
        const values = await page.locator(ui.selector + ':visible').allTextContents();
        return { ...attested, refreshed: true, records: values.map((text) => text.trim()).filter((text) => text === ui.text)
          .map((text) => ({ text })) };
      } },
      saved: { 'saved-result': async (seed, signal) => {
        if (!saved || (write && !seed.freshMarker)) return unavailable;
        const { code, records, status = 'unavailable' } = await readSaved(application, saved, signal);
        return code === 'READY' ? { ...attested, records } : { status };
      } },
    },
  };
  return buildRegistry([definition]).get(settings.id);
}

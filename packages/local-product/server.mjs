import { catalogFor, checkSavedObserver, genericDefinition, observerProbeInput, probeInput, reviewGeneric } from './generic-registration.mjs';
import { discoverApplication } from '../assisted-journey/application-map.mjs';
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createSession } from './session.mjs';
import { buildRegistry, projectSettings } from './registry.mjs';
import { openWorkspace } from './workspace.mjs';
import { discoverySettings, onboardingSession, transferCandidate } from './onboarding.mjs';
import { staticReads } from '../assisted-journey/browser.mjs';
import { tools, bridgeErrors } from '../mcp-server/tools.mjs';
import { configurationTools } from '../mcp-server/configuration-tools.mjs';
import { previewConfiguration, resolveConfigurationProposal } from './configuration-assistant.mjs';

const registrationBinding = ({ id, integrationRevision, scope, completionTargets, observers, defaults }) =>
  createHash('sha256').update(JSON.stringify({ id, integrationRevision, scope, completionTargets, observers, defaults, staticReads })).digest('hex');

const errors = new Set(['INVALID_COMMAND', 'INVALID_PROJECT', 'INVALID_SESSION', 'INVALID_PLAN', 'INVALID_STEP',
  'PLAN_REVIEW_REQUIRED', 'DISCOVERY_REQUIRED', 'UNKNOWN_OBSERVER', 'CONTRACT_REVISION_CONFLICT', 'REVISION_LIMIT',
  'BUSY', 'CANCELLED', 'PREVIEW_REQUIRED', 'MODEL_UNAVAILABLE', 'MODEL_TIMEOUT', 'MODEL_INVALID_OUTPUT', 'MODEL_REQUEST_FAILED',
  'MODEL_INPUT_TOO_LARGE', 'NAVIGATION_BLOCKED', 'LOCAL_FIXTURE_REQUIRED', 'BODY_TOO_LARGE',
  'INVALID_GENERIC_REGISTRATION', 'INVALID_OBSERVER_CONFIGURATION', 'INVALID_JOURNEY', 'INVALID_WAIT_TARGET', 'PROJECT_LIMIT',
  'WORKSPACE_FULL', 'MAP_REVIEW_REQUIRED', 'INVALID_SEMANTIC_CONTEXT', ...bridgeErrors]);
const headers = {
  'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
  'cross-origin-resource-policy': 'same-origin', 'x-frame-options': 'DENY',
  'content-security-policy': "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
};
const assets = new Map([['js', 'text/javascript; charset=utf-8'], ['css', 'text/css; charset=utf-8'],
  ['svg', 'image/svg+xml'], ['png', 'image/png'], ['woff2', 'font/woff2']]);
const asset = /^\/assets\/[a-zA-Z0-9_-]+\.(js|css|svg|png|woff2)$/u;

function reply(response, code, data, contentType = 'application/json; charset=utf-8') {
  response.writeHead(code, { ...headers, 'content-type': contentType });
  response.end(contentType.startsWith('application/json') ? JSON.stringify(data) : data);
}

async function json(request) {
  const limit = 64 * 1024;
  if (Number(request.headers['content-length']) > limit) throw new Error('BODY_TOO_LARGE');
  const buffers = [];
  let bytes = 0;
  for await (const buffer of request) {
    bytes += buffer.length;
    if (bytes > limit) throw new Error('BODY_TOO_LARGE');
    buffers.push(buffer);
  }
  try { return JSON.parse(Buffer.concat(buffers).toString('utf8')); } catch { throw new Error('INVALID_COMMAND'); }
}

export function localServer({ project, profiles, workspace, model = {}, dist, hooks, external }) {
  const token = randomBytes(32).toString('base64url');
  const sessions = new Map();
  const settings = new Map();
  const configuring = new Set();
  const registrationReviews = new Map();
  const genericDrafts = new Map();
  const genericTasks = new Map();
  if (external && (!/^[a-f0-9]{64}$/u.test(external.token) || !Array.isArray(external.projects) ||
      !external.projects.length || external.projects.length > 24 ||
      external.projects.some((id) => !/^[a-z][a-z0-9-]{0,63}$/u.test(id)))) throw new Error('INVALID_EXTERNAL_CONFIGURATION');
  const recent = new Map();
  let exploring = false;
  const access = { allowed: (id) => Boolean(external && (external.projects.includes(id) || settings.get(id)?.generic?.config.external)), lastSeen: (id) => recent.get(id),
    acquireExploration() {
      if (exploring) throw new Error('BUSY');
      exploring = true;
      return () => { exploring = false; };
    },
  };
  if (project) sessions.set(project.id, createSession(project, model, hooks, undefined, access));
  else {
    for (const profile of profiles.values()) {
      settings.set(profile.id, { id: profile.id, profileId: profile.id, name: profile.name, url: profile.scope.url });
    }
    for (const saved of workspace.settings()) {
      if (profiles.has(saved.id) && saved.id !== saved.profileId) throw new Error('INVALID_PROJECT');
      settings.set(saved.id, saved);
    }
    for (const config of settings.values()) register(config);
  }
  function register(config) {
    if (config.generic) {
      const { generic, ...base } = config;
      discoverySettings(base);
      const definition = genericDefinition(base, generic.config, generic.revision);
      settings.set(config.id, config);
      sessions.set(config.id, createSession(definition, model, hooks, { workspace, settings: config }, access));
      return;
    }
    if (Object.hasOwn(config, 'boundaries') && config.profileId === null) {
      const discovery = discoverySettings(config);
      settings.set(config.id, discovery.settings);
      sessions.set(config.id, onboardingSession(discovery, model, hooks, workspace));
      return;
    }
    if (Object.hasOwn(config, 'boundaries')) {
      const { registrationBinding: binding, ...raw } = config;
      discoverySettings(raw);
      const profile = profiles.get(config.profileId);
      if (!profile || new URL(config.url).origin !== new URL(profile.scope.url).origin ||
          !profile.scope.pages.includes(new URL(config.url).pathname)) {
        register({ ...raw, profileId: null });
        return;
      }
      const { definition } = projectSettings({ id: config.id, name: config.name, profileId: config.profileId, url: config.url }, profiles);
      if (binding !== registrationBinding(definition)) {
        register({ ...raw, profileId: null });
        return;
      }
      settings.set(config.id, config);
      sessions.set(config.id, createSession(definition, model, hooks, { workspace, settings: config }, access));
      return;
    }
    const { settings: validated, definition } = projectSettings(config, profiles);
    settings.set(validated.id, validated);
    sessions.set(validated.id, createSession(definition, model, hooks, { workspace, settings: validated }, access));
  }
  const defaultId = sessions.keys().next().value;
  const capabilities = () => ({
    token, ...sessions.get(defaultId).capabilities, startAtProjects: process.env.USERX_PILOT_START === '1', externalEnabled: Boolean(access.allowed(defaultId) && sessions.get(defaultId).external),
    projects: [...settings.values()],
    profiles: profiles ? [...profiles.values()].map(({ id, name, scope }) => ({ id, name, url: scope.url,
      origin: new URL(scope.url).origin, pages: scope.pages })) : [],
  });
  async function command(action, payload, requested) {
    if (['genericdiscover', 'genericconfig', 'genericobserver', 'genericreview', 'genericsave',
      'genericassistantpreview', 'genericassistantshare', 'genericassistantstatus', 'genericassistantrevoke'].includes(action) && profiles) {
      const prior = settings.get(requested);
      const session = sessions.get(requested);
      if (!prior?.boundaries || prior.profileId !== null || !session) throw new Error('INVALID_PROJECT');
      const draft = genericDrafts.get(requested);
      const { generic, ...base } = prior;
      if (action === 'genericconfig') {
        const boundaries = draft?.base?.boundaries ?? base.boundaries;
        return { current: generic ?? null, revisions: workspace.read(requested).registrations ?? [], proposals: draft?.catalog ?? null,
          mapId: draft?.mapId ?? generic?.revision ?? null, assistantAvailable: Boolean(external), emerging: session.discoveryProposals?.() ?? null,
          boundaries: { paths: boundaries.paths, reads: boundaries.reads, scripts: boundaries.scripts } };
      }
      if (configuring.has(requested) || session.busy()) throw new Error('BUSY');
      if (action.startsWith('genericassistant')) {
        if (!external || !draft?.catalog) throw new Error('DISCOVERY_REQUIRED');
        if (action === 'genericassistantpreview') {
          if (payload?.mapId !== draft.mapId) throw new Error('MAP_REVIEW_REQUIRED');
          const assistant = previewConfiguration(draft.catalog, draft.base);
          draft.assistant = assistant;
          return { context: assistant.input };
        }
        const assistant = draft.assistant;
        if (!assistant || assistant.input.contextId !== payload?.contextId) throw new Error('CONTEXT_REVIEW_REQUIRED');
        if (action === 'genericassistantshare') {
          if (assistant.expires !== null) throw new Error('STALE_CONTEXT');
          assistant.expires = Date.now() + 300_000;
          return { shared: true };
        }
        if (action === 'genericassistantrevoke') {
          delete draft.assistant;
          return { shared: false };
        }
        return { shared: assistant.expires > Date.now(), proposal: assistant.proposal };
      }
      if (action === 'genericobserver') {
        const input = observerProbeInput.safeParse(payload);
        if (!input.success) throw new Error('INVALID_OBSERVER_CONFIGURATION');
        const controller = new AbortController();
        configuring.add(requested);
        genericTasks.set(requested, controller);
        try {
          return { code: await checkSavedObserver(new URL(base.url), input.data.saved, controller.signal) };
        } finally { configuring.delete(requested); genericTasks.delete(requested); }
      }
      if (action === 'genericdiscover') {
        const input = probeInput.safeParse(payload);
        if (!input.success) throw new Error('INVALID_COMMAND');
        const { paths, reads, scripts } = input.data;
        const config = discoverySettings({ ...base, boundaries: { ...base.boundaries, paths, reads, scripts } });
        configuring.add(requested);
        genericDrafts.delete(requested);
        const controller = new AbortController();
        genericTasks.set(requested, controller);
        try {
          const map = await discoverApplication(config.scope, config.settings.boundaries, controller.signal);
          const catalog = catalogFor(map, { assistant: true });
          genericDrafts.set(requested, { catalog, mapId: randomUUID(), base: config.settings });
          return { catalog, mapId: genericDrafts.get(requested).mapId };
        } finally { configuring.delete(requested); genericTasks.delete(requested); }
      }
      if (action === 'genericreview') {
        const runtime = session.discoveryProposals?.();
        const currentId = draft?.mapId ?? generic?.revision;
        if (!currentId || payload?.mapId !== currentId) throw new Error('MAP_REVIEW_REQUIRED');
        if (draft) delete draft.review;
        const approved = generic?.config;
        const priorCatalog = approved ? {
          pages: approved.pages, controls: approved.controls, resources: approved.reads,
          fields: (approved.write?.fields ?? []).flatMap(({ selector }) => approved.controls.filter(({ interaction }) => interaction === 'mutation')
            .map(({ page }) => ({ page, selector }))),
        } : { pages: [], controls: [], resources: [], fields: [] };
        const observed = draft?.catalog ?? { pages: [], controls: [], resources: [], fields: [] };
        const proposals = { pages: [...priorCatalog.pages, ...observed.pages, ...(runtime?.pages ?? [])],
          controls: [...priorCatalog.controls, ...observed.controls, ...(runtime?.controls ?? [])],
          fields: [...priorCatalog.fields, ...observed.fields, ...(runtime?.fields ?? [])],
          resources: [...priorCatalog.resources, ...observed.resources, ...(runtime?.resources ?? [])] };
        let config;
        try { config = reviewGeneric(payload.config, proposals); }
        catch (error) { if (error.issues) return { issues: error.issues }; throw error; }
        const proposalId = payload.proposalId;
        if (proposalId !== undefined && (!draft?.assistant?.proposal || proposalId !== draft.assistant.proposal.id)) {
          throw new Error('STALE_CONTEXT');
        }
        const revision = (generic?.revision ?? 0) + 1;
        if (revision > 30) throw new Error('REVISION_LIMIT');
        const next = { ...(draft?.base ?? base), generic: { revision, config } };
        genericDefinition(draft?.base ?? base, config, revision);
        const reviewId = randomUUID();
        genericDrafts.set(requested, { ...draft, mapId: currentId, review: { reviewId, prior, next, proposalId, expires: Date.now() + 300_000 } });
        return { reviewId, revision, config, url: next.url };
      }
      const reviewed = draft?.review;
      if (!reviewed || reviewed.prior !== prior || reviewed.reviewId !== payload?.reviewId || reviewed.expires < Date.now()) throw new Error('PLAN_REVIEW_REQUIRED');
      genericDrafts.delete(requested);
      configuring.add(requested);
      try {
        await workspace.update(requested, reviewed.next, (entry) => {
          entry.registrations = [...(entry.registrations ?? []), { ...reviewed.next.generic, at: new Date().toISOString(),
            ...(reviewed.proposalId && { configurationProposalId: reviewed.proposalId }) }];
        });
        register(reviewed.next);
        return capabilities();
      } finally { configuring.delete(requested); }
    }
    if (action === 'cancel' && genericTasks.has(requested)) {
      genericTasks.get(requested).abort();
      return sessions.get(requested).command('state', {});
    }
    if (action === 'connect' && profiles) {
      const { settings: next } = discoverySettings(payload);
      if (next.profileId !== null || settings.has(next.id) || profiles.has(next.id) ||
          [...profiles.values()].some(({ scope }) => scope.workflowId === next.id)) throw new Error('INVALID_PROJECT');
      if (configuring.has(next.id)) throw new Error('BUSY');
      configuring.add(next.id);
      try {
        await workspace.update(next.id, next, () => {});
        register(next);
      } finally { configuring.delete(next.id); }
      return capabilities();
    }
    if ((action === 'reviewregistration' || action === 'register') && profiles) {
      const previous = settings.get(requested);
      const session = sessions.get(requested);
      if (!previous || previous.profileId !== null || Object.keys(payload ?? {}).length !== (action === 'register' ? 2 : 1) ||
          typeof payload.profileId !== 'string') {
        throw new Error('INVALID_PROJECT');
      }
      if (configuring.has(requested) || session.busy()) throw new Error('BUSY');
      const next = { ...previous, profileId: payload.profileId };
      const { definition } = projectSettings({ id: next.id, name: next.name, profileId: next.profileId, url: next.url }, profiles);
      const candidate = session.transfer();
      if (action === 'reviewregistration') {
        const id = randomUUID();
        registrationReviews.set(requested, { id, profileId: next.profileId, candidate, binding: registrationBinding(definition) });
        const { url, pages, requests, clicks } = definition.scope;
        return { id, url, pages, requests, clicks, staticReads, observers: definition.observers,
          completionTargets: definition.completionTargets };
      }
      const reviewed = registrationReviews.get(requested);
      registrationReviews.delete(requested);
      if (!reviewed || reviewed.id !== payload.reviewId || reviewed.profileId !== next.profileId ||
          reviewed.candidate !== candidate || !candidate || reviewed.binding !== registrationBinding(definition)) throw new Error('PLAN_REVIEW_REQUIRED');
      next.registrationBinding = reviewed.binding;
      const draft = transferCandidate(candidate, definition.scope, definition.completionTargets);
      configuring.add(requested);
      try {
        await workspace.update(requested, next, (entry) => {
          if (!draft) return;
          if (entry.journeys.length >= 60) throw new Error('WORKSPACE_FULL');
          entry.journeys.push(draft);
        });
        register(next);
      } finally { configuring.delete(requested); }
      return capabilities();
    }
    if (action === 'projects' && profiles) {
      if (payload && Object.keys(payload).length === 0) return capabilities();
      throw new Error('INVALID_COMMAND');
    }
    if (action === 'configure' && profiles) {
      const { settings: next } = projectSettings(payload, profiles);
      const previous = settings.get(next.id);
      if (previous && Object.hasOwn(previous, 'boundaries')) throw new Error('INVALID_PROJECT');
      if ((previous && previous.profileId !== next.profileId) || (profiles.has(next.id) && next.id !== next.profileId)) {
        throw new Error('INVALID_PROJECT');
      }
      if (configuring.has(next.id) || sessions.get(next.id)?.busy()) throw new Error('BUSY');
      configuring.add(next.id);
      try {
        await workspace.update(next.id, next, () => {});
        register(next);
      } finally { configuring.delete(next.id); }
      return capabilities();
    }
    const session = sessions.get(requested === undefined ? defaultId : requested);
    if (!session) throw new Error('INVALID_PROJECT');
    if (configuring.has(requested ?? defaultId)) throw new Error('BUSY');
    if (action === 'project' && payload && Object.keys(payload).length === 0) return session.capabilities;
    return session.command(action, payload);
  }
  const server = createServer({ requestTimeout: 40_000, headersTimeout: 6_000 }, async (request, response) => {
    const host = `127.0.0.1:${server.address().port}`;
    const origin = `http://${host}`;
    if (request.headers.host !== host || request.socket.remoteAddress !== '127.0.0.1' ||
        (request.headers.origin !== undefined && request.headers.origin !== origin)) {
      reply(response, 403, { error: 'LOCAL_ACCESS_REQUIRED' });
      return;
    }
    const path = request.url;
    if (path === '/external-agent') {
      const supplied = request.headers['x-userx-external-token'];
      if (!external || request.headers.origin !== undefined || request.headers['sec-fetch-site'] !== undefined ||
          typeof supplied !== 'string' || !/^[a-f0-9]{64}$/u.test(supplied) ||
          !timingSafeEqual(Buffer.from(supplied), Buffer.from(external.token))) {
        reply(response, 403, { error: 'EXTERNAL_ACCESS_REQUIRED' });
        return;
      }
      const controller = new AbortController();
      response.once('close', () => controller.abort());
      try {
        if (request.method !== 'POST' || request.headers['content-type'] !== 'application/json') throw new Error('INVALID_COMMAND');
        const envelope = await json(request);
        if (!envelope || Object.keys(envelope).length !== 2 || !Object.hasOwn(envelope, 'arguments') ||
            typeof envelope.tool !== 'string' || !Object.hasOwn(tools, envelope.tool)) throw new Error('INVALID_COMMAND');
        const [, input, output] = tools[envelope.tool];
        const args = input.safeParse(envelope.arguments);
        if (!args.success) throw new Error('INVALID_COMMAND');
        if (controller.signal.aborted) return;
        const { projectId } = args.data;
        let result;
        if (envelope.tool === 'list_projects' || envelope.tool === 'discover_applications') {
          result = { projects: [...sessions].filter(([id]) => access.allowed(id)).map(([id, session]) => ({ projectId: id,
            kind: session.external ? 'registered' : 'discovery', reviewed: session.external?.reviewed() ?? false })) };
          for (const { projectId: id } of result.projects) recent.set(id, new Date().toISOString());
        } else if (Object.hasOwn(configurationTools, envelope.tool)) {
          const assistant = genericDrafts.get(projectId)?.assistant;
          if (!assistant || assistant.expires === null) throw new Error('CONTEXT_REVIEW_REQUIRED');
          if (assistant.input.contextId !== args.data.contextId || assistant.expires <= Date.now()) throw new Error('STALE_CONTEXT');
          if (configuring.has(projectId)) throw new Error('BUSY');
          if (envelope.tool === 'get_configuration_context') result = assistant.input;
          else {
            if (assistant.proposal) throw new Error('STALE_CONTEXT');
            assistant.proposal = resolveConfigurationProposal(assistant, args.data.proposal);
            result = { proposalId: assistant.proposal.id, state: 'HUMAN_REVIEW_REQUIRED' };
          }
          recent.set(projectId, new Date().toISOString());
        } else {
          const session = sessions.get(projectId);
          if (!access.allowed(projectId) || !session?.external) throw new Error('INVALID_PROJECT');
          if (configuring.has(projectId)) throw new Error('BUSY');
          recent.set(projectId, new Date().toISOString());
          result = await session.external.tool(envelope.tool, args.data, controller.signal);
        }
        if (!controller.signal.aborted) reply(response, 200, output.parse(result));
      } catch (error) {
        const code = bridgeErrors.includes(error?.message) ? error.message : 'EXTERNAL_UNAVAILABLE';
        if (!controller.signal.aborted) reply(response, code === 'BUSY' ? 409 : 400, { error: code });
      }
      return;
    }
    if (path === '/api/bootstrap' || path?.startsWith('/api/')) {
      const sameSite = request.headers['sec-fetch-site'] === 'same-origin';
      if (sameSite && path === '/api/bootstrap' && request.method === 'GET') {
        reply(response, 200, capabilities());
        return;
      }
      const supplied = request.headers['x-userx-token'];
      if (!sameSite || request.headers.origin !== origin || typeof supplied !== 'string' || Buffer.byteLength(supplied) !== token.length ||
          !timingSafeEqual(Buffer.from(supplied), Buffer.from(token))) {
        reply(response, 403, { error: 'LOCAL_ACCESS_REQUIRED' });
        return;
      }
      if (request.method !== 'POST' || request.headers['content-type'] !== 'application/json' || !/^\/api\/[a-z]+$/u.test(path)) {
        reply(response, 400, { error: 'INVALID_COMMAND' });
        return;
      }
      try {
        reply(response, 200, await command(path.slice(5), await json(request), request.headers['x-userx-project']));
      } catch (error) {
        const code = errors.has(error?.message) ? error.message : 'LOCAL_OPERATION_FAILED';
        reply(response, code === 'BUSY' ? 409 : code === 'BODY_TOO_LARGE' ? 413 : 400, { error: code });
      }
      return;
    }
    if (request.method === 'GET' && (path === '/' || asset.test(path))) {
      try {
        const index = path === '/';
        const file = await readFile(new URL(index ? 'index.html' : path.slice(1), dist));
        reply(response, 200, file, index ? 'text/html; charset=utf-8' : assets.get(path.split('.').at(-1)));
      } catch { reply(response, 404, { error: 'NOT_FOUND' }); }
      return;
    }
    reply(response, 404, { error: 'NOT_FOUND' });
  });
  const cancel = () => { for (const task of genericTasks.values()) task.abort(); for (const session of sessions.values()) session.cancel(); };
  server.userxSettled = () => Promise.allSettled([...sessions.values()].map((session) => session.settle?.()));
  server.on('close', cancel);
  server.on('userx-shutdown', cancel);
  return server;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const port = Number(process.env.USERX_PORT ?? 4179);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('INVALID_PORT');
  const dist = new URL('../../apps/local-dashboard/dist/', import.meta.url);
  await readFile(new URL('index.html', dist));
  const registry = process.env.USERX_PROJECT_REGISTRY
    ? pathToFileURL(resolve(process.env.USERX_PROJECT_REGISTRY)) : new URL('../../examples/local-projects/registry.mjs', import.meta.url);
  const profiles = buildRegistry((await import(registry.href)).default);
  const workspace = await openWorkspace(resolve(process.env.USERX_WORKSPACE ?? '.artifacts/userx-workspace/workspace.json'));
  let server;
  try {
    const external = process.env.USERX_EXTERNAL_TOKEN || process.env.USERX_EXTERNAL_PROJECTS ? {
      token: process.env.USERX_EXTERNAL_TOKEN, projects: process.env.USERX_EXTERNAL_PROJECTS?.split(','),
    } : undefined;
    server = localServer({ profiles, workspace, external,
      model: { key: process.env.ANTHROPIC_API_KEY, model: process.env.USERX_ANTHROPIC_MODEL }, dist });
    await new Promise((ready, reject) => {
      server.once('error', reject);
      server.listen(port, '127.0.0.1', ready);
    });
  } catch (error) {
    await workspace.close();
    throw error;
  }
  server.once('close', () => {
    server.userxSettled().then(() => workspace.close()).catch(() => {
      process.stderr.write('Could not release the UserX workspace lock.\n');
      process.exitCode = 1;
    });
  });
  for (const name of ['SIGINT', 'SIGTERM']) process.once(name, () => {
    server.emit('userx-shutdown');
    server.close();
    server.closeAllConnections();
  });
  process.stdout.write(`UserX is ready at http://127.0.0.1:${port}\n`);
}

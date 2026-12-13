import { navigate, withPage } from './browser.mjs';
import { roles } from './plan.mjs';
import { discoveryTransport } from './discovery-transport.mjs';

export const discoveryLimits = Object.freeze({ pages: 8, requests: 80, depth: 3, seconds: 20 });
export const simplePath = /^\/(?:[a-zA-Z0-9_-][a-zA-Z0-9._~-]*(?:\/[a-zA-Z0-9_-][a-zA-Z0-9._~-]*)*)?$/u;

export function discoverySeed(config, origin) {
  if (!config.auth) return undefined;
  let credentials;
  try { credentials = JSON.parse(process.env[config.auth.environment]); } catch { throw new Error('LOCAL_FIXTURE_REQUIRED'); }
  const value = credentials?.value;
  if (credentials?.origin !== origin.origin || credentials.name !== config.auth.cookie || typeof value !== 'string' ||
      !/^[\x21\x23-\x2b\x2d-\x3a\x3c-\x5b\x5d-\x7e]{1,2048}$/u.test(value)) throw new Error('LOCAL_FIXTURE_REQUIRED');
  return config.auth.cookie + '=' + value;
}

export async function mapPage(page, allowedPages) {
  const candidate = await page.evaluate((allowed) => {
    const clean = (value, limit = 90) => (value ?? '').replace(/[\x00-\x1f\x7f]/gu, ' ').replace(/\s+/gu, ' ').trim().slice(0, limit);
    const visible = (node) => {
      if (!node || !node.getClientRects().length || getComputedStyle(node).visibility !== 'visible') return false;
      const closed = node.closest('details:not([open])');
      return !closed || closed.querySelector(':scope > summary')?.contains(node) === true;
    };
    const target = (value) => {
      try {
        const url = new URL(value, location.href);
        return url.origin === location.origin && !url.search && !url.hash && !url.username && !url.password ? url.pathname : null;
      } catch { return null; }
    };
    const idSelector = (node) => /^[a-zA-Z][a-zA-Z0-9_-]{0,79}$/u.test(node.id) &&
      document.querySelectorAll('#' + node.id).length === 1 ? '#' + node.id : null;
    const named = (node) => clean(node.getAttribute('aria-labelledby')?.split(/\s+/u)
      .map((id) => document.getElementById(id)?.textContent ?? '').join(' ') ||
      node.getAttribute('aria-label') || [...(node.labels ?? [])].map((label) => label.textContent).join(' ') ||
      (node instanceof HTMLInputElement && ['submit', 'button', 'reset'].includes(node.type) ? node.value : '') ||
      (node.matches('select,textarea') ? '' : node.textContent));
    const nodes = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6,a[href],input,textarea,select,button,[role]')]
      .filter(visible).slice(0, 40);
    const forms = [...document.forms].filter(visible).slice(0, 12);
    const controls = nodes.flatMap((node) => {
      const tag = node.tagName;
      const type = node instanceof HTMLInputElement || node instanceof HTMLButtonElement ? node.type : tag.toLowerCase();
      const field = node.matches('input,select,textarea') && !['submit', 'button', 'reset', 'image'].includes(type);
      const role = node.getAttribute('role') ?? ({
        A: 'link', BUTTON: 'button', SELECT: node.multiple ? 'listbox' : 'combobox', TEXTAREA: 'textbox',
        INPUT: ({ checkbox: 'checkbox', radio: 'radio', range: 'slider', number: 'spinbutton', submit: 'button',
          button: 'button', reset: 'button', image: 'button', file: 'button', password: null })[type] ?? (type === 'password' ? null : 'textbox'),
      })[tag] ?? (/^H[1-6]$/u.test(tag) ? 'heading' : null);
      if (!role && !field) return [];
      const selectorId = idSelector(node);
      return [{ role, name: named(node), type, field, selector: selectorId, required: node.required === true,
        disabled: node.matches(':disabled,[aria-disabled="true"],[aria-disabled="true"] *') || node.readOnly === true,
        form: forms.includes(node.form) ? forms.indexOf(node.form) : null,
        submit: ['submit', 'image'].includes(type) && Boolean(node.form),
        target: node instanceof HTMLAnchorElement ? target(node.href) : null,
        options: tag === 'SELECT' ? [...node.options].slice(0, 12).map((option) => ({ label: clean(option.label), disabled: option.matches(':disabled') })) : [],
      }];
    });
    const proposed = [...document.querySelectorAll('a[href]')].filter(visible).flatMap((node) => {
      const path = target(node.href);
      return path ? [{ path, label: named(node) }] : [];
    }).slice(0, 48);
    const navigation = proposed.filter(({ path }) => allowed.includes(path));
    const suggestedPaths = [...new Set(proposed.map(({ path }) => path))];
    const links = [...new Set(navigation.map(({ path }) => path))];
    const validation = [...document.querySelectorAll('[role="alert"],[aria-invalid="true"],[aria-live]')]
      .filter(visible).slice(0, 12).map((node) => clean(node.matches('input,textarea,select') ? node.validationMessage || named(node) : node.textContent, 140)).filter(Boolean);
    const landmarks = [...document.querySelectorAll('main,nav,header,footer,aside,[role="region"]')]
      .filter(visible).slice(0, 12).map((node) => ({ element: node.tagName.toLowerCase(), name: clean(node.getAttribute('aria-label')) }));
    const declaredResources = [...document.querySelectorAll('script[src],link[rel="stylesheet"][href],img[src]')].slice(0, 30)
      .flatMap((node) => {
        const path = target(node.src || node.href);
        return path ? [{ path, type: node.tagName === 'SCRIPT' ? 'script' : node.tagName === 'LINK' ? 'stylesheet' : 'image' }] : [];
      });
    const signals = [...document.querySelectorAll('output,[role="status"],[role="alert"],[aria-live],p[id],span[id],h1[id],h2[id]')]
      .slice(0, 80).filter((node) => visible(node) && !node.matches('input,textarea,select') &&
        (node.matches('output,[role="status"],[role="alert"],[aria-live]') ||
          /status|result|message|loading|success|notice|feedback/iu.test(node.id)))
      .flatMap((node) => {
        const selector = idSelector(node);
        const text = node.textContent.trim();
        return selector && text.length <= 90 ? [{ selector, text }] : [];
      }).slice(0, 8);
    return { declaredResources, authenticationForm: Boolean(document.querySelector('input[type=password]')), title: clean(document.title), landmarks, controls, links, navigation, suggestedPaths, validation,
      forms: forms.map((form) => ({ method: form.method.toUpperCase(), path: target(form.action), controls: form.elements.length })), signals };
  }, allowedPages);
  const controls = await Promise.all(candidate.controls.map(async (control) => {
    const locatorMatches = control.name && [...roles, 'tab', 'menuitem', 'dialog'].includes(control.role)
      ? await page.getByRole(control.role, { name: control.name, exact: true }).count() : 0;
    return { ...control, locatorMatches, locator: locatorMatches === 1 ? { role: control.role, name: control.name } : null };
  }));
  return { ...candidate, controls };
}

export async function discoverApplication(scope, config, signal, agent) {
  const origin = new URL(scope.url);
  const duration = config.seconds * 1_000;
  const timeout = AbortSignal.timeout(duration);
  const bounded = AbortSignal.any([timeout, signal]);
  const started = performance.now();
  const transport = discoveryTransport(origin, discoverySeed(config, origin), bounded);
  const reads = new Set(config.reads);
  let expectedPath;
  let pendingDocument = false;
  let requests = 0;
  const blocked = { method: 0, origin: 0, path: 0, budget: 0 };
  const observedReads = new Set();
  const resources = new Map();
  let authBoundary = false;
  const policy = {
    scripts: config.scripts, redirects: 0,
    read: async (request) => {
      const result = await transport.read(request.url, request.method, policy.remaining(), request.acceptJson);
      if ([401, 403].includes(result.status)) authBoundary = true;
      return result;
    },
    observed(request) {
      if (request.resourceType === 'fetch' || request.resourceType === 'xhr') observedReads.add(new URL(request.url).pathname);
    },
    remaining: () => Math.max(1, Math.min(7_000, duration - (performance.now() - started))),
    allow(request) {
      if (bounded.aborted || transport.exhausted || requests >= config.requests) { blocked.budget++; return false; }
      requests++;
      const url = new URL(request.url);
      if (url.origin !== origin.origin || url.username || url.password) { blocked.origin++; return false; }
      if (!['GET', 'HEAD'].includes(request.method)) { blocked.method++; return false; }
      if (['script', 'stylesheet', 'fetch', 'xhr', 'image', 'font'].includes(request.resourceType) &&
          !url.search && simplePath.test(url.pathname) && resources.size < 30) {
        resources.set(request.resourceType + ':' + url.pathname, { type: request.resourceType, path: url.pathname });
      }
      if (request.resourceType === 'document' && request.mainFrame && pendingDocument && !url.search && !url.hash &&
          url.pathname === expectedPath) {
        pendingDocument = false;
        return true;
      }
      if (request.resourceType !== 'document' && request.resourceType !== 'eventsource' && !url.hash &&
          (reads.has(url.pathname + url.search) || (url.search.length <= 240 && reads.has(url.pathname + '?*')))) return true;
      blocked.path++;
      return false;
    },
  };
  const pages = [];
  const unavailable = [];
  const queue = [{ path: origin.pathname, depth: 0 }];
  const queued = new Set([origin.pathname]);
  let depthLimited = false;
  try {
    await withPage(scope, {}, true, bounded, async (page) => {
      for (let index = 0; index < queue.length; index++) {
        if (bounded.aborted || transport.exhausted || requests >= config.requests || pages.length + unavailable.length >= config.pages) break;
        const { path, depth } = queue[index];
        expectedPath = path;
        pendingDocument = true;
        agent?.opened(path);
        try {
          await navigate(page, scope, path);
          if (config.scripts) await page.waitForLoadState('networkidle', { timeout: Math.min(900, policy.remaining()) }).catch(() => {});
          if (bounded.aborted) break;
          const mapped = await mapPage(page, scope.pages);
          if (new URL(page.url()).href !== new URL(path, origin).href) throw new Error('NAVIGATION_BLOCKED');
          for (const resource of mapped.declaredResources) {
            if (simplePath.test(resource.path) && resources.size < 30) resources.set(resource.type + ':' + resource.path, resource);
          }
          pages.push({ path, depth, ...mapped });
          const choices = agent ? agent.observe(mapped) : mapped.links;
          if (agent?.stopped) break;
          if (depth >= config.depth) {
            depthLimited ||= choices.some((next) => !queued.has(next));
            continue;
          }
          const permitted = [];
          for (const next of choices) {
            if (!scope.pages.includes(next) || queued.has(next)) continue;
            queued.add(next);
            permitted.push({ path: next, depth: depth + 1 });
          }
          if (agent) queue.splice(index + 1, 0, ...permitted);
          else queue.push(...permitted);
        } catch {
          if (!bounded.aborted) { unavailable.push(path); agent?.failure(); }
        } finally { pendingDocument = false; }
      }
    }, policy);
  } catch (error) {
    if (!bounded.aborted && performance.now() - started < duration) throw error;
  }
  if (signal.aborted) throw new Error('CANCELLED');
  const timedOut = timeout.aborted || performance.now() - started >= duration;
  const limited = !agent?.stopped && (timedOut || transport.exhausted || requests >= config.requests ||
    pages.length + unavailable.length < queue.length || Boolean(agent && depthLimited));
  return { pages, unavailable, requests, blocked, resources: [...resources.values()], authBoundary: authBoundary || pages.some(({ authenticationForm }) => authenticationForm), responses: transport.status(), observedReads: [...observedReads], redirects: policy.redirects, timedOut,
    limited, ...(agent && { exploration: agent.finish(limited) }) };
}

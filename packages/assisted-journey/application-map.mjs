import { navigate, withPage } from './browser.mjs';
import { roles } from './plan.mjs';
import { discoveryTransport } from './discovery-transport.mjs';

export const discoveryLimits = Object.freeze({ pages: 8, requests: 80, depth: 3, seconds: 20 });
export const simplePath = /^\/(?:[a-zA-Z0-9_-][a-zA-Z0-9._~-]*(?:\/[a-zA-Z0-9_-][a-zA-Z0-9._~-]*)*)?$/u;

function discoverySeed(config, origin) {
  if (!config.auth) return undefined;
  let credentials;
  try { credentials = JSON.parse(process.env[config.auth.environment]); } catch { throw new Error('LOCAL_FIXTURE_REQUIRED'); }
  const value = credentials?.value;
  if (credentials?.origin !== origin.origin || credentials.name !== config.auth.cookie || typeof value !== 'string' ||
      !/^[\x21\x23-\x2b\x2d-\x3a\x3c-\x5b\x5d-\x7e]{1,2048}$/u.test(value)) throw new Error('LOCAL_FIXTURE_REQUIRED');
  return config.auth.cookie + '=' + value;
}

async function mapPage(page, allowedPages) {
  const candidate = await page.evaluate((allowed) => {
    const clean = (value, limit = 90) => (value ?? '').replace(/[\x00-\x1f\x7f]/gu, ' ').replace(/\s+/gu, ' ').trim().slice(0, limit);
    const visible = (node) => node && node.getClientRects().length > 0 && getComputedStyle(node).visibility === 'visible';
    const target = (value) => {
      try {
        const url = new URL(value, location.href);
        return url.origin === location.origin && !url.search && !url.hash && !url.username && !url.password ? url.pathname : null;
      } catch { return null; }
    };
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
      const selectorId = /^[a-zA-Z][a-zA-Z0-9_-]{0,79}$/u.test(node.id) && document.querySelectorAll('#' + node.id).length === 1 ? '#' + node.id : null;
      return [{ role, name: named(node), type, field, selector: selectorId, required: node.required === true,
        disabled: node.matches(':disabled,[aria-disabled="true"],[aria-disabled="true"] *') || node.readOnly === true,
        form: forms.includes(node.form) ? forms.indexOf(node.form) : null,
        submit: ['submit', 'image'].includes(type) && Boolean(node.form),
        options: tag === 'SELECT' ? [...node.options].slice(0, 12).map((option) => ({ label: clean(option.label), disabled: option.matches(':disabled') })) : [],
      }];
    });
    const links = [...new Set([...document.querySelectorAll('a[href]')].filter(visible)
      .map((node) => target(node.href)).filter((path) => allowed.includes(path)))];
    const validation = [...document.querySelectorAll('[role="alert"],[aria-invalid="true"],[aria-live]')]
      .filter(visible).slice(0, 12).map((node) => clean(node.matches('input,textarea,select') ? node.validationMessage || named(node) : node.textContent, 140)).filter(Boolean);
    const landmarks = [...document.querySelectorAll('main,nav,header,footer,aside,[role="region"]')]
      .filter(visible).slice(0, 12).map((node) => ({ element: node.tagName.toLowerCase(), name: clean(node.getAttribute('aria-label')) }));
    return { title: clean(document.title), landmarks, controls, links, validation,
      forms: forms.map((form) => ({ method: form.method.toUpperCase(), path: target(form.action), controls: form.elements.length })) };
  }, allowedPages);
  for (const control of candidate.controls) {
    control.locator = control.name && roles.includes(control.role) &&
      await page.getByRole(control.role, { name: control.name, exact: true }).count() === 1
      ? { role: control.role, name: control.name } : null;
  }
  return candidate;
}

export async function discoverApplication(scope, config, signal) {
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
  const policy = {
    scripts: config.scripts, redirects: 0,
    read: (request) => transport.read(request.url, request.method, policy.remaining()),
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
  try {
    await withPage(scope, {}, true, bounded, async (page) => {
      for (const { path, depth } of queue) {
        if (bounded.aborted || transport.exhausted || requests >= config.requests || pages.length + unavailable.length >= config.pages) break;
        expectedPath = path;
        pendingDocument = true;
        try {
          await navigate(page, scope, path);
          if (config.scripts) await page.waitForLoadState('networkidle', { timeout: Math.min(900, policy.remaining()) }).catch(() => {});
          if (bounded.aborted) break;
          const mapped = await mapPage(page, scope.pages);
          if (new URL(page.url()).href !== new URL(path, origin).href) throw new Error('NAVIGATION_BLOCKED');
          pages.push({ path, depth, ...mapped });
          if (depth >= config.depth) continue;
          for (const next of mapped.links) {
            if (!queued.has(next)) { queued.add(next); queue.push({ path: next, depth: depth + 1 }); }
          }
        } catch {
          if (!bounded.aborted) unavailable.push(path);
        } finally { pendingDocument = false; }
      }
    }, policy);
  } catch (error) {
    if (!bounded.aborted && performance.now() - started < duration) throw error;
  }
  if (signal.aborted) throw new Error('CANCELLED');
  const timedOut = timeout.aborted || performance.now() - started >= duration;
  return { pages, unavailable, requests, blocked, responses: transport.status(), observedReads: [...observedReads], redirects: policy.redirects, timedOut,
    limited: transport.exhausted || requests >= config.requests || pages.length + unavailable.length < queue.length };
}

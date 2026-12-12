import { adaptiveReadBoundary } from './adaptive-transport.mjs';
import { readClick, syntheticTextField } from './adaptive-policy.mjs';
import { chromium, errors } from '@playwright/test';
import { setTimeout as delay } from 'node:timers/promises';
import { bindFixturePath, reviewedDiscovery } from './plan.mjs';

export const staticReads = Object.freeze({
  resourceTypes: Object.freeze(['script', 'stylesheet', 'image', 'font']),
  prefixes: Object.freeze(['/src/', '/assets/', '/node_modules/.vite/', '/@id/']),
  paths: Object.freeze(['/@vite/client', '/@vite/env', '/node_modules/vite/dist/client/env.mjs', '/@react-refresh', '/favicon.svg', '/vite.svg']),
});
export const workflowLimits = Object.freeze({ journeyMs: 45_000, observerMs: 8_000, submitMs: 8_000, visibleMs: 25_000 });

function allowedPage(scope, url) {
  return url.origin === new URL(scope.url).origin && scope.pages.includes(url.pathname) && !url.search && !url.hash;
}

export function allowsRequest(scope, request, { discovery = true, permitWrite = false } = {}) {
  const url = new URL(request.url);
  const read = request.method === 'GET' || request.method === 'HEAD';
  if (url.username || url.password || !['http:', 'https:'].includes(url.protocol)) return false;
  if (request.resourceType === 'document') return read && request.mainFrame && allowedPage(scope, url);
  if (read && staticReads.resourceTypes.includes(request.resourceType) && url.origin === new URL(scope.url).origin &&
      (staticReads.paths.includes(url.pathname) || staticReads.prefixes.some((prefix) => url.pathname.startsWith(prefix)))) return true;
  const matchesRoute = ({ origin, path, query = '' }) => origin === url.origin &&
    (query === '*' ? url.search.length <= 512 : url.search === query) && !url.hash &&
    (path.endsWith('/*') ? url.pathname.startsWith(path.slice(0, -1)) && /^[a-zA-Z0-9_-]+$/u.test(url.pathname.slice(path.length - 1))
      : url.pathname === path);
  if (request.method === 'OPTIONS') {
    return scope.requests.some((rule) => matchesRoute(rule) &&
      (rule.method === 'GET' || (!discovery && permitWrite && rule.method === 'OPTIONS')));
  }
  if (!read && (discovery || request.method !== 'POST' || !permitWrite)) return false;
  return scope.requests.some((rule) => matchesRoute(rule) && rule.method === (request.method === 'HEAD' ? 'GET' : request.method));
}

export async function withPage(scope, seed, discovery, signal, body, exploration) {
  if (signal?.aborted) throw new Error('BROWSER_CANCELLED');
  const browser = await chromium.launch({ timeout: exploration ? exploration.remaining() : 8_000, ...(exploration && {
    args: ['--force-webrtc-ip-handling-policy=disable_non_proxied_udp'],
  }) });
  const cancel = () => { void browser.close().catch(() => {}); };
  signal?.addEventListener('abort', cancel, { once: true });
  try {
    if (signal?.aborted) throw new Error('BROWSER_CANCELLED');
    const context = await browser.newContext({ serviceWorkers: 'block', acceptDownloads: false, storageState: seed.storageState,
      ...(exploration && { offline: true, javaScriptEnabled: exploration.scripts }) });
    if (exploration?.scripts) await context.addInitScript(() => {
      for (const name of ['RTCPeerConnection', 'webkitRTCPeerConnection', 'WebTransport']) {
        Object.defineProperty(window, name, { value: undefined, writable: false, configurable: false });
      }
    });
    const page = await context.newPage();
    if (exploration) context.on('page', (opened) => { void opened.close().catch(() => {}); });
    page.setDefaultTimeout(7_000);
    const write = { armed: false, started: false, finished: false, accepted: false, competing: false };
    await context.routeWebSocket('**/*', (socket) => socket.close());
    await context.route('**/*', async (route) => {
      const req = route.request();
      let isWrite = false;
      try {
        const resourceType = req.resourceType();
        // Preserve explicit JSON negotiation without forwarding browser-controlled header values.
        const request = { url: req.url(), method: req.method(), resourceType,
          mainFrame: req.isNavigationRequest() && req.frame() === page.mainFrame(),
          acceptJson: Boolean(exploration) && ['fetch', 'xhr'].includes(resourceType) &&
            req.headers().accept?.trim().toLowerCase() === 'application/json' };
        const approvedWrite = exploration?.approvedReplay && write.armed &&
          request.method === 'POST' && allowsRequest(scope, request, { discovery: false, permitWrite: true });
        if (exploration && !approvedWrite && (!exploration.approvedReplay || scope.adaptive?.exact || (!write.armed && !write.started))) {
          if (!exploration.allow(request)) return await route.abort('blockedbyclient');
          const { status, headers, body } = await exploration.read(request);
          if (status >= 300 && status < 400) {
            exploration.redirects++;
            return await route.abort('blockedbyclient');
          }
          // Suppress application-controlled reporting and out-of-band navigation.
          for (const name of ['refresh', 'link', 'reporting-endpoints', 'report-to', 'nel', 'content-security-policy-report-only',
            'set-cookie', 'transfer-encoding', 'connection', 'keep-alive', 'upgrade']) delete headers[name];
          const discoveryCsp = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-src 'none'; worker-src 'none'; form-action 'none'; base-uri 'none'";
          headers['content-security-policy'] = [headers['content-security-policy'], discoveryCsp].filter(Boolean).join(', ');
          if (status >= 200 && status < 300 && /\bapplication\/(?:[^;]+\+)?json\b/iu.test(headers['content-type'] ?? '')) exploration.observed(request);
          await route.fulfill({ status, headers, body });
          return;
        }
        const isCandidate = request.method === 'POST' && allowsRequest(scope, request, { discovery, permitWrite: true });
        const fromPage = !isCandidate || req.frame() === page.mainFrame();
        if (write.armed && isCandidate && write.started) write.competing = true;
        if (!fromPage || !allowsRequest(scope, request, { discovery, permitWrite: write.armed && !write.started })) {
          await route.abort('blockedbyclient');
          return;
        }
        if (isCandidate) {
          write.started = true;
          isWrite = true;
        }
        // Playwright normally follows redirects without applying this route to each hop.
        const response = await route.fetch({ maxRedirects: 0, maxRetries: 0, timeout: 7_000 });
        if (response.status() >= 300 && response.status() < 400) await route.abort('blockedbyclient');
        else {
          await route.fulfill({ response });
          if (isWrite) write.accepted = response.ok();
        }
      } catch {
        await route.abort('failed').catch(() => {});
      } finally {
        if (isWrite) write.finished = true;
      }
    });
    return await body(page, write);
  } finally {
    signal?.removeEventListener('abort', cancel);
    await browser.close().catch(() => {});
  }
}

export async function navigate(page, scope, path) {
  const response = await page.goto(new URL(path, scope.url).href, { timeout: 8_000, waitUntil: 'domcontentloaded' });
  if (!response?.ok() || !allowedPage(scope, new URL(page.url()))) throw new Error('NAVIGATION_BLOCKED');
}

function boundScope(scope, seed) {
  const bind = (path) => bindFixturePath(path, scope, seed.routeParams);
  const pages = scope.pages.map((path) => [bind(path), path]);
  return { bind, pages, active: { ...scope, pages: pages.map(([path]) => path),
    requests: scope.requests.map((route) => ({ ...route, path: bind(route.path) })) } };
}

async function inventory(page, scope, paths) {
  const collected = await page.evaluate(({ labels, paths, fileInputs, inputs, selects, controls: registeredControls }) => {
      const visible = (node) => node.getClientRects().length > 0 && getComputedStyle(node).visibility === 'visible';
      const nameOf = (node) => {
        const references = node.getAttribute('aria-labelledby')?.split(/\s+/u);
        const named = references?.map((id) => document.getElementById(id)?.textContent ?? '').join(' ');
        const labeled = node.labels ? [...node.labels].map((label) => label.textContent).join(' ') : '';
        return (named || node.getAttribute('aria-label') || labeled || node.textContent || '').trim().replace(/\s+/gu, ' ');
      };
      const controls = [];
      for (const [kind, fields] of [['input', inputs], ['select', selects]]) {
        for (const field of fields) {
          const node = document.querySelector(field.selector);
          if (node && visible(node)) controls.push({ kind, id: field.id });
        }
      }
      for (const entry of registeredControls) {
        const node = document.querySelector(entry.selector);
        if (node && visible(node)) controls.push({ kind: 'control', role: 'button', name: entry.name });
      }
      for (const node of document.querySelectorAll('button,a[href],h1,h2,h3,[role],input,select')) {
        if (node instanceof HTMLInputElement && node.type === 'file') {
          const binding = fileInputs.find(({ id }) => id === node.id);
          if (binding && [...(node.labels ?? [])].some((label) => visible(label) && labels.includes(nameOf(label.querySelector('h3') ?? label)))) {
            controls.push({ kind: 'file', id: binding.id });
          }
          continue;
        }
        if (!visible(node)) continue;
        const name = nameOf(node);
        if (!labels.includes(name)) continue;
        const role = node.getAttribute('role') ?? ({ BUTTON: 'button', A: 'link', H1: 'heading', H2: 'heading', H3: 'heading', SELECT: 'combobox' })[node.tagName]
          ?? (node instanceof HTMLInputElement && node.type === 'checkbox' ? 'checkbox' : 'textbox');
        if (['button', 'link', 'heading', 'textbox', 'checkbox', 'combobox'].includes(role)) controls.push({ kind: 'control', role, name });
      }
      const links = [...document.querySelectorAll('a[href]')].filter(visible).flatMap((link) => {
        const url = new URL(link.href, location.href);
        const match = paths.find(([actual]) => actual === url.pathname);
        return url.origin === location.origin && !url.search && !url.hash && match ? [match[1]] : [];
      });
      const forms = [...document.forms].filter(visible).map((form) => ({ method: form.method.toUpperCase() === 'POST' ? 'POST' : 'GET', controls: form.elements.length }));
      return { controls: controls.slice(0, 40), links: [...new Set(links)].slice(0, 12), forms: forms.slice(0, 12) };
    }, { labels: scope.labels, paths, fileInputs: scope.fileInputs, inputs: scope.inputs ?? [], selects: scope.selects ?? [],
      controls: scope.controls ?? [] });
  return reviewedDiscovery(scope, collected);
}

export async function discover(scope, seed = {}, signal, { multiple = false } = {}) {
  const bound = boundScope(scope, seed);
  const bounded = scope.adaptive?.exact ? signal ?? AbortSignal.timeout(30_000) : signal;
  const boundary = scope.adaptive?.exact
    ? adaptiveReadBoundary(bound.active, seed, bounded, performance.now() + 30_000)
    : undefined;
  return withPage(bound.active, seed, true, bounded, async (page) => {
    const first = new URL(scope.url).pathname;
    const paths = multiple ? [first, ...scope.pages.filter((path) => path !== first)].slice(0, 4) : [first];
    const pages = [];
    for (const path of paths) {
      await navigate(page, bound.active, bound.bind(path));
      if (boundary) await page.waitForLoadState('networkidle', { timeout: Math.min(1_500, boundary.remaining()) }).catch(() => {});
      const heading = seed.readyHeadings?.[path] ?? (path === first && seed.readyHeading);
      if (scope.labels.includes(heading)) await page.getByRole('heading', { name: heading, exact: true }).waitFor({ state: 'visible' });
      const readyInput = scope.inputs?.find(({ id }) => id === seed.readyFields?.[path]);
      if (readyInput) await page.locator(readyInput.selector).waitFor({ state: 'visible' });
      pages.push({ path, ...await inventory(page, scope, bound.pages) });
    }
    if (!multiple) return reviewedDiscovery(scope, pages[0]);
    return { ...reviewedDiscovery(scope, {
      controls: pages.flatMap(({ controls }) => controls), links: pages.flatMap(({ links }) => links), forms: pages.flatMap(({ forms }) => forms),
    }), pages };
  }, boundary);
}

const handledFailures = new Set(['NAVIGATION_BLOCKED', 'INVALID_SYNTHETIC_ASSET',
  'COMPETING_SUBMIT', 'SUBMIT_NOT_OBSERVED', 'SUBMIT_REJECTED', 'ACTION_NOT_PERMITTED', 'READ_BOUNDARY_BLOCKED']);

function executionReason(action, error) {
  if (handledFailures.has(error?.message)) return error.message;
  if (action === 'fixture-setup') return 'FIXTURE_SETUP_FAILED';
  if (action === 'browser-setup') return 'BROWSER_SETUP_FAILED';
  if (action === 'post-submit-fixture') return 'POST_SUBMIT_FIXTURE_FAILED';
  if (error instanceof errors.TimeoutError) return 'ACTION_TIMEOUT';
  return 'OPERATION_FAILED';
}

export function workflowFromApproval(scope, plan, fixture, { submitMs = workflowLimits.submitMs, onExecution, observerPreflight } = {}) {
  return {
    expected: plan.expected,
    timeouts: { journeyMs: workflowLimits.journeyMs, observerMs: workflowLimits.observerMs },
    async journey(signal) {
      let operation;
      const begin = (action, step = null) => {
        operation = { step, action };
        onExecution?.(operation);
      };
      begin('fixture-setup');
      try {
        const seed = await fixture.setup('execution', signal, observerPreflight);
        begin('browser-setup');
        const bound = boundScope(scope, seed);
        const replay = scope.adaptive?.exact || plan.steps.some(({ action }) => action === 'read-click')
          ? adaptiveReadBoundary(scope, seed, signal, performance.now() + workflowLimits.journeyMs) : undefined;
        if (replay) replay.approvedReplay = true;
        return await withPage(bound.active, seed, false, signal, async (page, write) => {
          for (const [index, step] of plan.steps.entries()) {
            begin(step.action, index + 1);
            if (signal.aborted) throw new Error('BROWSER_CANCELLED');
            if (replay && !write.started && (replay.invalid || replay.exhausted)) throw new Error('READ_BOUNDARY_BLOCKED');
            if (step.action === 'navigate') await navigate(page, bound.active, bound.bind(step.path));
            else if (step.action === 'read-click') await readClick(page, scope, step.locator);
            else if (step.action === 'attach') {
              const asset = seed.assets?.[step.fixture];
              if (!asset || !Buffer.isBuffer(asset.buffer)) throw new Error('INVALID_SYNTHETIC_ASSET');
              await page.locator(`#${step.inputId}`).setInputFiles(asset);
            } else if (step.action === 'fill' || step.action === 'select') {
              const fields = step.action === 'fill' ? scope.inputs : scope.selects;
              const field = fields.find(({ id }) => id === step.inputId);
              const value = field.entries.find(({ id }) => id === step.fixture).value;
              const target = page.locator(field.selector);
              if (scope.adaptive?.exact && !await syntheticTextField(target)) throw new Error('ACTION_NOT_PERMITTED');
              if (step.action === 'fill') await target.fill(value);
              else await target.selectOption({ value });
            } else {
              const control = step.action === 'click' && scope.controls?.find(({ name }) => name === step.locator.name);
              const target = control ? page.locator(control.selector) : page.getByRole(step.locator.role, { name: step.locator.name, exact: true });
              if (step.action === 'click') {
                await target.click({ trial: true });
                if (replay && (replay.invalid || replay.exhausted)) throw new Error('READ_BOUNDARY_BLOCKED');
                write.armed = true;
                await target.click();
                const deadline = performance.now() + submitMs;
                while (!write.finished && !write.competing && performance.now() < deadline) {
                  await delay(20, undefined, { signal });
                }
                if (write.competing) throw new Error('COMPETING_SUBMIT');
                if (!write.finished) throw new Error('SUBMIT_NOT_OBSERVED');
                if (!write.accepted) throw new Error('SUBMIT_REJECTED');
              } else await target.waitFor({ state: 'visible', timeout: workflowLimits.visibleMs });
            }
          }
          if (replay && (replay.invalid || replay.exhausted)) throw new Error('READ_BOUNDARY_BLOCKED');
          if (write.accepted && fixture.afterJourney) {
            begin('post-submit-fixture');
            await fixture.afterJourney(seed, signal);
          }
          begin('journey');
          const ui = new Map();
          for (const source of plan.expected.filter(({ role }) => role === 'ui')) {
            const observer = fixture.ui?.[source.id];
            try { if (typeof observer === 'function') ui.set(source.id, await observer(page, seed, signal)); } catch { /* remains unavailable */ }
          }
          if (write.competing) throw new Error('COMPETING_SUBMIT');
          if (scope.adaptive?.exact && (replay?.invalid || replay?.exhausted)) ui.clear();
          return { seed, ui };
        }, replay);
      } catch (error) {
        onExecution?.({ ...operation, reason: executionReason(operation.action, error) });
        throw error;
      }
    },
    observers: plan.expected.map(({ id, role }) => ({ id,
      observe: ({ seed, ui }, signal) => {
        if (role === 'ui') return ui.get(id) ?? { status: 'unavailable' };
        const observer = fixture.saved?.[id];
        return typeof observer === 'function' ? observer(seed, signal) : { status: 'unavailable' };
      } })),
  };
}

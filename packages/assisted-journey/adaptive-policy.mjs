import { z } from 'zod';

const path = z.string().max(100).regex(/^\/(?:[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)?(?:\/[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)?)*)?$/u);
const label = z.string().min(1).max(90);
const role = z.enum(['button', 'link', 'tab', 'menuitem', 'dialog', 'heading', 'textbox']);
const locator = { page: path, role, name: label };
const control = z.strictObject({ ...locator, target: path.optional(), unexpected: z.literal(true).optional(),
  interaction: z.enum(['read', 'mutation']).optional(),
  inputs: z.array(z.string().regex(/^[a-z][a-z0-9-]{0,63}$/u)).max(12).optional(), recovery: z.literal(true).optional() });
const config = z.strictObject({
  synthetic: z.literal(true), exact: z.literal(true).optional(), pages: z.array(path).min(1).max(12), controls: z.array(control).min(1).max(36),
  reads: z.array(z.strictObject({ path, type: z.enum(['script', 'stylesheet', 'fetch', 'xhr', 'image', 'font']),
    query: z.enum(['fixture-project']).optional() })).max(20),
  goal: z.strictObject(locator),
});

export const key = ({ page, role, name }) => JSON.stringify([page, role, name]);

export function adaptiveScope(raw, scope) {
  const parsed = config.safeParse(raw);
  if (!parsed.success) throw new Error('INVALID_SESSION');
  const { pages, controls, reads, goal } = parsed.data;
  const registered = new Set(controls.map(key));
  if (registered.size !== controls.length || !registered.has(key(goal)) || scope.routeParams?.length ||
      new Set(pages).size !== pages.length || pages.some((page) => !scope.pages.includes(page)) ||
      !pages.includes(new URL(scope.url).pathname) ||
      controls.some((item) => !pages.includes(item.page) || !scope.labels.includes(item.name) ||
        (item.interaction === 'read' && (!['link', 'tab', 'menuitem', 'button'].includes(item.role) ||
          (item.role === 'button' && scope.clicks.includes(item.name)))) ||
        (item.interaction === 'mutation' && (item.role !== 'button' || !scope.clicks.includes(item.name))) ||
        (item.role === 'link' && item.interaction === 'read' ? !pages.includes(item.target) : item.target !== undefined) ||
        (item.inputs && (item.interaction !== 'mutation' || new Set(item.inputs).size !== item.inputs.length ||
          item.inputs.some((id) => !scope.inputs?.some((input) => input.id === id)))) ||
        (item.recovery && item.interaction !== 'read') || (item.unexpected && item.role !== 'dialog')) ||
      reads.some(({ path }) => !scope.requests.some((route) => route.method === 'GET' && route.path === path &&
        route.origin === new URL(scope.url).origin))) throw new Error('INVALID_SESSION');
  return parsed.data;
}

export function readControl(scope, page, locator) {
  return scope.adaptive?.controls.find((entry) => key(entry) === key({ page, ...locator }) && entry.interaction === 'read');
}

export function pagePath(page, scope) {
  const url = new URL(page.url());
  if (url.origin !== new URL(scope.url).origin || !scope.adaptive.pages.includes(url.pathname) || url.search || url.hash) {
    throw new Error('NAVIGATION_BLOCKED');
  }
  return url.pathname;
}

export async function targetFor(page, control, scope) {
  const locator = page.getByRole(control.role, { name: control.name, exact: true });
  if (await locator.count() !== 1 || !await locator.isVisible() || !await locator.isEnabled()) return null;
  const handle = await locator.elementHandle({ timeout: 300 });
  try {
    const valid = await handle.evaluate((element, target) => {
      if (target) return element instanceof HTMLAnchorElement && !element.download &&
        (!element.target || element.target === '_self') && element.href === target;
      // Do not submit forms, even if a registered control switches to one at runtime.
      return !(element instanceof HTMLAnchorElement || element instanceof HTMLInputElement ||
        element.hasAttribute('formaction') || (element instanceof HTMLButtonElement && element.form && element.type !== 'button'));
    }, control.target ? new URL(control.target, scope.url).href : null);
    if (valid) return handle;
  } catch { /* a detached element is no longer eligible */ }
  await handle.dispose();
  return null;
}

export async function syntheticTextField(locator) {
  if (await locator.count() !== 1 || !await locator.isVisible() || !await locator.isEditable()) return false;
  return locator.evaluate((element) => element instanceof HTMLTextAreaElement ||
    element instanceof HTMLInputElement && ['text', 'email', 'search', 'tel', 'url', 'number'].includes(element.type));
}

export async function readClick(page, scope, locator) {
  const control = readControl(scope, pagePath(page, scope), locator);
  const target = control && await targetFor(page, control, scope);
  if (!target) throw new Error('ACTION_NOT_PERMITTED');
  try { await target.click({ timeout: 2500 }); }
  finally { await target.dispose(); }
  if (control.target) await page.waitForURL(new URL(control.target, scope.url).href, { timeout: 2500, waitUntil: 'domcontentloaded' });
  pagePath(page, scope);
}

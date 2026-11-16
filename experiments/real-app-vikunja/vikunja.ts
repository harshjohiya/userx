import { randomUUID } from 'node:crypto';
import { expect, type APIRequestContext, type Page } from '@playwright/test';
import type { Evidence, StoredTask } from '../outcome-helper/classify-outcome.ts';

// Safety guard: this pilot must never point at a remote or production instance.
const configured = process.env.VIKUNJA_PILOT_ORIGIN ?? 'http://127.0.0.1:3456';
const origin = new URL(configured);
if (origin.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(origin.hostname) ||
    origin.port !== '3456' || origin.username || origin.password ||
    origin.pathname !== '/' || origin.search || origin.hash) {
  throw new Error('Vikunja pilot is restricted to http://127.0.0.1:3456 or localhost:3456');
}
export const BASE = origin.origin;

export type Account = {
  username: string;
  password: string;
  email: string;
  token: string;
  userId: string;
  marker: string;
};
export type Journey = { projectId: string; projectName: string; title: string; marker: string };
export type Observation = { evidence: Evidence; project: Journey; apiReadStatus: number | null };

const auth = (account: Account) => ({ Authorization: `Bearer ${account.token}` });

export async function createSyntheticAccount(request: APIRequestContext): Promise<Account> {
  const marker = randomUUID();
  const username = `ux${marker.replaceAll('-', '').slice(0, 16)}`;
  const email = `${username}@example.test`;
  const password = `Ux9!${randomUUID()}Aa`;
  const registered = await request.post(`${BASE}/api/v1/register`, {
    data: { username, email, password },
  });
  expect([200, 201], 'Self-hosted account registration must succeed').toContain(registered.status());

  const login = await request.post(`${BASE}/api/v1/login`, {
    data: { username, password, long_token: false },
  });
  expect(login.status(), 'API login must succeed for separate read observer').toBe(200);
  const tokenPayload: unknown = await login.json();
  if (!tokenPayload || typeof tokenPayload !== 'object' || !('token' in tokenPayload) ||
      typeof tokenPayload.token !== 'string' || tokenPayload.token.length < 15) {
    throw new Error('API observer login returned no valid JWT');
  }
  const token = tokenPayload.token;
  const user = await request.get(`${BASE}/api/v1/user`, { headers: { Authorization: `Bearer ${token}` } });
  expect(user.status(), 'Authorized user observer must return HTTP 200').toBe(200);
  const profile: unknown = await user.json();
  if (!profile || typeof profile !== 'object' || !('id' in profile) ||
      !Number.isSafeInteger(profile.id) || Number(profile.id) <= 0) {
    throw new Error('No trustworthy user ID returned by the authenticated API');
  }
  return { username, password, email, token, marker, userId: String(profile.id) };
}

export async function createThroughBrowser(page: Page, account: Account): Promise<Journey> {
  const projectName = `UX Research ${account.marker}`;
  const title = `Check saved task ${account.marker}`;
  await page.goto(`${BASE}/login`);
  await page.locator('#username').fill(account.username);
  await page.locator('#password').fill(account.password);
  await page.locator('#loginform').getByRole('button', { name: /log ?in/i }).click();
  await expect(page.locator('#loginform')).toHaveCount(0, { timeout: 20_000 });

  await page.goto(`${BASE}/projects/new`);
  await expect(page.locator('input[name="projectTitle"]')).toBeVisible({ timeout: 15_000 });
  await page.locator('input[name="projectTitle"]').fill(projectName);
  await page.getByRole('dialog').getByRole('button', { name: /^create$/i }).click();
  await expect(page).toHaveURL(/\/projects\/\d+(?:\/\d+)?(?:[/?#]|$)/, { timeout: 20_000 });
  const match = new URL(page.url()).pathname.match(/^\/projects\/(\d+)/);
  if (!match) throw new Error('Project ID could not be obtained from the actual UI navigation');
  const projectId = match[1];

  const input = page.locator('.list-view__add-task textarea');
  await expect(input).toBeVisible({ timeout: 20_000 });
  await input.fill(title);
  await page.locator('.list-view__add-task button.add-task-button').click();
  const taskLink = page.locator('.single-task a.task-link').filter({ hasText: title });
  await expect(taskLink, 'New task must appear before refresh').toHaveCount(1, { timeout: 15_000 });
  await page.reload();
  await expect(taskLink, 'New task must remain after refresh').toHaveCount(1, { timeout: 15_000 });
  return { projectId, projectName, title, marker: account.marker };
}

function normalizeTasks(raw: unknown, marker: string): StoredTask[] | null {
  // v1 GET /projects/:project/tasks is an actual authenticated read of the
  // SQLite-backed app's storage. It is not a direct SQL observer or durability proof.
  if (!Array.isArray(raw)) return null;
  const results: StoredTask[] = [];
  for (const value of raw) {
    if (!value || typeof value !== 'object' || !('title' in value) ||
        typeof value.title !== 'string' || !value.title.includes(marker)) continue;
    if (!('id' in value) || !Number.isSafeInteger(value.id) ||
        !('project_id' in value) || !Number.isSafeInteger(value.project_id) ||
        !('created_by' in value) || !value.created_by ||
        typeof value.created_by !== 'object' || !('id' in value.created_by) ||
        !Number.isSafeInteger(value.created_by.id)) return null;
    results.push({
      id: String(value.id),
      marker,
      title: value.title,
      ownerId: String(value.created_by.id),
      projectId: String(value.project_id),
    });
  }
  return results;
}

export async function observeVikunja(
  page: Page, request: APIRequestContext, account: Account, project: Journey,
  observerTokenOverride?: string,
): Promise<Observation> {
  const rows = page.locator('.single-task');
  const texts = await rows.locator('a.task-link').allTextContents();
  const projectRows = page.locator(`.single-task`).filter({ has: page.getByRole('link', { name: project.title, exact: true }) });
  const apiUrl = `${BASE}/api/v1/projects/${project.projectId}/tasks`;
  let apiReadStatus: number | null = null;
  let tasks: StoredTask[] | null = null;
  let error: string | undefined;
  try {
    const response = await request.get(apiUrl, {
      headers: { Authorization: `Bearer ${observerTokenOverride ?? account.token}` },
    });
    apiReadStatus = response.status();
    if (apiReadStatus === 200) {
      tasks = normalizeTasks(await response.json(), account.marker);
      if (tasks === null) error = 'Malformed or incomplete project-task read observation';
    } else error = 'Required authenticated API read did not return HTTP 200';
  } catch {
    error = 'Required read request failed';
  }
  return {
    project,
    apiReadStatus,
    evidence: {
      expected: {
        marker: account.marker,
        title: project.title,
        ownerId: account.userId,
        projectId: project.projectId,
      },
      ui: {
        count: texts.length,
        matchingTitleCount: await projectRows.count(),
        markers: texts.map(text => text.includes(account.marker) ? account.marker : null),
      },
      read: { status: apiReadStatus, tasks, ...(error ? { error } : {}) },
    },
  };
}

export async function verifyProjectExists(request: APIRequestContext, account: Account, project: Journey): Promise<void> {
  const response = await request.get(`${BASE}/api/v1/projects/${project.projectId}`, { headers: auth(account) });
  expect(response.status(), 'Separate API read must confirm project existence').toBe(200);
  const raw: unknown = await response.json();
  if (!raw || typeof raw !== 'object' || !('title' in raw) || raw.title !== project.projectName) {
    throw new Error('Project title did not match the independent authorized API read');
  }
}

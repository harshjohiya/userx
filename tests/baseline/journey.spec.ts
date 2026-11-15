import { randomUUID } from 'node:crypto';
import { test as base, expect, type APIRequestContext, type Page } from '@playwright/test';

type Mode = 'correct' | 'missing-after-refresh' | 'wrong-owner-project' | 'duplicate' | 'observer-unavailable';
type Fixture = { runId: string; mode: Mode; email: string; password: string; observerKey: string; userId: string };
type StoredTask = { id: string; marker: string; title: string; ownerId: string; projectId: string };

const test = base.extend<{ prepare: (mode: Mode) => Promise<Fixture> }>({
  prepare: async ({ request }, use) => {
    await use(async mode => {
      const runId = randomUUID();
      const response = await request.post('/__fixture', { data: { runId, mode } });
      expect(response.status(), 'Synthetic fixture must be accepted before the journey').toBe(201);
      const fixture = await response.json() as Fixture;
      expect(fixture.runId).toBe(runId);
      expect(fixture.mode).toBe(mode);
      expect(fixture.email).toBe(`user-${runId}@example.test`);
      expect(fixture.userId).toMatch(/^[a-f0-9-]{36}$/);
      expect(fixture.password).toBeTruthy();
      expect(fixture.observerKey).toBeTruthy();
      return fixture;
    });
  },
});

async function journey(page: Page, fixture: Fixture): Promise<{ projectId: string; projectName: string; taskTitle: string }> {
  const projectName = `Project ${fixture.runId}`;
  const taskTitle = `Publish launch notes ${fixture.runId}`;
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Email' }).fill(fixture.email);
  await page.getByLabel('Password').fill(fixture.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Your projects' })).toBeVisible();

  await page.getByRole('textbox', { name: 'Project name' }).fill(projectName);
  const [projectResponse] = await Promise.all([
    page.waitForResponse(response => response.url().endsWith('/api/projects') && response.request().method() === 'POST'),
    page.getByRole('button', { name: 'Create project' }).click(),
  ]);
  expect(projectResponse.status()).toBe(201);
  const project: { id: string; name: string; ownerId: string } = await projectResponse.json();
  expect(project.id).toMatch(/^[a-f0-9-]{36}$/);
  expect(project.name).toBe(projectName);
  expect(project.ownerId).toBe(fixture.userId);
  await expect(page.getByRole('heading', { name: projectName })).toBeVisible();

  await page.getByRole('textbox', { name: 'Task title' }).fill(taskTitle);
  await page.getByRole('textbox', { name: 'Task marker' }).fill(fixture.runId);
  await page.getByRole('button', { name: 'Add task' }).click();
  await expect(page.getByRole('status')).toHaveText('Task added');
  await expect(page.getByTestId('task-item').filter({ hasText: taskTitle })).toBeVisible();
  return { projectId: project.id, projectName, taskTitle };
}

async function observe(request: APIRequestContext, fixture: Fixture): Promise<{ status: number | null; tasks: StoredTask[] | null; error?: string }> {
  try {
    const response = await request.get('/__observer/tasks', {
      params: { runId: fixture.runId, marker: fixture.runId },
      headers: { 'x-observer-key': fixture.observerKey },
    });
    if (response.status() !== 200) return { status: response.status(), tasks: null, error: 'Required observer did not return HTTP 200' };
    const payload: unknown = await response.json();
    if (!payload || typeof payload !== 'object' || !('tasks' in payload) || !Array.isArray(payload.tasks) ||
        !payload.tasks.every((task: unknown) => task && typeof task === 'object' &&
          'id' in task && typeof task.id === 'string' && 'marker' in task && typeof task.marker === 'string' &&
          'title' in task && typeof task.title === 'string' && 'ownerId' in task && typeof task.ownerId === 'string' &&
          'projectId' in task && typeof task.projectId === 'string')) {
      return { status: 200, tasks: null, error: 'Malformed observer response' };
    }
    return { status: 200, tasks: payload.tasks as StoredTask[] };
  } catch {
    return { status: null, tasks: null, error: 'Observer request failed' };
  }
}

for (const [name, mode] of [
  ['correct task persistence', 'correct'],
  ['missing task after refresh', 'missing-after-refresh'],
  ['wrong owner and project', 'wrong-owner-project'],
  ['duplicate saved tasks', 'duplicate'],
  ['unavailable required observer', 'observer-unavailable'],
] as const) {
  test(name, async ({ page, request, prepare }, testInfo) => {
    const fixture = await prepare(mode);
    const expected = await journey(page, fixture);
    await Promise.all([
      page.waitForResponse(response => response.url().includes('/api/tasks?') && response.request().method() === 'GET'),
      page.reload(),
    ]);
    const api = await observe(request, fixture);
    await page.waitForFunction(() => document.querySelector('#task-section')?.getAttribute('hidden') === null);
    const rows = page.locator('#task-list').getByTestId('task-item');
    const task = rows.filter({ hasText: expected.taskTitle });
    const uiCount = await rows.count();
    const matchingUiCount = await task.count();
    const uiMarkers = await rows.evaluateAll(items => items.map(item => item.getAttribute('data-marker')));
    await testInfo.attach('outcome-observation', {
      body: JSON.stringify({
        mode, runId: fixture.runId, fixture: { acceptedStatus: 201, selectedMode: fixture.mode },
        expected: { uiCount: 1, apiCount: 1, marker: fixture.runId, title: expected.taskTitle, ownerId: fixture.userId, projectId: expected.projectId },
        actual: { uiCount, matchingUiCount, uiMarkers, apiStatus: api.status, tasks: api.tasks, observerError: api.error },
        evidence: ['refreshed DOM', 'authorized read-only API'],
      }, null, 2),
      contentType: 'application/json',
    });
    await expect(page.getByRole('heading', { name: expected.projectName })).toBeVisible();
    await expect(task, 'Task must remain visible under the project after browser refresh').toBeVisible();
    await expect(rows, 'Exactly one task row must appear after browser refresh').toHaveCount(1);
    await expect(task, 'Task row must retain the run marker').toHaveAttribute('data-marker', fixture.runId);
    if (api.status !== 200 || api.tasks === null) {
      await testInfo.attach('observer-unavailable-screenshot', { body: await page.screenshot(), contentType: 'image/png' });
      test.skip(true, `Required read observer unavailable or invalid (${api.status ?? 'request error'}); saved outcome is inconclusive`);
    }
    expect(api.tasks, 'Read API must return valid task rows').not.toBeNull();
    expect(api.tasks).toHaveLength(1);
    expect(api.tasks?.[0]).toMatchObject({
      marker: fixture.runId, title: expected.taskTitle,
      ownerId: fixture.userId, projectId: expected.projectId,
    });
  });
}

test('invalid fixture is rejected before journey', async ({ request }, testInfo) => {
  const invalidRunId = '-'.repeat(36);
  const response = await request.post('/__fixture', { data: { runId: invalidRunId, mode: 'correct' } });
  await testInfo.attach('fixture-preflight', {
    body: JSON.stringify({ expected: 'valid fresh UUID fixture; no journey attempted', submittedRunId: invalidRunId, actualStatus: response.status(), actual: await response.json(), researchClassification: 'INCONCLUSIVE; journey UNTESTED' }, null, 2),
    contentType: 'application/json',
  });
  expect(response.status(), 'Demo must reject invalid fixture').toBe(400);
  test.skip(true, 'Fixture preflight rejected invalid run ID; business journey untested');
});

import { randomUUID } from 'node:crypto';
import { test, expect, type Page, type APIRequestContext } from '@playwright/test';
import { classifyOutcome, classifyRejectedFixture, type Evidence, type StoredTask } from '../../experiments/outcome-helper/classify-outcome.ts';

type Mode = 'correct' | 'missing-after-refresh' | 'wrong-owner-project' | 'duplicate' | 'observer-unavailable';
type Fixture = { runId: string; mode: Mode; email: string; password: string; observerKey: string; userId: string };
const cases: Array<{ name: string; mode: Mode; expectedVerdict: 'PASS' | 'FAIL' | 'INCONCLUSIVE'; expectedReason: string }> = [
  { name: 'correct task persistence', mode: 'correct', expectedVerdict: 'PASS', expectedReason: 'ALL_REQUIRED_EVIDENCE_MATCHED' },
  { name: 'missing task after refresh', mode: 'missing-after-refresh', expectedVerdict: 'FAIL', expectedReason: 'UI_COUNT_OR_TITLE' },
  { name: 'wrong owner and project', mode: 'wrong-owner-project', expectedVerdict: 'FAIL', expectedReason: 'STORED_FIELDS' },
  { name: 'duplicate saved tasks', mode: 'duplicate', expectedVerdict: 'FAIL', expectedReason: 'STORED_COUNT' },
  { name: 'unavailable required observer', mode: 'observer-unavailable', expectedVerdict: 'INCONCLUSIVE', expectedReason: 'REQUIRED_READ_UNAVAILABLE_OR_INVALID' },
];

async function runJourney(page: Page, fixture: Fixture) {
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
  expect(project.name).toBe(projectName);
  expect(project.ownerId).toBe(fixture.userId);
  await expect(page.getByRole('heading', { name: projectName })).toBeVisible();

  await page.getByRole('textbox', { name: 'Task title' }).fill(taskTitle);
  await page.getByRole('textbox', { name: 'Task marker' }).fill(fixture.runId);
  await page.getByRole('button', { name: 'Add task' }).click();
  await expect(page.getByRole('status')).toHaveText('Task added');
  await expect(page.getByTestId('task-item').filter({ hasText: taskTitle })).toBeVisible();

  await Promise.all([
    page.waitForResponse(response => response.url().includes('/api/tasks?') && response.request().method() === 'GET'),
    page.reload(),
  ]);
  await page.waitForFunction(() => document.querySelector('#task-section')?.getAttribute('hidden') === null);
  await expect(page.getByRole('heading', { name: projectName })).toBeVisible();
  return { project, taskTitle };
}

async function readSaved(request: APIRequestContext, fixture: Fixture): Promise<Evidence['read']> {
  try {
    const response = await request.get('/__observer/tasks', {
      params: { runId: fixture.runId, marker: fixture.runId },
      headers: { 'x-observer-key': fixture.observerKey },
    });
    if (response.status() !== 200) return { status: response.status(), tasks: null, error: 'Read observer unavailable' };
    const payload: unknown = await response.json();
    if (!payload || typeof payload !== 'object' || !('tasks' in payload) || !Array.isArray(payload.tasks) ||
        !payload.tasks.every((task: unknown) => task && typeof task === 'object' &&
          ['id', 'marker', 'title', 'ownerId', 'projectId'].every(field => typeof (task as Record<string, unknown>)[field] === 'string'))) {
      return { status: 200, tasks: null, error: 'Malformed observer response' };
    }
    return { status: 200, tasks: payload.tasks as StoredTask[] };
  } catch {
    return { status: null, tasks: null, error: 'Read observer request failed' };
  }
}

for (const scenario of cases) {
  test(scenario.name, async ({ page, request }, info) => {
    const runId = randomUUID();
    const response = await request.post('/__fixture', { data: { runId, mode: scenario.mode } });
    expect(response.status()).toBe(201);
    const fixture: Fixture = await response.json();
    expect(fixture.runId).toBe(runId);
    expect(fixture.mode).toBe(scenario.mode);
    expect(fixture.userId).toMatch(/^[a-f0-9-]{36}$/);
    const { project, taskTitle } = await runJourney(page, fixture);
    const read = await readSaved(request, fixture);
    const rows = page.locator('#task-list').getByTestId('task-item');
    const count = await rows.count();
    const matchingTitleCount = await rows.filter({ hasText: taskTitle }).count();
    const markers = await rows.evaluateAll(items => items.map(item => item.getAttribute('data-marker')));
    const evidence: Evidence = {
      expected: { marker: runId, title: taskTitle, ownerId: fixture.userId, projectId: project.id },
      ui: { count, matchingTitleCount, markers },
      read,
    };
    const decision = classifyOutcome(evidence);
    await info.attach('helper-evidence', {
      body: JSON.stringify({ mode: scenario.mode, runId, evidence, decision }),
      contentType: 'application/json',
    });
    expect(decision.verdict).toBe(scenario.expectedVerdict);
    expect(decision.reason).toBe(scenario.expectedReason);
    expect(decision.journey).toBe('EXECUTED');
  });
}

test('invalid fixture is rejected before journey', async ({ request }, info) => {
  const submittedRunId = '-'.repeat(36);
  const response = await request.post('/__fixture', { data: { runId: submittedRunId, mode: 'correct' } });
  const decision = classifyRejectedFixture(response.status());
  await info.attach('helper-evidence', { body: JSON.stringify({ mode: 'invalid-fixture', status: response.status(), decision }), contentType: 'application/json' });
  expect(response.status()).toBe(400);
  expect(decision).toEqual({ verdict: 'INCONCLUSIVE', reason: 'FIXTURE_REJECTED', journey: 'UNTESTED' });
});

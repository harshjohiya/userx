import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { classifyOutcome } from '../../packages/outcome-core/src/index.ts';
import { observeTasks, type RecordRow } from './observer.ts';

type Mode = 'correct' | 'duplicate' | 'wrong-owner-project' | 'observer-unavailable';
type Fixture = {
  runId: string; mode: Mode; email: string; password: string;
  observerKey: string; userId: string;
};
const modes: ReadonlyArray<{
  mode: Mode; verdict: 'PASS' | 'FAIL' | 'INCONCLUSIVE';
  uiTitle?: 'unrelated' | 'suffix';
}> = [
  { mode: 'correct', verdict: 'PASS' },
  { mode: 'duplicate', verdict: 'FAIL' },
  { mode: 'wrong-owner-project', verdict: 'FAIL' },
  { mode: 'observer-unavailable', verdict: 'INCONCLUSIVE' },
  { mode: 'correct', verdict: 'FAIL', uiTitle: 'unrelated' },
  { mode: 'correct', verdict: 'FAIL', uiTitle: 'suffix' },
];

async function runUi(page: Page, fixture: Fixture, uiTitle?: 'unrelated' | 'suffix') {
  const name = 'Project ' + fixture.runId;
  const title = 'Task ' + fixture.runId;
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Email' }).fill(fixture.email);
  await page.getByLabel('Password').fill(fixture.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Your projects' })).toBeVisible();
  await page.getByRole('textbox', { name: 'Project name' }).fill(name);
  const [created] = await Promise.all([
    page.waitForResponse(r => r.url().endsWith('/api/projects') && r.request().method() === 'POST'),
    page.getByRole('button', { name: 'Create project' }).click(),
  ]);
  expect(created.status()).toBe(201);
  const project: { id: string } = await created.json();
  await page.getByRole('textbox', { name: 'Task title' }).fill(title);
  await page.getByRole('textbox', { name: 'Task marker' }).fill(fixture.runId);
  await page.getByRole('button', { name: 'Add task' }).click();
  await expect(page.getByRole('status')).toHaveText('Task added');
  if (uiTitle) {
    await page.route('**/api/tasks?*', async route => {
      const response = await route.fetch();
      const tasks: RecordRow[] = await response.json();
      expect(tasks).toHaveLength(1);
      await route.fulfill({ response, json: tasks.map(task => ({
        ...task, title: uiTitle === 'suffix' ? task.title + ' (incorrect)' : 'Unrelated title',
      })) });
    });
  }
  await Promise.all([
    page.waitForResponse(r => r.url().includes('/api/tasks?') && r.request().method() === 'GET'),
    page.reload(),
  ]);
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  return { projectId: project.id, title };
}

for (const scenario of modes) {
  test('generic core vs strong native Playwright: ' + (scenario.uiTitle ?? scenario.mode), async ({ page, request, baseURL }) => {
    const runId = randomUUID();
    const created = await request.post('/__fixture', { data: { runId, mode: scenario.mode } });
    expect(created.status()).toBe(201);
    const fixture: Fixture = await created.json();
    const { projectId, title } = await runUi(page, fixture, scenario.uiTitle);
    const rows = page.locator('#task-list').getByTestId('task-item');
    const uiRecords = await rows.evaluateAll(items => items.map(item => ({
      marker: item.getAttribute('data-marker'),
      title: item.textContent,
    })));
    if (!baseURL) throw new Error('The comparison requires a fixture baseURL');
    const read = await observeTasks(baseURL, fixture);
    const requiredFields = { marker: runId, title, ownerId: fixture.userId, projectId };
    if (scenario.uiTitle) {
      expect(read.status).toBe('ok');
      expect(read.records).toEqual([expect.objectContaining(requiredFields)]);
    }

    let nativeVerdict: 'PASS' | 'FAIL' | 'INCONCLUSIVE' = 'INCONCLUSIVE';
    if (read.status === 'ok') {
      const savedMatches = read.records.length === 1 &&
        read.records.every(item => item.marker === runId && item.title === title &&
          item.ownerId === fixture.userId && item.projectId === projectId);
      const uiMatches = uiRecords.length === 1 &&
        uiRecords.every(item => item.marker === runId && item.title === title);
      nativeVerdict = savedMatches && uiMatches ? 'PASS' : 'FAIL';
    }

    const helper = classifyOutcome({
      journey: 'EXECUTED',
      expected: {
        count: 1, savedFields: requiredFields,
        uiFields: { marker: runId, title },
      },
      ui: { refreshed: true, records: uiRecords },
      saved: read,
    });
    expect(nativeVerdict).toBe(scenario.verdict);
    expect(helper.verdict).toBe(scenario.verdict);
    if (scenario.uiTitle) {
      expect(helper).toMatchObject({ reason: 'UI_FIELD_MISMATCH', checks: { saved: 'MATCH' } });
    }
    // No raw attachment is published; this smoke example tests classification
    // semantics, not verified absence of false-positive real-world app tests.
  });
}

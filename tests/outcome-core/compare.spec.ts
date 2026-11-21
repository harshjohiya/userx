import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { classifyOutcome } from '../../packages/outcome-core/src/index.ts';

type Mode = 'correct' | 'duplicate' | 'wrong-owner-project' | 'observer-unavailable';
type Fixture = {
  runId: string; mode: Mode; email: string; password: string;
  observerKey: string; userId: string;
};
type RecordRow = { id: string; marker: string; title: string; ownerId: string; projectId: string };
const modes: ReadonlyArray<{ mode: Mode; verdict: 'PASS' | 'FAIL' | 'INCONCLUSIVE' }> = [
  { mode: 'correct', verdict: 'PASS' },
  { mode: 'duplicate', verdict: 'FAIL' },
  { mode: 'wrong-owner-project', verdict: 'FAIL' },
  { mode: 'observer-unavailable', verdict: 'INCONCLUSIVE' },
];

async function runUi(page: Page, fixture: Fixture): Promise<{ projectId: string; title: string }> {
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
  await Promise.all([
    page.waitForResponse(r => r.url().includes('/api/tasks?') && r.request().method() === 'GET'),
    page.reload(),
  ]);
  await expect(page.getByRole('heading', { name })).toBeVisible();
  return { projectId: project.id, title };
}

async function separateRead(request: APIRequestContext, fixture: Fixture): Promise<
  { status: 'ok' | 'unavailable' | 'malformed'; authorized: boolean;
    independentOfAction: true; records: RecordRow[] | null }
> {
  const response = await request.get('/__observer/tasks', {
    params: { runId: fixture.runId, marker: fixture.runId },
    headers: { 'x-observer-key': fixture.observerKey },
  });
  if (response.status() !== 200) return {
    status: 'unavailable', authorized: true, independentOfAction: true, records: null,
  };
  const parsed: unknown = await response.json();
  if (!parsed || typeof parsed !== 'object' || !('tasks' in parsed) ||
      !Array.isArray(parsed.tasks)) return {
    status: 'malformed', authorized: true, independentOfAction: true, records: null,
  };
  return { status: 'ok', authorized: true, independentOfAction: true,
    records: parsed.tasks as RecordRow[] };
}

for (const scenario of modes) {
  test('generic core vs strong native Playwright: ' + scenario.mode, async ({ page, request }) => {
    const runId = randomUUID();
    const created = await request.post('/__fixture', { data: { runId, mode: scenario.mode } });
    expect(created.status()).toBe(201);
    const fixture: Fixture = await created.json();
    const { projectId, title } = await runUi(page, fixture);
    const rows = page.locator('#task-list').getByTestId('task-item');
    const count = await rows.count();
    const markers = await rows.evaluateAll(items => items.map(item => item.getAttribute('data-marker')));
    const titleCount = await rows.filter({ hasText: title }).count();
    const read = await separateRead(request, fixture);
    const requiredFields = { marker: runId, title, ownerId: fixture.userId, projectId };

    // Fully capable native Playwright: valid UI + separately authorized API
    // evidence, exact saved count and fields. No UI-success-toast shortcut.
    const nativeVerdict = read.status !== 'ok' ? 'INCONCLUSIVE' :
      count !== 1 || titleCount !== 1 || markers.length !== 1 ||
      markers[0] !== runId || read.records?.length !== 1 ||
      !read.records.every(item => Object.entries(requiredFields).every(
        ([key, val]) => item[key as keyof RecordRow] === val)) ? 'FAIL' : 'PASS';

    const helper = classifyOutcome({
      journey: 'EXECUTED',
      expected: {
        count: 1, savedFields: requiredFields,
        uiFields: { marker: runId, title },
      },
      ui: {
        refreshed: true,
        records: Array.from({ length: count }, (_, i) => ({
          marker: markers[i],
          // The correct UI task title is asserted in native too; a mismatch
          // maps to a field mismatch, never to a false PASS.
          title: titleCount === count ? title : null,
        })),
      },
      saved: read,
    });
    expect(nativeVerdict).toBe(scenario.verdict);
    expect(helper.verdict).toBe(scenario.verdict);
    // No raw attachment is published; this smoke example tests classification
    // semantics, not verified absence of false-positive real-world app tests.
  });
}

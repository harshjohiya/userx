import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { classifyOutcome } from '../../.artifacts/userx-vikunja-cb-participant-kit/helper/userx.ts';
import {
  BASE, createSyntheticAccount, createThroughBrowser, observeVikunja, verifyProjectExists,
} from '../../experiments/real-app-vikunja/vikunja.ts';

// Internal rehearsal only. Exercise the participant README's manual UI controls
// with the existing research adapter and the exported core.
const cases = [
  { control: 'correct', count: 1, verdict: 'PASS' },
  { control: 'duplicate', count: 2, verdict: 'FAIL' },
  { control: 'missing', count: 0, verdict: 'FAIL' },
  { control: 'unauthorized', count: 1, verdict: 'INCONCLUSIVE' },
] as const;

type Control = typeof cases[number];

async function rehearse(page: Page, request: APIRequestContext, scenario: Control) {
  const account = await createSyntheticAccount(request);
  const project = await createThroughBrowser(page, account);
  await verifyProjectExists(request, account, project);
  const initial = await observeVikunja(page, request, account, project);
  expect(initial.apiReadStatus).toBe(200);
  expect(initial.evidence.read.tasks).toHaveLength(1);

  const projectUrl = page.url();
  const links = page.locator('.single-task a.task-link').filter({ hasText: account.marker });
  const addTask = page.locator('.list-view__add-task');
  if (scenario.control === 'duplicate') {
    await addTask.locator('textarea').fill(project.title);
    await addTask.locator('button.add-task-button').click();
    await expect(links).toHaveCount(2);
  }
  if (scenario.control === 'missing') {
    await test.step('Open the marked task', () => links.click({ timeout: 10_000 }));
    await test.step('Delete the task in its detail view', () => page.locator('.task-view-container')
      .getByText('Delete', { exact: true }).click({ timeout: 10_000 }));
    await test.step('Confirm deletion on the authorized saved read', async () => {
      await expect.poll(async () => {
        const sample = await observeVikunja(page, request, account, project);
        return sample.apiReadStatus === 200 ? sample.evidence.read.tasks?.length : null;
      }, { timeout: 10_000 }).toBe(0);
    });
    await page.goto(projectUrl);
  }

  await page.reload();
  await expect(addTask.locator('textarea')).toBeVisible();
  // Confirm the control separately from the classifier and compare with the
  // refreshed UI. An unfired fault fails the rehearsal before verdict checks.
  const verified = await observeVikunja(page, request, account, project);
  expect(verified.apiReadStatus).toBe(200);
  const rows = verified.evidence.read.tasks;
  if (!rows) throw new Error('Control verification lacks readable saved rows');
  expect(rows).toHaveLength(scenario.count);
  expect(new Set(rows.map(row => row.id)).size).toBe(scenario.count);
  const savedFields = { title: project.title, marker: account.marker, ownerId: account.userId, projectId: project.projectId };
  for (const row of rows) expect(row).toMatchObject(savedFields);

  await expect(links).toHaveCount(scenario.count);
  const uiRecords = (await links.allTextContents()).map(title => ({ title: title.trim() }));
  const uiFields = { title: project.title };
  const rejected = scenario.control === 'unauthorized';
  const observation = rejected ? await observeVikunja(page, request, account, project, 'invalid-study-token') : verified;
  expect(observation.apiReadStatus).toBe(rejected ? 401 : 200);

  const savedRows = observation.evidence.read.tasks;
  const matchingSavedRows = savedRows?.length === 1 && Object.entries(savedFields).every(
    ([field, expected]) => savedRows[0][field as keyof typeof savedFields] === expected,
  );
  const matchingUiRows = uiRecords.length === 1 && uiRecords[0].title === project.title;
  const nativeVerdict = observation.apiReadStatus !== 200 || !savedRows ? 'INCONCLUSIVE' :
    matchingSavedRows && matchingUiRows ? 'PASS' : 'FAIL';
  expect(nativeVerdict).toBe(scenario.verdict);
  const decision = classifyOutcome({
    journey: 'EXECUTED',
    expected: { count: 1, savedFields, uiFields },
    ui: { refreshed: true, records: uiRecords },
    saved: {
      status: rejected ? 'unauthorized' : 'ok',
      authorized: !rejected,
      independentOfAction: true,
      records: observation.evidence.read.tasks,
    },
  });
  expect(decision.verdict).toBe(scenario.verdict);
  for (const value of [account.password, account.token, account.username, account.marker, project.title]) {
    expect(JSON.stringify(decision)).not.toContain(value);
  }
  return { account, project };
}

for (const scenario of cases) {
  test(`technical rehearsal: ${scenario.control}`, async ({ browser, page, request }) => {
    const first = await rehearse(page, request, scenario);
    if (scenario.control === 'correct') return;
    const retryPage = await browser.newPage();
    try {
      const retry = await rehearse(retryPage, request, cases[0]);
      expect(retry.account.userId).not.toBe(first.account.userId);
      expect(retry.account.marker).not.toBe(first.account.marker);
      expect(retry.project.projectId).not.toBe(first.project.projectId);
      const wrongScope = await request.get(`${BASE}/api/v1/projects/${first.project.projectId}/tasks`, {
        headers: { Authorization: `Bearer ${retry.account.token}` },
      });
      expect([403, 404]).toContain(wrongScope.status());
    } finally {
      await retryPage.context().close();
    }
  });
}

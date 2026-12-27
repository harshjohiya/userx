import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import fixture from '../fixture.mjs';
import { cliVersion } from '../../../packages/cli/report.mjs';
import { buildRegistry } from '../../../packages/local-product/registry.mjs';
import { localServer } from '../../../packages/local-product/server.mjs';
import { openWorkspace } from '../../../packages/local-product/workspace.mjs';
import { traceProject } from '../../local-projects/trace.mjs';

const mode = process.env.TRACE_FOUNDER_MODE;
const expected = { baseline: 'PASS', fault: 'FAIL', recovery: 'PASS', diagnostic: 'INCONCLUSIVE' }[mode];
const directory = new URL(`../../../${process.env.USERX_PRODUCT_EVIDENCE}/`, import.meta.url);
const capture = (name) => fileURLToPath(new URL(name, directory));

const founder = test.extend({ userx: async ({}, use) => {
  const workspace = await openWorkspace(capture('workspace.json'));
  const profiles = buildRegistry([traceProject({ unavailable: mode === 'diagnostic' })]);
  const server = localServer({ profiles, workspace, dist: new URL('../../../apps/local-dashboard/dist/', import.meta.url) });
  try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    await use(`http://127.0.0.1:${server.address().port}`);
  } finally {
    if (server.listening) await new Promise((done) => { server.close(done); server.closeAllConnections(); });
    await workspace.close();
  }
} });

founder('authors and runs the Trace journey through the unified dashboard', async ({ page, browser, userx }) => {
  await mkdir(directory, { recursive: true });
  const initial = page.waitForResponse((response) => response.url().endsWith('/api/state') && response.ok());
  await page.goto(userx);
  const previous = (await (await initial).json()).reports.length;
  await expect(page.getByRole('heading', { name: 'Author a workflow' })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Project', exact: true })).toHaveValue('trace');
  await page.getByLabel('Testing objective').fill('Upload a synthetic recording and verify the processed meeting and its persisted artifacts.');
  await page.getByRole('button', { name: 'Discover application' }).click();
  await expect(page.getByRole('heading', { name: 'Discovered pages' })).toBeVisible({ timeout: 35_000 });
  await expect(page.getByText('File · meeting-upload')).toBeVisible();
  await expect(page.getByText('/meetings', { exact: true }).last()).toBeVisible();
  await page.getByRole('button', { name: 'Generate draft' }).click();
  const journey = page.locator('.step-list');
  await expect(journey.getByRole('listitem')).toHaveCount(2);
  const actions = await journey.locator('select').evaluateAll((nodes) => nodes.map((node) => node.value));
  expect(actions).toEqual(['navigate', '/dashboard', 'attach', 'meeting-upload']);
  await writeFile(capture(`${mode}-draft.json`), JSON.stringify({ provider: 'deterministic', actions }, null, 2), { flag: 'wx' });
  await page.getByRole('button', { name: 'Add step' }).click();
  await page.getByRole('combobox', { name: 'New action', exact: true }).selectOption('wait-visible');
  await page.getByRole('button', { name: 'Add step' }).click();
  await journey.getByRole('combobox', { name: 'Control', exact: true }).last().selectOption('Processing complete');
  await page.getByRole('button', { name: 'Move step 4 up' }).click();
  await page.getByRole('button', { name: 'Move step 3 down' }).click();
  await page.getByRole('button', { name: 'Use Trace evidence template' }).click();
  await page.getByRole('checkbox', { name: 'I resolved the draft requirements and reviewed the evidence sources.' }).check();
  await page.getByRole('button', { name: 'Prepare approval' }).click();
  await expect(page.getByRole('heading', { name: 'Approved scope preview' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Approve and execute' })).toBeDisabled();
  if (mode === 'baseline') await page.screenshot({ path: capture('authoring.png'), fullPage: true });
  await page.getByRole('checkbox', { name: 'I approve these actions and this evidence contract for a synthetic run.' }).check();
  const finished = page.waitForResponse(async (response) => response.url().endsWith('/api/state') && response.ok() &&
    (await response.json()).reports.length === previous + 1, { timeout: 55_000 });
  await page.getByRole('button', { name: 'Approve and execute' }).click();
  const { reports } = await (await finished).json();
  const report = reports.at(-1);
  expect(report.journey, JSON.stringify(report)).toBe('COMPLETED');
  expect(report.decision.verdict).toBe(expected);
  expect(report.metadata).toMatchObject({ cliVersion, sdkVersion: '0.1.0-alpha.3', contractRevision: 'r1' });
  expect(report.decision.assessments.map(({ check }) => check)).toEqual(['MATCH',
    { PASS: 'MATCH', FAIL: 'MISMATCH', INCONCLUSIVE: 'UNKNOWN' }[expected]]);
  if (mode === 'fault') expect(report.decision).toMatchObject({ source: 'source-2', reason: 'SOURCE_FIELD_MISMATCH' });
  expect(JSON.stringify(report)).not.toMatch(/meeting_[\da-f]{8}|founder\+|Controlled synthetic wrong summary/u);
  await writeFile(capture(`${mode}.json`), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
  await page.getByRole('button', { name: 'View results' }).click();
  const result = page.getByRole('region', { name: 'Assisted meeting processing' });
  await expect(result.getByRole('row', { name: /Saved meeting and artifacts/u })).toContainText(
    { PASS: 'MATCH', FAIL: 'MISMATCH', INCONCLUSIVE: 'UNKNOWN' }[expected]);
  if (mode === 'recovery') {
    const failure = reports.findIndex((entry) => entry.decision.verdict === 'FAIL');
    expect(failure).toBeGreaterThanOrEqual(0);
    await page.getByRole('button', { name: 'Compare runs' }).click();
    await page.getByLabel('Reference run').selectOption(String(failure + 1));
    await page.getByLabel('Comparison run').selectOption(String(reports.length));
    const row = page.getByRole('row', { name: /Saved meeting and artifacts/u });
    await expect(row.getByRole('cell').nth(1)).toContainText('MISMATCH');
    await expect(row.getByRole('cell').nth(2)).toContainText('MATCH');
    await page.screenshot({ path: capture('comparison.png'), fullPage: true });
  }

  const storage = new URL(`../../../.artifacts/founder-evaluation/runtime/storage/${mode}-${process.env.TRACE_FOUNDER_RUN_ID}/extractions/`, import.meta.url);
  const files = await readdir(storage);
  expect(files).toHaveLength(1);
  const saved = JSON.parse(await readFile(new URL(files[0], storage), 'utf8'));
  expect(saved.summary).toBe(mode === 'fault' ? 'Controlled synthetic wrong summary.' : 'Synthetic release review.');

  const seed = await fixture.setup('execution', AbortSignal.timeout(8_000));
  const context = await browser.newContext({ storageState: seed.storageState, serviceWorkers: 'block' });
  try {
    await context.route('**/*', (route) => ['http://localhost:5173', 'http://127.0.0.1:18771'].includes(new URL(route.request().url()).origin)
      ? route.continue() : route.abort());
    const native = await context.newPage();
    await native.goto('http://localhost:5173/dashboard');
    await native.locator('#meeting-upload').setInputFiles(seed.assets['sample-audio']);
    await native.getByRole('button', { name: 'Process with Trace', exact: true }).click();
    await expect(native.getByRole('heading', { name: 'Processing complete', exact: true })).toBeVisible({ timeout: 25_000 });
    const ui = await fixture.ui['meeting-list'](native);
    expect(ui).toMatchObject({ status: 'ok', complete: true, records: [{ title: 'Founder fixture meeting' }] });
    const independent = mode === 'diagnostic' ? { status: 'unavailable' } : await fixture.saved['saved-meeting'](seed, AbortSignal.timeout(8_000));
    if (independent.status !== 'ok') expect(expected).toBe('INCONCLUSIVE');
    else {
      expect(independent.records).toEqual([{ title: 'Founder fixture meeting', extraction: true, transcript: true, ownership: true, summary: mode !== 'fault' }]);
      expect(independent.records[0].summary ? 'PASS' : 'FAIL').toBe(expected);
    }
  } finally {
    await context.close();
  }
});

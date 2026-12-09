import { mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const examples = new URL('../../apps/local-dashboard/examples/', import.meta.url);
const paths = [
  'meeting-processing-baseline.json', 'duplicate-prevention-baseline.json',
  'meeting-deletion-baseline.json', 'meeting-deletion-baseline-partial.json',
  'meeting-deletion-fault-partial.json', 'meeting-deletion-recovery.json',
].map((name) => fileURLToPath(new URL(`reports/${name}`, examples)));
const labels = fileURLToPath(new URL('trace-labels.json', examples));
const file = (data, name = 'report.json') => ({ name, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });

async function screenshot(page, name) {
  if (process.env.USERX_DASHBOARD_SCREENSHOTS !== '1') return;
  await mkdir(new URL('screenshots/', examples), { recursive: true });
  await page.screenshot({ path: fileURLToPath(new URL(`screenshots/${name}.png`, examples)), fullPage: true });
}

test('imports six actual Trace reports and compares the retained registry to a fresh recovery', async ({ page, baseURL }) => {
  const external = [];
  page.on('request', (request) => { if (new URL(request.url()).origin !== baseURL) external.push(request.url()); });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Import your first run' })).toBeVisible();
  await page.getByTestId('labels-input').setInputFiles(labels);
  await expect(page.getByRole('status')).toHaveText('Local project and source labels loaded.');
  await page.getByTestId('report-input').setInputFiles(paths);
  await expect(page.getByRole('status')).toHaveText('Imported 6 reports.');
  await expect(page.getByTestId('count-PASS')).toHaveText('4');
  await expect(page.getByTestId('count-FAIL')).toHaveText('1');
  await expect(page.getByTestId('count-INCONCLUSIVE')).toHaveText('1');

  const history = page.getByRole('region', { name: 'Run history' });
  await history.getByRole('button', { name: /Meeting deletion FAIL/ }).click();
  const details = page.getByRole('region', { name: 'Meeting deletion' });
  await expect(details.getByText('Completed', { exact: true })).toBeVisible();
  await expect(details.getByText('Executed', { exact: true })).toBeVisible();
  await expect(details.getByText('0.1.0-alpha.3', { exact: true })).toHaveCount(2);
  await expect(details.getByText('r1', { exact: true })).toBeVisible();
  await expect(details.getByRole('row', { name: /Transcript file/ })).toContainText('Unavailable');
  await expect(details.getByRole('row', { name: /Transcript file/ })).toContainText('UNKNOWN');
  await expect(details.getByRole('row', { name: /Audio hash registry/ })).toContainText('MISMATCH');
  await screenshot(page, 'trace-overview');

  await page.getByRole('button', { name: /Compare runs/ }).click();
  await expect(page.getByRole('heading', { name: 'Compare outcomes' })).toBeVisible();
  await expect(page.locator('#reference-run option:checked')).toHaveText(/FAIL$/u);
  await expect(page.locator('#comparison-run option:checked')).toHaveText(/PASS$/u);
  const registry = page.getByRole('row', { name: /Audio hash registry/ });
  await expect(registry.getByRole('cell').nth(1)).toContainText('MISMATCH');
  await expect(registry.getByRole('cell').nth(2)).toContainText('MATCH');
  expect(external).toEqual([]);
  await screenshot(page, 'trace-recovery');
  await page.getByTestId('report-input').setInputFiles(paths[5]);
  await expect(page.getByRole('status')).toHaveText('Imported 0 reports. 1 already imported.');
  await expect(page.getByTestId('count-PASS')).toHaveText('4');
});

test('mismatched or unidentified contracts show verdicts without aligning sources', async ({ page }) => {
  const original = JSON.parse(await readFile(paths[4], 'utf8'));
  const recovery = JSON.parse(await readFile(paths[5], 'utf8'));
  const different = { ...recovery, metadata: { ...recovery.metadata, contractRevision: 'r2' } };
  const { metadata, ...legacy } = recovery;
  await page.goto('/');
  await page.getByTestId('labels-input').setInputFiles(labels);
  await page.getByTestId('report-input').setInputFiles([file(original), file(different), file(legacy)]);
  await expect(page.getByRole('status')).toHaveText('Imported 3 reports.');
  await expect(page.getByRole('region', { name: 'Meeting deletion' }).getByText('Audio hash registry')).toHaveCount(0);
  await page.getByRole('button', { name: /Compare runs/ }).click();
  await page.getByLabel('Reference run').selectOption('1');
  await page.getByLabel('Comparison run').selectOption('2');
  await expect(page.getByRole('note')).toContainText('Different evidence contracts');
  await expect(page.getByRole('table')).toHaveCount(0);
  await page.getByLabel('Comparison run').selectOption('3');
  await expect(page.getByRole('note')).toContainText('Unknown contract identity');
  await expect(page.getByRole('table')).toHaveCount(0);
});

test('rejects malicious content and renders untested execution without leaking unknown fields', async ({ page }) => {
  const saved = JSON.parse(await readFile(paths[0], 'utf8'));
  const malicious = { ...saved, credentials: 'PRIVATE_TEST_SENTINEL', decision: { ...saved.decision, stack: 'PRIVATE_TEST_SENTINEL' } };
  const invalidHtml = { ...saved, workflowId: '<img src="https://invalid.example/PRIVATE_TEST_SENTINEL">' };
  const stopped = { schemaVersion: 1, workflowId: 'interrupted-run', configuration: 'VALID', journey: 'TIMED_OUT',
    collection: [{ ref: 'source-1', status: 'NOT_RUN' }],
    decision: { verdict: 'INCONCLUSIVE', journey: 'UNTESTED', reason: 'JOURNEY_UNTESTED', source: null, assessments: [] } };

  await page.goto('/');
  await page.getByTestId('report-input').setInputFiles([file(malicious, 'PRIVATE_TEST_SENTINEL.json'), file(invalidHtml), file(stopped)]);
  await expect(page.getByRole('status')).toContainText('Imported 1 report. 2 rejected');
  await expect(page.getByText('PRIVATE_TEST_SENTINEL')).toHaveCount(0);
  const details = page.getByRole('region', { name: 'Interrupted run' });
  await expect(details.getByText('Timed out', { exact: true })).toBeVisible();
  await expect(details.getByText('Untested', { exact: true })).toBeVisible();
  await expect(details.getByRole('row', { name: /source-1/ })).toContainText('Not run');
});

test('keeps both mismatches and filters history by workflow and verdict', async ({ page }) => {
  const failure = JSON.parse(await readFile(paths[4], 'utf8'));
  const multiple = { ...failure, metadata: { ...failure.metadata,
    runId: '66c1d737-bc7c-4d9c-bbcc-c99fc50bb7f2' } };
  multiple.decision.assessments[1].check = 'MISMATCH';
  multiple.decision.assessments[1].reason = 'SOURCE_FIELD_MISMATCH';
  await page.goto('/');
  const processing = JSON.parse(await readFile(paths[0], 'utf8'));
  await page.getByTestId('report-input').setInputFiles([file(processing), file(failure), file(multiple)]);
  await expect(page.getByRole('status')).toHaveText('Imported 3 reports.');
  await expect(page.getByRole('region', { name: 'Meeting deletion' }).getByText('MISMATCH', { exact: true })).toHaveCount(2);
  await page.getByRole('button', { name: 'Meeting deletion 2' }).click();
  await expect(page.getByTestId('count-FAIL')).toHaveText('2');
  await expect(page.getByTestId('count-PASS')).toHaveText('0');
  await page.getByLabel('Filter by verdict').selectOption('PASS');
  await expect(page.getByText('No reports match this filter.')).toBeVisible();
});

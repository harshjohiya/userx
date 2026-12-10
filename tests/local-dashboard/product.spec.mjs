import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { localServer } from '../../packages/local-product/server.mjs';
import { traceProject } from '../../examples/local-projects/trace.mjs';

test('shows the exact provider preview, invalidates approval on edit, and renders a service run', async ({ page }) => {
  let plannerCalls = 0;
  let journeys = 0;
  const project = traceProject();
  project.fixture = { setup: async () => ({ token: 'PRIVATE_FIXTURE_SENTINEL' }) };
  const server = localServer({ project, model: { key: 'PRIVATE_KEY_SENTINEL', model: 'fixture-model' },
    dist: new URL('../../apps/local-dashboard/dist/', import.meta.url), hooks: {
      discover: () => ({ pages: [{ path: '/dashboard', controls: [], forms: [], links: ['/meetings'] }] }),
      model: (input) => {
        plannerCalls++;
        expect(JSON.stringify(input)).not.toContain('PRIVATE_');
        return { steps: [{ action: 'navigate', path: '/dashboard' },
          { action: 'attach', inputId: 'meeting-upload', fixture: 'sample-audio' },
          { action: 'click', locator: { role: 'button', name: 'Process with Trace' } },
          { action: 'wait-visible', locator: { role: 'heading', name: 'Processing complete' } }],
        preconditions: [], uiOutcomes: [], savedEvidence: [],
          unknowns: ['Review the registered observers.'], expected: [] };
      },
      workflow: (_scope, plan) => ({ expected: plan.expected, timeouts: { journeyMs: 1000, observerMs: 1000 },
        journey: async () => { journeys++; },
        observers: plan.expected.map(({ id }) => ({ id, observe: () => ({ status: 'unavailable' }) })) }),
    } });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await page.goto(`http://127.0.0.1:${server.address().port}`);
    await page.getByRole('button', { name: 'Discover application' }).click();
    await page.getByRole('combobox', { name: 'Planner', exact: true }).selectOption('anthropic');
    await page.getByRole('button', { name: 'Review model input' }).click();
    await expect(page.getByRole('heading', { name: 'Send to fixture-model' })).toBeVisible();
    await expect(page.locator('pre')).toContainText(project.scope.objective);
    await expect(page.locator('pre')).not.toContainText('PRIVATE_');
    expect(plannerCalls).toBe(0);
    await page.getByRole('button', { name: 'Send reviewed input' }).click();
    await expect(page.getByText(/Anthropic draft/u)).toBeVisible();
    expect(plannerCalls).toBe(1);
    await expect(page.getByRole('button', { name: 'Prepare approval' })).toBeDisabled();
    await page.getByRole('button', { name: 'Use Trace evidence template' }).click();
    await page.getByRole('checkbox', { name: /I resolved the draft requirements/u }).check();
    await page.getByRole('button', { name: 'Prepare approval' }).click();
    await expect(page.getByRole('heading', { name: 'Approved scope preview' })).toBeVisible();
    const review = page.locator('.review-box').filter({ has: page.getByRole('heading', { name: 'Approved scope preview' }) });
    await expect(review.getByText(/Fixture sample-audio · Input ID meeting-upload/u)).toBeVisible();
    await expect(review.getByText(/Role button · Exact name "Process with Trace"/u)).toBeVisible();
    await expect(review.getByText(/Role heading · Exact name "Processing complete"/u)).toBeVisible();
    await expect(review.getByText('title = "Founder fixture meeting"', { exact: true })).toHaveCount(2);
    await expect(review.getByText('summary = true', { exact: true })).toBeVisible();
    await expect(review.getByText('http://localhost:5173/meetings', { exact: true })).toBeVisible();
    await expect(review.getByText('POST http://127.0.0.1:18771/meetings/upload?diarization_enabled=false', { exact: true })).toBeVisible();
    await expect(review).not.toContainText('PRIVATE_');
    await page.getByLabel('Contract revision', { exact: true }).fill('r2');
    await expect(page.getByRole('button', { name: 'Approve and execute' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Prepare approval' })).toBeDisabled();
    expect(journeys).toBe(0);
    await page.getByRole('checkbox', { name: /I resolved the draft requirements/u }).check();
    await page.getByRole('button', { name: 'Prepare approval' }).click();
    await page.getByRole('checkbox', { name: /I approve these actions/u }).check();
    await page.getByRole('button', { name: 'Approve and execute' }).click();
    await page.getByRole('button', { name: 'View results' }).click();
    await expect(page.getByTestId('count-INCONCLUSIVE')).toHaveText('1');
    const details = page.getByRole('region', { name: 'Assisted meeting processing' });
    await expect(details.getByText('r2', { exact: true })).toBeVisible();
    const reportDownload = page.waitForEvent('download');
    await details.getByRole('button', { name: 'Save report' }).click();
    const file = await reportDownload;
    const raw = await readFile(await file.path(), 'utf8');
    expect(JSON.parse(raw)).toMatchObject({ metadata: { contractRevision: 'r2' }, decision: { verdict: 'INCONCLUSIVE' } });
    expect(raw).not.toContain('PRIVATE_');
    expect(journeys).toBe(1);
  } finally {
    server.close();
    server.closeAllConnections();
  }
});

test('shows only safe local step diagnostics for a failed execution', async ({ page }) => {
  const project = traceProject();
  project.fixture = { setup: async () => ({}) };
  const server = localServer({ project, dist: new URL('../../apps/local-dashboard/dist/', import.meta.url), hooks: {
    discover: () => ({ pages: [{ path: '/dashboard', controls: [], forms: [], links: [] }] }),
    workflow: (_scope, plan, _fixture, { onExecution }) => ({
      expected: plan.expected,
      timeouts: { journeyMs: 1000, observerMs: 1000 },
      journey() {
        onExecution({ step: 2, action: 'wait-visible', reason: 'ACTION_TIMEOUT', selector: 'PRIVATE_FIXTURE_SENTINEL' });
        throw new Error('PRIVATE_FIXTURE_SENTINEL');
      },
      observers: plan.expected.map(({ id }) => ({ id, observe: () => { throw new Error('observer must not run'); } })),
    }),
  } });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await page.goto('http://127.0.0.1:' + server.address().port);
    await page.getByRole('button', { name: 'Discover application' }).click();
    await page.getByRole('button', { name: 'Generate draft' }).click();
    await page.getByRole('combobox', { name: 'New action', exact: true }).selectOption('wait-visible');
    await page.getByRole('button', { name: 'Add step' }).click();
    await page.getByRole('button', { name: 'Use Trace evidence template' }).click();
    await page.getByRole('checkbox', { name: /I resolved the draft requirements/u }).check();
    await page.getByRole('button', { name: 'Prepare approval' }).click();
    await page.getByRole('checkbox', { name: /I approve these actions/u }).check();
    await page.getByRole('button', { name: 'Approve and execute' }).click();
    await page.getByRole('button', { name: 'View results' }).click();
    const details = page.getByRole('region', { name: 'Assisted meeting processing' });
    await expect(details.getByRole('heading', { name: /Step 2.*wait-visible/u })).toBeVisible();
    await expect(details.getByText('ACTION_TIMEOUT', { exact: true })).toBeVisible();
    await expect(details.getByText('JOURNEY_UNTESTED', { exact: true })).toBeVisible();
    await expect(details.getByText('Not run', { exact: true })).toHaveCount(2);
    await expect(details).not.toContainText('PRIVATE_FIXTURE_SENTINEL');
    const download = page.waitForEvent('download');
    await details.getByRole('button', { name: 'Save report' }).click();
    const raw = await readFile(await (await download).path(), 'utf8');
    expect(JSON.parse(raw)).toMatchObject({ journey: 'FAILED', decision: { journey: 'UNTESTED', verdict: 'INCONCLUSIVE' } });
    expect(raw).not.toMatch(/ACTION_TIMEOUT|wait-visible|PRIVATE_FIXTURE_SENTINEL/u);
  } finally {
    server.close();
    server.closeAllConnections();
  }
});

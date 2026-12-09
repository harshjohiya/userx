import { once } from 'node:events';
import { expect, test } from '@playwright/test';
import { localServer } from '../../packages/local-product/server.mjs';
import { traceProject } from '../../packages/local-product/project.mjs';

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
        return { steps: [{ action: 'navigate', path: '/dashboard' }], preconditions: [], uiOutcomes: [], savedEvidence: [],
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
    await page.getByLabel('Contract revision', { exact: true }).fill('r2');
    await expect(page.getByRole('button', { name: 'Approve and execute' })).toHaveCount(0);
    expect(journeys).toBe(0);
    await page.getByRole('button', { name: 'Prepare approval' }).click();
    await page.getByRole('checkbox', { name: /I approve these actions/u }).check();
    await page.getByRole('button', { name: 'Approve and execute' }).click();
    await page.getByRole('button', { name: 'View results' }).click();
    await expect(page.getByTestId('count-INCONCLUSIVE')).toHaveText('1');
    await expect(page.getByRole('region', { name: 'Assisted meeting processing' }).getByText('r2', { exact: true })).toBeVisible();
    expect(journeys).toBe(1);
  } finally {
    server.close();
    server.closeAllConnections();
  }
});

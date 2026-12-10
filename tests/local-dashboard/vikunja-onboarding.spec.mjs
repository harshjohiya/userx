import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { traceProject } from '../../examples/local-projects/trace.mjs';
import { vikunjaProject } from '../../examples/local-projects/vikunja.mjs';
import { buildRegistry } from '../../packages/local-product/registry.mjs';
import { localServer } from '../../packages/local-product/server.mjs';
import { openWorkspace } from '../../packages/local-product/workspace.mjs';

test('real Vikunja dashboard authoring, workspace reopen, field diagnosis and recovery', async ({ page }, info) => {
  test.skip(process.env.USERX_VIKUNJA_FIXTURE !== '1', 'Requires the authorized disposable Vikunja fixture.');
  test.setTimeout(180_000);
  const privateRoot = info.outputPath('workspace');
  await mkdir(privateRoot, { recursive: true });
  const file = join(await mkdtemp(join(privateRoot, 'local-')), 'workspace.json');
  const evidence = process.env.USERX_VIKUNJA_EVIDENCE && resolve(process.env.USERX_VIKUNJA_EVIDENCE);
  if (evidence) await mkdir(evidence, { recursive: true });
  const modes = [['baseline', 'PASS'], ['fault', 'FAIL'], ['recovery', 'PASS'], ['diagnostic', 'INCONCLUSIVE']];
  for (const [index, [mode, verdict]] of modes.entries()) {
    const workspace = await openWorkspace(file);
    const server = localServer({ profiles: buildRegistry([traceProject(), vikunjaProject(mode)]), workspace,
      dist: new URL('../../apps/local-dashboard/dist/', import.meta.url) });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    try {
      await page.goto(`http://127.0.0.1:${server.address().port}`);
      await page.getByRole('combobox', { name: 'Project', exact: true }).selectOption('vikunja');
      await expect(page.getByLabel('Application URL')).toHaveValue(/3456/u);
      if (index === 0) {
        await page.getByRole('button', { name: 'Discover application' }).click();
        await expect(page.getByText('Input · task-title', { exact: true })).toBeVisible({ timeout: 35_000 });
        await page.getByRole('button', { name: 'Generate draft' }).click();
        const steps = page.locator('.step-list');
        await expect(steps.getByRole('listitem')).toHaveCount(2);
        const draft = await steps.locator('select').evaluateAll((nodes) => nodes.map((node) => node.value));
        expect(draft).toEqual(['navigate', '/projects/:project-id/:view-id', 'fill', 'task-title', 'synthetic-task-title']);
        if (evidence) await writeFile(join(evidence, 'draft.json'), JSON.stringify({ provider: 'deterministic', draft }, null, 2) + '\n');
        await page.getByRole('button', { name: 'Add step' }).click();
        await page.getByRole('combobox', { name: 'New action', exact: true }).selectOption('wait-visible');
        await page.getByRole('button', { name: 'Add step' }).click();
        // Use the default completion control from the manual flow.
        const target = steps.getByRole('combobox', { name: 'Completion control', exact: true });
        await expect(target.locator('option:checked')).toHaveText('Synthetic application task (link)');
        await page.getByRole('button', { name: 'Use Vikunja evidence template' }).click();
        await page.getByLabel('Journey name', { exact: true }).fill('Create a synthetic task');
        await page.getByRole('button', { name: 'Save journey', exact: true }).click();
        await expect(page.getByRole('button', { name: 'Open Create a synthetic task' })).toBeVisible();
      } else {
        await page.getByRole('button', { name: 'Open Create a synthetic task' }).click();
        await expect(page.locator('.step-list').getByRole('listitem')).toHaveCount(4);
        await expect(page.getByRole('combobox', { name: 'Completion control', exact: true })
          .locator('option:checked')).toHaveText('Synthetic application task (link)');
      }
      await expect(page.getByRole('button', { name: 'Approve and execute' })).toHaveCount(0);
      await page.getByRole('checkbox', { name: /I resolved the draft requirements/u }).check();
      await page.getByRole('button', { name: 'Prepare approval' }).click();
      await expect(page.getByRole('heading', { name: 'Approved scope preview' })).toBeVisible();
      if (evidence && index === 0) await page.screenshot({ path: join(evidence, 'journey.png'), fullPage: true });
      await page.getByRole('checkbox', { name: /I approve these actions/u }).check();
      const completed = page.waitForResponse(async (response) => response.url().endsWith('/api/state') && response.ok() &&
        (await response.json()).reports.length === index + 1, { timeout: 60_000 });
      await page.getByRole('button', { name: 'Approve and execute' }).click();
      const { reports, diagnostics } = await (await completed).json();
      const report = reports.at(-1);
      expect(report.journey, JSON.stringify(report)).toBe('COMPLETED');
      expect(report.decision.verdict).toBe(verdict);
      if (mode === 'fault') expect(diagnostics.at(-1).fields).toContainEqual({ ref: 'source-2', field: 'field-3', label: 'title' });
      expect(JSON.stringify(report)).not.toMatch(/Controlled synthetic|Synthetic application task|Bearer|ux[\da-f]{18}/u);
      if (evidence) await writeFile(join(evidence, `${mode}.json`), JSON.stringify(report, null, 2) + '\n');
      await page.getByRole('button', { name: 'View results' }).click();
      const details = page.getByRole('region', { name: 'Vikunja create task' });
      await expect(details.getByRole('row', { name: /Saved project task/u })).toContainText(
        { PASS: 'MATCH', FAIL: 'MISMATCH', INCONCLUSIVE: 'UNKNOWN' }[verdict]);
      if (mode === 'fault') {
        await expect(details.getByRole('row', { name: /Saved project task/u })).toContainText('Field title (field-3)');
        if (evidence) await page.screenshot({ path: join(evidence, 'field-diagnostic.png'), fullPage: true });
      }
      if (mode === 'recovery') {
        await page.getByRole('button', { name: 'Compare runs' }).click();
        const saved = page.getByRole('row', { name: /Saved project task/u });
        await expect(saved.getByRole('cell').nth(1)).toContainText('MISMATCH');
        await expect(saved.getByRole('cell').nth(2)).toContainText('MATCH');
        if (evidence) await page.screenshot({ path: join(evidence, 'comparison.png'), fullPage: true });
      }
      if (mode === 'diagnostic') {
        await page.getByRole('button', { name: /Author a workflow/u }).click();
        await page.getByRole('button', { name: 'Duplicate Create a synthetic task' }).click();
        await expect(page.getByLabel('Journey name')).toHaveValue('Create a synthetic task copy');
        await page.getByRole('button', { name: 'Save journey', exact: true }).click();
        await expect(page.getByRole('button', { name: 'Open Create a synthetic task copy' })).toBeVisible();
        await page.getByRole('button', { name: 'Add project', exact: true }).click();
        await page.getByRole('combobox', { name: 'Trusted integration', exact: true }).selectOption('vikunja');
        await page.getByLabel('Project ID', { exact: true }).fill('vikunja-copy');
        await page.getByLabel('Project name', { exact: true }).fill('Vikunja rehearsal');
        await page.getByRole('button', { name: 'Save project settings' }).click();
        await expect(page.getByRole('combobox', { name: 'Project', exact: true })).toHaveValue('vikunja-copy');
        await expect(page.getByRole('button', { name: 'Open Create a synthetic task' })).toHaveCount(0);
        await page.getByRole('button', { name: 'Edit project', exact: true }).click();
        await page.getByLabel('Project name', { exact: true }).fill('Vikunja review');
        await page.getByRole('button', { name: 'Save project settings' }).click();
        await expect(page.getByRole('combobox', { name: 'Project', exact: true }).locator('option:checked')).toHaveText('Vikunja review');
      }
    } finally {
      await new Promise((done) => { server.close(done); server.closeAllConnections(); });
      await workspace.close();
    }
  }
  const workspace = await readFile(file, 'utf8');
  expect(workspace).not.toMatch(/eyJ[A-Za-z0-9_-]+\.|Bearer|Controlled synthetic title mismatch|ux[\da-f]{18}/u);
});

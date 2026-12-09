import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const evidence = (name) => fileURLToPath(new URL(`../../examples/assisted-trace/evidence/${name}`, import.meta.url));

test('displays the real assisted Trace failure and same-contract recovery', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('labels-input').setInputFiles(evidence('labels.json'));
  await page.getByTestId('report-input').setInputFiles(['baseline', 'fault', 'recovery'].map((name) => evidence(`${name}.json`)));
  await expect(page.getByRole('status')).toHaveText('Imported 3 reports.');
  await expect(page.getByTestId('count-PASS')).toHaveText('2');
  await expect(page.getByTestId('count-FAIL')).toHaveText('1');
  await page.getByRole('region', { name: 'Run history' }).getByRole('button', { name: /Assisted meeting processing FAIL/u }).click();
  const detail = page.getByRole('region', { name: 'Assisted meeting processing' });
  await expect(detail.getByText('Completed', { exact: true })).toBeVisible();
  await expect(detail.getByText('0.1.0-alpha.4', { exact: true })).toBeVisible();
  await expect(detail.getByText('0.1.0-alpha.3', { exact: true })).toBeVisible();
  await expect(detail.getByRole('row', { name: /Saved meeting and artifacts/u })).toContainText('MISMATCH');
  await page.getByRole('button', { name: /Compare runs/u }).click();
  const saved = page.getByRole('row', { name: /Saved meeting and artifacts/u });
  await expect(saved.getByRole('cell').nth(1)).toContainText('MISMATCH');
  await expect(saved.getByRole('cell').nth(2)).toContainText('MATCH');
  if (process.env.USERX_DASHBOARD_SCREENSHOTS === '1') {
    await page.screenshot({ path: evidence('trace-recovery.png'), fullPage: true });
  }
});

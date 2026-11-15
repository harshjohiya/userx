import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const resultDir = resolve('test-results');
const currentReport = resolve(resultDir, 'baseline.json');
const freshReport = resolve(resultDir, `baseline-${randomUUID()}.json`);

mkdirSync(resultDir, { recursive: true });
rmSync(currentReport, { force: true });

const runner = spawnSync(process.execPath, [resolve('node_modules/@playwright/test/cli.js'), 'test'], {
  stdio: 'inherit',
  env: { ...process.env, BASELINE_REPORT_PATH: freshReport },
});
console.log(`Playwright exit: ${runner.status ?? runner.signal ?? runner.error?.message ?? 'unknown'}`);

if (runner.error || runner.status !== 1) {
  console.error('BASELINE VALIDATION FAILED: expected Playwright exit 1 for the three seeded business failures.');
  process.exitCode = 1;
} else if (!existsSync(freshReport)) {
  console.error('BASELINE VALIDATION FAILED: this run produced no JSON report.');
  process.exitCode = 1;
} else {
  const checker = spawnSync(process.execPath, [resolve('scripts/check-playwright-baseline.mjs'), freshReport], {
    stdio: 'inherit',
  });
  console.log(`Research checker exit: ${checker.status ?? checker.signal ?? checker.error?.message ?? 'unknown'}`);
  if (checker.error || checker.status !== 0) {
    console.error('BASELINE VALIDATION FAILED: the fresh report did not reproduce the declared matrix.');
    process.exitCode = 1;
  } else {
    copyFileSync(freshReport, currentReport);
    console.log('Fresh six-case baseline validated; test-results/baseline.json is available for checker tests.');
  }
}

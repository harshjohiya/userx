import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const artifacts = resolve('test-results');
mkdirSync(artifacts, { recursive: true });
const helperReport = resolve(artifacts, 'helper-experiment.json');
rmSync(helperReport, { force: true });

function run(title, args) {
  console.log(`\n=== ${title} ===`);
  const result = spawnSync(process.execPath, args.map(arg => arg.startsWith('FILE:') ? resolve(arg.slice(5)) : arg), { stdio: 'inherit' });
  if (result.error || result.status !== 0) {
    throw new Error(`${title} failed (exit ${result.status ?? result.signal ?? result.error?.message ?? 'unknown'})`);
  }
}
// The native runner exits 1 for seeded defects; its independent wrapper validates
// that exact result, and returns 0 only when a fresh, correct C report exists.
try {
  run('C: fresh native Playwright baseline', ['FILE:scripts/validate-playwright-baseline.mjs']);
  run('B: helper browser journeys', ['FILE:node_modules/@playwright/test/cli.js', 'test', '--config=playwright.helper.config.ts']);
  if (!existsSync(helperReport)) throw new Error('B report missing after current runner execution');
  run('Independent B/C evidence comparison', ['FILE:scripts/check-outcome-comparison.mjs']);
  console.log('Experiment B/C: verified. See protocol for scope and interpretation.');
} catch (error) {
  rmSync(helperReport, { force: true });
  console.error(`Experiment B/C FAILED: ${error.message}`);
  process.exitCode = 1;
}

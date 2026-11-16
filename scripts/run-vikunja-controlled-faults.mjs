import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

mkdirSync('test-results', { recursive: true });
const arms = [
  { name: 'C', grep: 'Fault C:', output: resolve('test-results/vikunja-fault-native.json'), code: 1 },
  { name: 'B', grep: 'Fault B:', output: resolve('test-results/vikunja-fault-helper.json'), code: 0 },
];
try {
  for (const arm of arms) {
    rmSync(arm.output, { force: true });
    const processResult = spawnSync(process.execPath, [
      resolve('node_modules/@playwright/test/cli.js'), 'test',
      '--config=playwright.vikunja.config.ts', '--grep', arm.grep,
    ], {
      stdio: 'inherit',
      env: { ...process.env, VIKUNJA_PILOT_REPORT: arm.output },
    });
    if (processResult.error || processResult.status !== arm.code || !existsSync(arm.output)) {
      throw new Error(`${arm.name}: expected runner exit ${arm.code}, got ${processResult.status ?? processResult.signal ?? processResult.error?.message}; report exists=${existsSync(arm.output)}`);
    }
  }
  const gate = spawnSync(process.execPath, [
    resolve('scripts/check-vikunja-controlled-faults.mjs'),
  ], { stdio: 'inherit' });
  if (gate.error || gate.status !== 0) throw new Error('Independent evidence checker rejected observed results');
  console.log('Controlled real-app fault validation passed; original positive pilot remains a separate check.');
} catch (error) {
  for (const arm of arms) rmSync(arm.output, { force: true });
  console.error('Controlled real-app fault validation FAILED:', error.message);
  process.exitCode = 1;
}

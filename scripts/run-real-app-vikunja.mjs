import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const out = resolve('test-results');
mkdirSync(out, { recursive: true });
const reports = [
  ['C', resolve(out, 'vikunja-native.json'), 'C: correct task outcome|C: required observer unavailable'],
  ['B', resolve(out, 'vikunja-helper.json'), 'B: correct task outcome|B: required observer unavailable'],
];
function run(label, args, env = process.env) {
  const x = spawnSync(process.execPath, args, { env, stdio: 'inherit' });
  if (x.error || x.status !== 0) throw new Error(`${label}: exit ${x.status ?? x.signal ?? x.error?.message}`);
}
try {
  for (const [arm, report, grep] of reports) {
    rmSync(report, { force: true });
    const args = [
      resolve('node_modules/@playwright/test/cli.js'),
      'test',
      '--config=playwright.vikunja.config.ts',
      '--grep', grep,
    ];
    const result = spawnSync(process.execPath, args, {
      stdio: 'inherit',
      env: { ...process.env, VIKUNJA_PILOT_REPORT: report },
    });
    if (result.error || result.status !== 0 || !existsSync(report)) {
      throw new Error(`${arm} browser journey failed/missing report (exit ${result.status ?? result.signal ?? result.error?.message})`);
    }
  }
  run('Evidence gate', [resolve('scripts/check-real-app-vikunja.mjs')]);
  console.log('Real-app Vikunja technical smoke accepted; no real-user measurements claimed.');
} catch (err) {
  for (const [, report] of reports) rmSync(report, { force: true });
  console.error('Real-app Vikunja technical smoke FAILED:', err.message);
  process.exitCode = 1;
}

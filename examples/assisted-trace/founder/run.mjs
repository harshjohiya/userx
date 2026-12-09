import { randomBytes, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const [phase, folder = 'assisted-local'] = process.argv.slice(2);
if (!['discovery', 'baseline', 'fault', 'recovery'].includes(phase) || !/^assisted-[a-z0-9-]+$/u.test(folder) ||
    !process.env.TRACE_FOUNDER_PYTHON) throw new Error('Choose a founder phase, a local assisted-… directory and the authorized fixture Python.');
const root = fileURLToPath(new URL('../../../', import.meta.url));
const child = spawnSync(process.execPath, [
  'node_modules/@playwright/test/cli.js', 'test', '--config', 'examples/assisted-trace/founder/playwright.config.mjs',
], { cwd: root, stdio: 'inherit', env: { ...process.env,
  TRACE_AUTHORING_PHASE: phase,
  TRACE_AUTHORING_DIR: `.artifacts/founder-evaluation/runtime/${folder}`,
  TRACE_FOUNDER_MODE: phase === 'discovery' ? 'baseline' : phase,
  TRACE_FOUNDER_RUN_ID: randomUUID(),
  TRACE_FOUNDER_PASSWORD: randomBytes(25).toString('base64url'),
  NO_PROXY: 'localhost,127.0.0.1',
} });
if (child.error) throw child.error;
process.exitCode = child.status ?? 1;

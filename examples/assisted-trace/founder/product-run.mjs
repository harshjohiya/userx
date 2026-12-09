import { randomBytes, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const [mode, folder = 'product-local'] = process.argv.slice(2);
if (!['baseline', 'fault', 'recovery', 'diagnostic'].includes(mode) || !/^product-[a-z0-9-]+$/u.test(folder) ||
    !process.env.TRACE_FOUNDER_PYTHON) throw new Error('Choose an isolated founder mode, a product run directory and fixture Python.');
const root = fileURLToPath(new URL('../../../', import.meta.url));
const child = spawnSync(process.execPath, [
  'node_modules/@playwright/test/cli.js', 'test', '--config', 'examples/assisted-trace/founder/product.config.mjs',
], { cwd: root, stdio: 'inherit', env: { ...process.env, TRACE_FOUNDER_MODE: mode, TRACE_FOUNDER_RUN_ID: randomUUID(),
  TRACE_FOUNDER_PASSWORD: randomBytes(25).toString('base64url'), USERX_PRODUCT_EVIDENCE: `.artifacts/founder-evaluation/runtime/${folder}`,
  NO_PROXY: 'localhost,127.0.0.1',
} });
if (child.error) throw child.error;
process.exitCode = child.status ?? 1;

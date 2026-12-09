import { spawn, spawnSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:net';
import { createInterface } from 'node:readline';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const mode = process.argv[2] ?? 'baseline';
if (!['baseline', 'fault', 'recovery', 'diagnostic'].includes(mode) || !process.env.TRACE_FOUNDER_PYTHON) {
  throw new Error('Choose an isolated Trace mode and set TRACE_FOUNDER_PYTHON.');
}
const privateRoot = new URL('../../../.artifacts/founder-evaluation/', import.meta.url);
const frontend = new URL('runtime/trace/frontend/', privateRoot);
const ready = new URL('../../../apps/local-dashboard/dist/index.html', import.meta.url);
await Promise.all([stat(ready), stat(new URL('trace_fixture.py', privateRoot)), stat(new URL('node_modules/vite/bin/vite.js', frontend))]);
const appPort = Number(process.env.USERX_PORT ?? 4179);
if (!Number.isInteger(appPort) || appPort < 1 || appPort > 65535 || [5173, 18771].includes(appPort)) throw new Error('INVALID_PORT');

function available(port, host) {
  return new Promise((resolve, reject) => {
    const check = createServer();
    check.once('error', reject);
    check.listen(port, host, () => check.close(resolve));
  });
}
await Promise.all([available(18771, '127.0.0.1'), available(5173, 'localhost'), available(appPort, '127.0.0.1')]);

const api = 'http://127.0.0.1:18771';
const env = { ...process.env, TRACE_FOUNDER_MODE: mode, TRACE_FOUNDER_API: api,
  TRACE_FOUNDER_RUN_ID: randomUUID(), TRACE_FOUNDER_PASSWORD: randomBytes(25).toString('base64url'),
  NO_PROXY: 'localhost,127.0.0.1', PYTHONDONTWRITEBYTECODE: '1', PYTHONUTF8: '1' };
const childEnv = { ...env, ANTHROPIC_API_KEY: '', USERX_ANTHROPIC_MODEL: '' };
const children = [];
let input;
let stopped = false;
function stop(code) {
  if (stopped) return;
  stopped = true;
  process.exitCode = code;
  input?.close();
  for (const child of children) {
    if (!child.pid || child.exitCode !== null || child.signalCode !== null) continue;
    if (process.platform === 'win32') {
      // The Windows Python venv launcher has a separate interpreter process.
      const result = spawnSync('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'],
        { stdio: 'ignore', windowsHide: true, timeout: 4000 });
      if (result.status !== 0) child.kill();
    } else child.kill();
  }
}
function start(binary, args, cwd, env) {
  const child = spawn(binary, args, { cwd: fileURLToPath(cwd), env, stdio: ['ignore', 'inherit', 'inherit'], windowsHide: true });
  children.push(child);
  child.on('error', () => stop(1));
  child.on('exit', (code) => stop(code ?? 1));
}
process.once('SIGINT', () => stop(0));
process.once('SIGTERM', () => stop(0));
if (process.stdin.isTTY) {
  input = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  input.once('line', () => stop(0));
  input.once('SIGINT', () => stop(0));
  process.stdout.write('Press Enter to stop UserX and the isolated Trace servers.\n');
}

async function waitFor(url) {
  const end = Date.now() + 45_000;
  while (!stopped && Date.now() < end) {
    try { if ((await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(1000) })).ok) return true; } catch { /* startup pending */ }
    await delay(250);
  }
  return false;
}

start(process.env.TRACE_FOUNDER_PYTHON, ['-m', 'uvicorn', 'fault:app', '--host', '127.0.0.1', '--port', '18771'],
  privateRoot, { ...childEnv, PYTHONPATH: fileURLToPath(new URL('.', import.meta.url)) });
start(process.execPath, ['node_modules/vite/bin/vite.js', '--host', 'localhost', '--port', '5173', '--strictPort'],
  frontend, { ...childEnv, VITE_API_URL: api, VITE_SUPABASE_URL: api, VITE_SUPABASE_ANON_KEY: 'loopback-test-client' });
if (!(await Promise.all([waitFor(`${api}/health`), waitFor('http://localhost:5173/')])).every(Boolean)) stop(1);
if (!stopped) start(process.execPath, ['packages/local-product/server.mjs'], new URL('../../../', import.meta.url),
  { ...env, USERX_PORT: String(appPort), USERX_FOUNDER_OBSERVER: mode === 'diagnostic' ? 'unavailable' : '' });

import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp } from 'node:fs/promises';
import { createServer } from 'node:net';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const source = resolve('.artifacts/pilot-chhoto');
const todoSource = resolve('.artifacts/generic-target');
const revision = (directory) => execFileSync('git', ['-C', directory, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
assert.equal(revision(source), 'e06a46f79499d3e7d3b5f4304b5a1ce28725faa5', 'Use the pinned Chhoto fixture.');
assert.equal(revision(todoSource), 'a34a1564e2d44b675b69dbaba05fcdb604f0db9a', 'Use the pinned Todo fixture.');
const importFixture = (path) => import(pathToFileURL(resolve(todoSource, path)).href);
const [{ createApp }, { createDatabase }, { preview }] = await Promise.all([
  importFixture('packages/server/dist/app.js'), importFixture('packages/server/dist/db.js'),
  importFixture('node_modules/vite/dist/node/index.js'),
]);
async function freePort() {
  const probe = createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const port = probe.address().port;
  await new Promise((done) => probe.close(done));
  return port;
}
const work = await mkdtemp(resolve('.artifacts/configuration-evaluation-'));
const password = randomUUID() + '!Aa7';
const port = await freePort();
const origin = 'http://127.0.0.1:' + port;
const dbPath = resolve(work, 'links.sqlite');
const chhoto = spawn(resolve(source, 'target/debug/chhoto-url.exe'), [], { cwd: source, stdio: 'ignore', windowsHide: true,
  env: { ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('CHHOTO_'))),
    CHHOTO_LISTEN_ADDRESS: '127.0.0.1', CHHOTO_LISTEN_PORT: String(port), CHHOTO_HEALTH_PORT: '0', CHHOTO_SITE_URL: origin,
    CHHOTO_PUBLIC_MODE: 'Enable', CHHOTO_DB_URL: dbPath, CHHOTO_PASSWORD: password } });
const todoDb = createDatabase(':memory:');
const todo = createApp(todoDb).listen(0, '127.0.0.1');
await once(todo, 'listening');
let frontend;
try {
  for (let retry = 0; ; retry++) {
    if (await fetch(origin + '/api/whoami').then((response) => response.ok, () => false)) break;
    if (retry === 80 || chhoto.exitCode !== null) throw Error('Chhoto test fixture did not start.');
    await delay(250);
  }
  assert.equal((await fetch(origin + '/api/all')).status, 401);
  const login = await fetch(origin + '/api/login', { method: 'POST', redirect: 'error', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password, remember: true }) });
  assert.equal(login.status, 200);
  const name = 'chhoto-url-auth';
  const pair = login.headers.getSetCookie().find((header) => header.startsWith(name + '=')).split(';', 1)[0];
  const observer = JSON.stringify({ origin, name, value: pair.slice(name.length + 1) });
  assert.equal((await fetch(origin + '/api/all', { headers: { Cookie: pair } })).status, 200);
  process.env.VITE_API_PROXY = 'http://127.0.0.1:' + todo.address().port;
  frontend = await preview({ root: resolve(todoSource, 'packages/web'),
    preview: { host: '127.0.0.1', port: await freePort(), strictPort: true } });
  const todoOrigin = 'http://127.0.0.1:' + frontend.httpServer.address().port + '/';
  const args = process.argv.slice(2);
  const child = spawn(process.execPath, ['node_modules/@playwright/test/cli.js', 'test', '--config=playwright.dashboard.config.mjs',
    'configuration-assistant.spec.mjs', ...args], {
    env: { ...process.env, USERX_DASHBOARD_TEST_PORT: String(await freePort()), USERX_CONFIG_CHHOTO_URL: origin + '/',
      USERX_CONFIG_TODO_URL: todoOrigin, USERX_CONFIG_BASELINE: resolve('.artifacts/onboarding-baseline-2f6c33f'),
      USERX_CONFIG_METRICS: work, USERX_DISCOVERY_CHHOTO_OBSERVER: observer },
    windowsHide: true, stdio: 'inherit',
  });
  process.exitCode = (await once(child, 'exit'))[0] ?? 1;
  console.log('Measurement directory', work);
  if (!process.exitCode && !args.length) {
    const db = new DatabaseSync(dbPath, { readOnly: true });
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM urls').get().count, 2);
    db.close();
    assert.equal(todoDb.prepare('SELECT COUNT(*) AS count FROM todos').get().count, 2);
    assert.equal((await fetch(origin + '/api/all')).status, 401);
    console.log('Exactly two synthetic records per isolated target and the public Chhoto observer request is denied.');
  }
} finally {
  chhoto.kill();
  await frontend?.close();
  todo.closeAllConnections();
  await new Promise((done) => todo.close(done));
  todoDb.close();
}

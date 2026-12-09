import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('./userx.mjs', import.meta.url));
const run = (cwd, ...args) => spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8', timeout: 8000 });
const readReport = (result, status) => {
  assert.equal(result.status, status, result.stderr || result.error?.message);
  assert.equal(result.stderr, '');
  return JSON.parse(result.stdout);
};

async function fixture(t, module, entries = [{ id: 'verify-fixture', module: './fixture.mjs' }]) {
  const directory = await mkdtemp(join(tmpdir(), 'userx-cli-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  await writeFile(join(directory, 'userx.config.json'), JSON.stringify({ schemaVersion: 1, workflows: entries }));
  await writeFile(join(directory, 'fixture.mjs'), module);
  return directory;
}

const definition = (observe, journey = 'async () => true', overrides = '') => `export default {
  expected: [{ id: 'SENSITIVE_OBSERVER_NAME', role: 'saved', count: 1 }],
  timeouts: { journeyMs: 1000, observerMs: 1000 },
  journey: ${journey}, observers: [{ id: 'SENSITIVE_OBSERVER_NAME', observe: ${observe} }], ${overrides}
};`;
const observed = `(value) => ({ status: 'ok', records: value ? [{ hidden: 'SENSITIVE_RECORD' }] : [],
  authorized: true, independentOfAction: true, scoped: true, fresh: true, complete: true })`;

test('help and CLI version work without a registry, and invalid arguments stay redacted', () => {
  assert.match(run(undefined, '--help').stdout, /userx.*run <workflow-id>/);
  assert.match(run(undefined, '--version').stdout, /^\d+\.\d+\.\d+-alpha\.\d+\n$/);
  for (const args of [[], ['--help', 'foo'], ['--config'], ['run'], ['list', 'foo'], ['run', 'SECRET-ARG']]) {
    const result = run(undefined, ...args);
    assert.equal(result.status, 3);
    assert.equal(result.stderr, 'userx: ARGUMENTS_INVALID\n');
  }
});

test('list returns only registered IDs without importing code', async (t) => {
  const cwd = await fixture(t, `throw Error('SENSITIVE_MODULE_CONTENT')`);
  await writeFile(join(cwd, 'custom.json'), '\uFEFF' + JSON.stringify({ schemaVersion: 1,
    workflows: [{ id: 'verify-fixture', module: './fixture.mjs' }] }));
  assert.deepEqual(readReport(run(cwd, '--config', 'custom.json', 'list'), 0),
    { schemaVersion: 1, workflows: ['verify-fixture'] });
  assert.equal(run(cwd, 'run', 'not-listed').stderr, 'userx: WORKFLOW_UNKNOWN\n');
  const imported = run(cwd, 'run', 'verify-fixture');
  assert.equal(imported.status, 3);
  assert.equal(imported.stderr, 'userx: MODULE_UNREADABLE\n');
});

test('reports are versioned and redact fields, records, source labels and exceptions', async (t) => {
  const cwd = await fixture(t, definition(observed));
  const pass = run(cwd, 'run', 'verify-fixture');
  assert.deepEqual(readReport(pass, 0), { schemaVersion: 1, workflowId: 'verify-fixture', configuration: 'VALID',
    journey: 'COMPLETED', collection: [{ ref: 'source-1', status: 'COLLECTED' }],
    decision: { verdict: 'PASS', journey: 'EXECUTED', reason: 'ALL_REQUIRED_EVIDENCE_MATCHED', source: null,
      assessments: [{ ref: 'source-1', role: 'saved', check: 'MATCH', reason: 'SOURCE_MATCHED' }] } });
  assert.doesNotMatch(pass.stdout, /SENSITIVE_/);
  await writeFile(join(cwd, 'fixture.mjs'), definition(observed, 'async () => false'));
  const failure = readReport(run(cwd, 'run', 'verify-fixture'), 1);
  assert.equal(failure.decision.reason, 'SOURCE_COUNT_MISMATCH');
  await writeFile(join(cwd, 'fixture.mjs'), definition(`() => { throw Error('SENSITIVE_ERROR'); }`));
  const unavailable = readReport(run(cwd, 'run', 'verify-fixture'), 2);
  assert.equal(unavailable.decision.verdict, 'INCONCLUSIVE');
  assert.equal(unavailable.collection[0].status, 'ERROR');
  assert.doesNotMatch(JSON.stringify(unavailable), /SENSITIVE_/);
});

test('missing registrations and malformed SDK options stop before the journey', async (t) => {
  const mutate = `async () => { const { writeFileSync } = await import('node:fs'); writeFileSync('mutated', 'yes'); }`;
  const cwd = await fixture(t, definition(observed, mutate, 'observers: []'));
  const missing = run(cwd, 'run', 'verify-fixture');
  assert.equal(missing.status, 3);
  assert.equal(missing.stderr, 'userx: OBSERVER_MISSING\n');
  for (const [overrides, error] of [
    ['timeouts: { journeyMs: 0, observerMs: 100 }', 'INVALID_EXECUTION'],
    [`observers: [{ id: 'SENSITIVE_OBSERVER_NAME', observe: ${observed} }, { id: 'extra', observe: () => null }]`, 'INVALID_OBSERVERS'],
    [`expected: [{ id: 'SENSITIVE_OBSERVER_NAME', role: 'saved', count: -1 }]`, 'INVALID_CONTRACT'],
  ]) {
    await writeFile(join(cwd, 'fixture.mjs'), definition(observed, mutate, overrides));
    const invalid = readReport(run(cwd, 'run', 'verify-fixture'), 3);
    assert.equal(invalid.configuration, error);
    assert.equal(invalid.journey, 'NOT_RUN');
  }
  const { existsSync } = await import('node:fs');
  assert(!existsSync(join(cwd, 'mutated')));
});

test('an approved journey cannot run with a different workflow or report contract revision', async (t) => {
  const mutate = `async () => { const { writeFileSync } = await import('node:fs'); writeFileSync('mutated', 'yes'); }`;
  const cwd = await fixture(t, definition(observed, mutate,
    "approvedIdentity: { workflowId: 'verify-fixture', contractRevision: 'r2' }"),
  [{ id: 'verify-fixture', module: './fixture.mjs', contractRevision: 'r1' }]);
  const mismatched = run(cwd, 'run', 'verify-fixture', '--report', 'report.json');
  assert.equal(mismatched.status, 3);
  assert.equal(mismatched.stdout, '');
  assert.equal(mismatched.stderr, 'userx: APPROVAL_IDENTITY_MISMATCH\n');
  await assert.rejects(readFile(join(cwd, 'mutated')), { code: 'ENOENT' });
  await assert.rejects(readFile(join(cwd, 'report.json')), { code: 'ENOENT' });
});

test('registry rejects malformed JSON, duplicate IDs, remote URLs and paths outside the registry', async (t) => {
  const cwd = await fixture(t, 'throw Error("should not run")');
  assert.equal(run(cwd, '--config', 'https://example.invalid/userx.config.json', 'list').stderr, 'userx: REGISTRY_INVALID\n');
  assert.equal(run(cwd, '--config', '\\\\server\\share\\userx.config.json', 'list').stderr, 'userx: REGISTRY_INVALID\n');
  await writeFile(join(cwd, 'userx.config.json'), '{NO');
  assert.equal(run(cwd, 'list').stderr, 'userx: REGISTRY_UNREADABLE\n');
  for (const [modules, code] of [
    [['./fixture.mjs', './fixture.mjs'], 'REGISTRY_INVALID'],
    [['https://example.invalid/secret.mjs'], 'REGISTRY_INVALID'],
    [['./../outside.mjs'], 'MODULE_OUTSIDE_REGISTRY'],
  ]) {
    await writeFile(join(cwd, 'userx.config.json'), JSON.stringify({ schemaVersion: 1,
      workflows: modules.map((module) => ({ id: 'verify-fixture', module })) }));
    const result = run(cwd, 'run', 'verify-fixture');
    assert.equal(result.status, 3);
    assert.equal(result.stderr, `userx: ${code}\n`);
  }
});

test('a directory link cannot load a module outside the registry', async (t) => {
  const cwd = await fixture(t, '', [{ id: 'verify-fixture', module: './link/fixture.mjs' }]);
  const outside = await fixture(t, `throw Error('SENSITIVE_ESCAPE')`);
  await symlink(outside, join(cwd, 'link'), 'junction');
  const result = run(cwd, 'run', 'verify-fixture');
  assert.equal(result.status, 3);
  assert.equal(result.stderr, 'userx: MODULE_OUTSIDE_REGISTRY\n');
});

test('SIGINT handling aborts the journey and emits an inconclusive report', async (t) => {
  const cwd = await fixture(t, definition(observed, `(signal) => new Promise((resolve) => {
    signal.addEventListener('abort', () => resolve(true), { once: true });
    setImmediate(() => process.emit('SIGINT'));
  })`));
  const result = readReport(run(cwd, 'run', 'verify-fixture'), 2);
  assert.equal(result.journey, 'CANCELLED');
  assert.deepEqual(result.collection, [{ ref: 'source-1', status: 'NOT_RUN' }]);
  assert.equal(result.decision.journey, 'UNTESTED');
});

test('--report saves distinct CLI and SDK versions without changing stdout or the exit code', async (t) => {
  const cwd = await fixture(t, definition(observed, 'async () => false'));
  const result = readReport(run(cwd, 'run', 'verify-fixture', '--report', 'report.json'), 1);
  const { metadata, ...saved } = JSON.parse(await readFile(join(cwd, 'report.json'), 'utf8'));
  assert.deepEqual(saved, result);
  assert.match(metadata.runId, /^[0-9a-f-]{36}$/u);
  assert.equal(new Date(metadata.recordedAt).toISOString(), metadata.recordedAt);
  assert.equal(metadata.cliVersion, run(cwd, '--version').stdout.trim());
  const sdk = JSON.parse(await readFile(new URL('../outcome-core/package.json', import.meta.url), 'utf8'));
  assert.equal(metadata.sdkVersion, sdk.version);
  assert.doesNotMatch(JSON.stringify(saved), /SENSITIVE_/);
});

test('an existing report is preserved and blocks the journey', async (t) => {
  const cwd = await fixture(t, definition(observed,
    `async () => { const { writeFileSync } = await import('node:fs'); writeFileSync('mutation', 'yes'); }`));
  await writeFile(join(cwd, 'report.json'), 'original report');
  const result = run(cwd, 'run', 'verify-fixture', '--report', 'report.json');
  assert.equal(result.status, 3);
  assert.equal(result.stderr, 'userx: REPORT_UNWRITABLE\n');
  assert.equal(await readFile(join(cwd, 'report.json'), 'utf8'), 'original report');
  await assert.rejects(readFile(join(cwd, 'mutation')), { code: 'ENOENT' });
});

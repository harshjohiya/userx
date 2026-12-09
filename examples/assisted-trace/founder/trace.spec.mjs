import { spawn } from 'node:child_process';
import { mkdir, readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import fixture from '../fixture.mjs';
import { cliVersion } from '../../../packages/cli/report.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const phase = process.env.TRACE_AUTHORING_PHASE;
const evidence = process.env.TRACE_AUTHORING_DIR;
const session = 'examples/assisted-trace/session.json';
const report = (name) => `${evidence}/${name}.json`;
const read = async (name) => JSON.parse((await readFile(new URL('../../../' + name, import.meta.url), 'utf8')).replace(/^\uFEFF/u, ''));

function terminal(args, confirmation) {
  return new Promise((resolve, reject) => {
    const env = { ...process.env, USERX_TRACE_APPROVAL: `${root}${report('approval')}` };
    delete env.FORCE_COLOR;
    const child = spawn(process.execPath, ['packages/cli/userx.mjs', ...args], {
      cwd: root, env, stdio: ['pipe', 'pipe', 'pipe'], signal: AbortSignal.timeout(75_000),
    });
    child.stdin.end(confirmation);
    const stdout = [];
    const stderr = [];
    child.stdout.on('data', (buf) => stdout.push(buf));
    child.stderr.on('data', (buf) => stderr.push(buf));
    child.on('error', reject);
    child.on('close', (code) => resolve({ code, stdout: Buffer.concat(stdout).toString(), stderr: Buffer.concat(stderr).toString() }));
  });
}

test('Trace objective, approved CLI journey and native Playwright comparison', async ({ browser }) => {
  await mkdir(new URL('../../../' + evidence + '/', import.meta.url), { recursive: true });
  if (phase === 'discovery') {
    const found = await terminal(['propose', session, report('candidate')]);
    expect(found.stderr).toBe('');
    expect(found.code).toBe(0);
    const { discovered, candidate } = JSON.parse(found.stdout);
    expect(discovered.controls).toContainEqual({ kind: 'file', id: 'meeting-upload' });
    expect(candidate.steps.map(({ action }) => action)).toEqual(['navigate', 'attach']);
    expect(candidate.expected).toEqual([]);
    return;
  }
  if (phase === 'baseline') {
    // This scripted reproduction uses the checked-in review. Manual review uses the interactive CLI.
    expect(await read(report('reviewed'))).toEqual(await read('examples/assisted-trace/evidence/reviewed.json'));
    const approval = await terminal(['approve', session, report('reviewed'), report('approval')], 'approve assisted-meeting-processing r1\n');
    expect(approval.code, approval.stderr).toBe(0);
  }
  const result = await terminal(['--config', 'examples/assisted-trace/registry.json', 'run', 'assisted-meeting-processing',
    '--report', report(phase)]);
  expect(result.stderr).toBe('');
  const saved = await read(report(phase));
  const { metadata, ...stdoutReport } = saved;
  expect(JSON.parse(result.stdout)).toEqual(stdoutReport);
  expect(saved.journey, JSON.stringify(saved)).toBe('COMPLETED');
  expect(result.code, JSON.stringify(saved)).toBe(phase === 'fault' ? 1 : 0);
  expect(metadata).toMatchObject({ cliVersion, sdkVersion: '0.1.0-alpha.3', contractRevision: 'r1' });
  expect(saved.decision.assessments.map(({ check }) => check)).toEqual(['MATCH', phase === 'fault' ? 'MISMATCH' : 'MATCH']);
  if (phase === 'fault') expect(saved.decision).toMatchObject({ source: 'source-2', reason: 'SOURCE_FIELD_MISMATCH' });
  expect(JSON.stringify(saved)).not.toMatch(/meeting_[\da-f]{8}|founder\+|Controlled synthetic wrong summary/u);

  const directory = new URL(`../../../.artifacts/founder-evaluation/runtime/storage/${phase}-${process.env.TRACE_FOUNDER_RUN_ID}/extractions/`, import.meta.url);
  const files = await readdir(directory);
  expect(files).toHaveLength(1);
  const actual = JSON.parse(await readFile(new URL(files[0], directory), 'utf8'));
  expect(actual.summary).toBe(phase === 'fault' ? 'Controlled synthetic wrong summary.' : 'Synthetic release review.');

  const seed = await fixture.setup('execution', AbortSignal.timeout(8_000));
  const context = await browser.newContext({ storageState: seed.storageState, serviceWorkers: 'block' });
  try {
    await context.route('**/*', (route) => ['http://localhost:5173', 'http://127.0.0.1:18771'].includes(new URL(route.request().url()).origin)
      ? route.continue() : route.abort());
    const page = await context.newPage();
    await page.goto('http://localhost:5173/dashboard');
    await page.locator('#meeting-upload').setInputFiles(seed.assets['sample-audio']);
    await page.getByRole('button', { name: 'Process with Trace', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Processing complete', exact: true })).toBeVisible({ timeout: 25_000 });
    const ui = await fixture.ui['meeting-list'](page);
    const state = await fixture.saved['saved-meeting'](seed, AbortSignal.timeout(8_000));
    for (const observation of [ui, state]) {
      expect(observation).toMatchObject({ status: 'ok', authorized: true, scoped: true, fresh: true, complete: true, independentOfAction: true });
      expect(observation.records).toHaveLength(1);
    }
    expect(ui.records[0].title).toBe('Founder fixture meeting');
    expect(state.records[0]).toEqual({ title: 'Founder fixture meeting', extraction: true, transcript: true, ownership: true,
      summary: phase !== 'fault' });
    expect(saved.decision.verdict).toBe(state.records[0].summary ? 'PASS' : 'FAIL');
  } finally {
    await context.close();
  }
});

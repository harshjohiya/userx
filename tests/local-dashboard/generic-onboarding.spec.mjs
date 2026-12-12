import { test, expect } from '@playwright/test';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { baselineTasksProject } from '../../examples/local-projects/baseline-tasks.mjs';
import { buildRegistry } from '../../packages/local-product/registry.mjs';
import { localServer } from '../../packages/local-product/server.mjs';
import { openWorkspace } from '../../packages/local-product/workspace.mjs';

const target = process.env.USERX_GENERIC_TARGET;
const live = process.env.USERX_GENERIC_LIVE === '1';
const evidence = process.env.USERX_GENERIC_EVIDENCE;
const dist = new URL('../../apps/local-dashboard/dist/', import.meta.url);
test('registers an unmodified Todo app, approves a Codex journey and shares only archived evidence', async ({ page, browser }) => {
  test.skip(!target, 'Start the isolated upstream Todo application to run this evaluation.');
  test.setTimeout(live ? 320_000 : 100_000);
  expect(new URL(target).hostname).toBe('127.0.0.1');
  const work = await mkdtemp(resolve('.artifacts', 'generic-workspace-'));
  const workspaceFile = join(work, 'workspace.json');
  let workspace = await openWorkspace(workspaceFile);
  const projectId = 'unfamiliar-todo';
  const token = randomBytes(32).toString('hex');
  const profiles = buildRegistry([baselineTasksProject()]);
  let server, dashboard, env, client;
  const start = async () => {
    server = localServer({ profiles, workspace, dist, external: { token, projects: ['baseline-tasks'] } });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    env = { USERX_PORT: String(server.address().port), USERX_EXTERNAL_TOKEN: token };
    dashboard = 'http://127.0.0.1:' + env.USERX_PORT;
    client = new Client({ name: 'generic-evaluation', version: '1' });
    await client.connect(new StdioClientTransport({ command: process.execPath,
      args: ['packages/mcp-server/server.ts'], env }));
  };
  const stop = async () => {
    await client?.close();
    if (server?.listening) { server.closeAllConnections(); await new Promise((done) => server.close(done)); }
    await server?.userxSettled();
    await workspace.close();
  };
  const call = async (name, args, error) => {
    const result = await client.callTool({ name, arguments: { projectId, ...args } });
    if (error) { expect(result.isError).toBe(true); expect(result.content[0].text).toBe(error); return null; }
    expect(result.isError ?? false, JSON.stringify(result.content)).toBe(false);
    return result.structuredContent;
  };
  const synthetic = 'UserX generic task ' + randomUUID().slice(0, 8);
  const nativeMarker = 'Native Playwright task ' + randomUUID().slice(0, 8);
  const todoEndpoint = new URL('/api/todos', target);
  const openShot = async (name) => { if (evidence) { await mkdir(evidence, { recursive: true }); await page.screenshot({
    path: resolve(evidence, name + '.png'), fullPage: true }); } };
  try {
    const onboardingStart = performance.now();
    await start();
    await page.goto(dashboard);
    await page.getByRole('button', { name: 'Connect application' }).click();
    await page.getByText('Advanced discovery settings', { exact: true }).click();
    await page.getByLabel('Application ID').fill(projectId);
    await page.getByLabel('Application name').fill('Unfamiliar Todo');
    await page.getByLabel('Authorized URL').fill(target);
    await page.getByLabel('Testing objective').fill('Find the task form and propose adding one synthetic task, then verify that it is saved.');
    await page.getByLabel('I authorize these reads', { exact: false }).check();
    await page.getByRole('button', { name: 'Create discovery project' }).click();
    const wizard = page.getByRole('region', { name: 'Application onboarding' });
    await wizard.getByText('Advanced discovery boundaries', { exact: true }).click();
    await wizard.getByRole('button', { name: 'Discover with these read boundaries' }).click();
    await expect(wizard.getByRole('heading', { name: 'Discovery proposals' })).toBeVisible();
    const staticResources = await wizard.locator('code').allTextContents();
    const approved = staticResources.filter((value) => /^(script|stylesheet) \/assets\//u.test(value)).map((value) => value.split(' ')[1]);
    expect(approved.length).toBeGreaterThanOrEqual(2);
    await wizard.getByLabel('Discovery resource paths').fill(approved.join('\n'));
    await wizard.getByLabel('Render scripts from the exact reviewed paths').check();
    await wizard.getByRole('button', { name: 'Discover with these read boundaries' }).click();
    await expect(wizard.getByText('fetch /api/todos', { exact: true })).toBeVisible();
    await wizard.getByLabel('Discovery resource paths').fill([...approved, '/api/todos'].join('\n'));
    await wizard.getByRole('button', { name: 'Discover with these read boundaries' }).click();
    await wizard.getByRole('button', { name: 'Configure manually' }).click();
    await expect(wizard.getByRole('combobox', { name: 'Permission for Active', exact: true })).toBeVisible();
    await wizard.getByRole('combobox', { name: 'Permission for Active', exact: true }).selectOption('read');
    await wizard.getByRole('combobox', { name: 'Permission for Add', exact: true }).selectOption('mutation');
    await wizard.getByLabel('Goal control').selectOption({ label: 'Add (/)' });
    await wizard.getByLabel('Enable the local MCP connection for this application').check();
    for (const route of [...staticResources.filter((value) => /^(script|stylesheet) \/assets\//u.test(value)), 'fetch /api/todos']) {
      await wizard.getByLabel('Approve ' + route, { exact: true }).check();
    }
    await wizard.getByLabel('Approved POST path').fill('/api/todos');
    await wizard.getByLabel('Synthetic input for What needs to be done?').fill(synthetic);
    await wizard.getByLabel('Visible result selector').fill('.todo-item__title');
    await wizard.getByLabel('Exact visible text').fill(synthetic);
    await wizard.getByLabel('Read-only API path').fill('/api/todos');
    await wizard.getByLabel('Synthetic marker field').fill('title');
    await wizard.getByLabel('Synthetic marker value').fill(synthetic);
    await wizard.getByLabel('Field comparisons').fill('completed=false');
    await wizard.getByLabel('This explicitly authorized read', { exact: false }).check();
    await wizard.getByLabel('This is an authorized, isolated application', { exact: false }).check();
    await wizard.getByRole('button', { name: 'Test observer connection' }).click();
    await expect(wizard.getByRole('status')).toContainText('Observer connected');
    await wizard.getByRole('button', { name: 'Review application configuration' }).click();
    await expect(wizard.getByRole('heading', { name: 'Review revision 1' })).toBeVisible();
    await openShot('application-permission-review');
    await wizard.getByRole('button', { name: 'Approve and save application' }).click();
    await expect(page.getByRole('heading', { name: 'Adaptive exploration' })).toBeVisible();
    const onboardingMs = Math.round(performance.now() - onboardingStart);
    expect(workspace.read(projectId).registrations[0].revision).toBe(1);
    await page.getByRole('button', { name: 'Preview exploration context' }).click();
    await page.getByRole('button', { name: 'Share reviewed exploration context' }).click();
    const instructions = page.getByText(/Ask Codex to explore using project/u);
    await expect(instructions).toBeVisible();
    const reviewId = (await instructions.locator('code').allTextContents()).at(-1);
    let candidateId, sessionId, toolUsage;
    if (live) {
      const entry = resolve('packages/mcp-server/server.ts');
      const approvals = ['start_exploration', 'propose_exploration_action', 'create_exploration_candidate']
        .map((name) => name + '={approval_mode="approve"}').join(',');
      const config = `mcp_servers.userx={command=${JSON.stringify(process.execPath)},args=[${JSON.stringify(entry)}],env_vars=["USERX_EXTERNAL_TOKEN","USERX_PORT"],required=true,tools={${approvals}}}`;
      const prompt = `Use only UserX MCP tools. Start exploration on project ${projectId} using review ID ${reviewId}. Act as a first-time user. First try the reviewed Active list filter when visible. Inspect its resulting observation, then propose adding one task using the permitted action and current revision. Create an exploration candidate with the proposed mutation reference. No shell or filesystem. Do not execute the mutation.`;
      const child = spawn(process.env.USERX_CODEX_BIN ?? 'codex', ['exec', '--json', '--ephemeral', '--ignore-user-config', '--sandbox', 'read-only',
        '--skip-git-repo-check', '-c', config, prompt], { env: { ...process.env, ...env }, signal: AbortSignal.timeout(200_000),
        stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
      const exited = once(child, 'close');
      let output = '';
      child.stdout.on('data', (chunk) => { output += chunk; });
      child.stderr.resume();
      expect((await exited)[0]).toBe(0);
      const items = output.trim().split(/\r?\n/u).map((line) => JSON.parse(line))
        .filter(({ type }) => type === 'item.completed').map(({ item }) => item);
      expect(items.some(({ type, server }) => type === 'command_execution' || type === 'mcp_tool_call' && server !== 'userx')).toBe(false);
      const calls = items.filter((item) => item.type === 'mcp_tool_call');
      const result = (name) => {
        const response = calls.find(({ tool }) => tool === name)?.result;
        return response?.structured_content ?? response?.structuredContent ?? JSON.parse(response?.content?.[0]?.text ?? '{}');
      };
      candidateId = result('create_exploration_candidate').candidateId;
      sessionId = result('start_exploration').sessionId;
      toolUsage = calls.map(({ tool, status, error }) => ({ tool, success: status === 'completed' && !error }));
      expect(candidateId, JSON.stringify(toolUsage)).toBeTruthy();
    } else {
      const first = await call('start_exploration', { reviewId });
      sessionId = first.sessionId;
      const active = first.current.actions.find(({ label }) => label === 'Active');
      expect(active, JSON.stringify(first)).toBeTruthy();
      const filtered = await call('propose_exploration_action', { sessionId, revision: first.current.revision, actionRef: active.ref });
      const add = filtered.current.actions.find(({ label }) => label === 'Add');
      expect(add, JSON.stringify(filtered)).toBeTruthy();
      const proposed = await call('propose_exploration_action', { sessionId, revision: filtered.current.revision, actionRef: add.ref });
      ({ candidateId } = await call('create_exploration_candidate', { sessionId, revision: proposed.current.revision, mutationRef: add.ref }));
      toolUsage = ['start_exploration', 'propose_exploration_action', 'propose_exploration_action', 'create_exploration_candidate'];
    }
    expect((await call('get_execution_status', { candidateId })).latest).toBeNull();
    expect((await (await fetch(todoEndpoint)).json()).filter(({ title }) => title === synthetic)).toHaveLength(0);
    const exploration = await call('get_exploration_timeline', { sessionId });
    expect(exploration.timeline.some(({ action, outcome }) => action?.label === 'Active' && outcome === 'EXECUTED')).toBe(true);
    await openShot('adaptive-todo-exploration');
    await page.getByRole('button', { name: 'Review adaptive candidate' }).click();
    await page.getByRole('button', { name: 'Use configured evidence' }).click();
    await page.getByRole('checkbox', { name: /I resolved the draft requirements/u }).check();
    await page.getByRole('button', { name: 'Prepare approval', exact: true }).click();
    await page.getByRole('checkbox', { name: /I approve these actions/u }).check();
    const runStart = performance.now();
    await page.getByRole('button', { name: 'Approve and execute' }).click();
    await expect.poll(async () => (await call('get_execution_status', { candidateId })).candidate.state, { timeout: 20_000 }).toBe('COMPLETED');
    const result = await call('get_findings_report', { candidateId });
    const executeMs = Math.round(performance.now() - runStart);
    expect(result.report.verdict, JSON.stringify(result)).toBe('PASS');
    expect(result.report.assessments.map(({ status }) => status)).toEqual(['MATCH', 'MATCH']);
    await call('get_exploration_history', { candidateId }, 'HISTORY_REVIEW_REQUIRED');
    await page.getByRole('button', { name: 'Share historical evidence with agent' }).click();
    await expect(page.getByRole('button', { name: 'Revoke historical evidence sharing' })).toBeVisible();
    await openShot('approved-verdict-and-history');
    await stop();
    workspace = await openWorkspace(workspaceFile);
    await start();
    await call('observe_exploration', { sessionId }, 'EXPLORATION_NOT_FOUND');
    const historical = await call('get_exploration_history', { runId: result.report.runId });
    expect(historical.candidateId).toBe(candidateId);
    expect(historical.sessionId).toBe(sessionId);
    expect(historical.observations.every((entry) => !Object.hasOwn(entry, 'actions'))).toBe(true);
    expect(historical.timeline.some(({ action }) => action?.label === 'Active')).toBe(true);

    const native = await browser.newContext();
    const nativePage = await native.newPage();
    const nativeStart = performance.now();
    try {
      expect((await (await native.request.get(todoEndpoint.href)).json()).filter(({ title }) => title === nativeMarker)).toHaveLength(0);
      await nativePage.goto(target);
      await nativePage.getByRole('button', { name: 'Active', exact: true }).click();
      await nativePage.getByRole('textbox', { name: 'What needs to be done?' }).fill(nativeMarker);
      const request = nativePage.waitForResponse((response) => response.url() === todoEndpoint.href && response.request().method() === 'POST');
      await nativePage.getByRole('button', { name: 'Add', exact: true }).click();
      expect((await request).status()).toBe(201);
      await nativePage.reload();
      await expect(nativePage.getByText(nativeMarker, { exact: true })).toHaveCount(1);
      expect((await (await native.request.get(todoEndpoint.href)).json()).filter(({ title }) => title === nativeMarker))
        .toEqual([expect.objectContaining({ title: nativeMarker, completed: false })]);
    } finally { await native.close(); }
    if (evidence) await writeFile(resolve(evidence, 'unfamiliar-application.json'), JSON.stringify({ targetRevision: 'a34a1564e2d44b675b69dbaba05fcdb604f0db9a',
      agent: live ? 'live Codex' : 'scripted MCP', onboardingMs, discoveryPasses: 3, humanReviewGates: ['discovery on isolated app',
        'approve app configuration', 'release MCP context', 'approve one execution', 'share historical evidence'],
      reviewedReadRoutes: approved.length + 1, toolUsage, executeMs, result, historical,
      native: { elapsedMs: Math.round(performance.now() - nativeStart), checks: 'exact refreshed count, independent saved count, completed=false' },
    }, null, 2) + '\n');
  } finally { await stop(); await rm(work, { recursive: true, force: true }); }
});

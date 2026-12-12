import { test, expect } from '@playwright/test';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { baselineTasksProject } from '../../examples/local-projects/baseline-tasks.mjs';
import { buildRegistry } from '../../packages/local-product/registry.mjs';
import { localServer } from '../../packages/local-product/server.mjs';
import { openWorkspace } from '../../packages/local-product/workspace.mjs';

test('onboards an unmodified Notes app and reviews controls discovered after a modal opens', async ({ page, browser }) => {
  const target = process.env.USERX_PILOT_NOTES_URL;
  const output = process.env.USERX_PILOT_EVIDENCE;
  test.skip(!target, 'Start the isolated upstream Notes application to run the pilot control.');
  test.setTimeout(150_000);
  expect(new URL(target).hostname).toBe('127.0.0.1');
  const projectId = 'pilot-notes';
  const token = randomBytes(32).toString('hex');
  const directory = await mkdtemp(resolve('.artifacts', 'pilot-workspace-'));
  const workspace = await openWorkspace(join(directory, 'workspace.json'));
  const server = localServer({ profiles: buildRegistry([baselineTasksProject()]), workspace,
    dist: new URL('../../apps/local-dashboard/dist/', import.meta.url), external: { token, projects: ['baseline-tasks'] } });
  const client = new Client({ name: 'pilot-notes-control', version: '1' });
  const mark = () => performance.now();
  const elapsed = (start) => Math.round(mark() - start);
  const toolUsage = [];
  const shot = async (name) => { if (output) { await mkdir(output, { recursive: true }); await page.screenshot({
    path: resolve(output, name + '.png'), fullPage: true }); } };
  const endpoint = new URL('/api/notes', target);
  const newNote = '+ New Note';
  const title = 'Pilot note ' + randomUUID().slice(0, 8);
  const body = 'Synthetic note created for the onboarding control';
  const call = async (name, args) => {
    const result = await client.callTool({ name, arguments: { projectId, ...args } });
    toolUsage.push({ name, success: !result.isError });
    expect(result.isError ?? false, JSON.stringify(result.content)).toBe(false);
    return result.structuredContent;
  };
  const selectEvidence = async (panel) => {
    await panel.getByLabel('Visible result selector').fill('.td-title');
    await panel.getByLabel('Exact visible text').fill(title);
    await panel.getByLabel('Read-only API path').fill('/api/notes');
    await panel.getByLabel('Synthetic marker field').fill('title');
    await panel.getByLabel('Synthetic marker value').fill(title);
    await panel.getByLabel('Field comparisons').fill('priority="medium"');
    await panel.getByLabel('This explicitly authorized read', { exact: false }).check();
  };
  const approve = async (panel, revision) => {
    await panel.getByLabel('This is an authorized, isolated application', { exact: false }).check();
    await panel.getByRole('button', { name: 'Review application configuration' }).click();
    await expect(panel.getByRole('heading', { name: 'Review revision ' + revision })).toBeVisible();
    await shot('notes-permissions-' + revision);
    await panel.getByRole('button', { name: 'Approve and save application' }).click();
    await expect(page.getByRole('heading', { name: 'Adaptive exploration' })).toBeVisible();
    await expect.poll(() => workspace.read(projectId).registrations.at(-1).revision).toBe(revision);
  };
  const share = async () => {
    await page.getByRole('button', { name: 'Preview exploration context' }).click();
    await page.getByRole('button', { name: 'Share reviewed exploration context' }).click();
    const instructions = page.getByText(/Ask Codex to explore using project/u);
    await expect(instructions).toBeVisible();
    return (await instructions.locator('code').allTextContents()).at(-1);
  };
  const openModal = async (reviewId) => {
    const start = await call('start_exploration', { reviewId });
    const action = start.current.actions.find(({ label }) => label === newNote);
    expect(action?.kind).toBe('read');
    expect(start.current.actions.some(({ label }) => label === 'Save')).toBe(false);
    return call('propose_exploration_action', { sessionId: start.sessionId, revision: start.current.revision, actionRef: action.ref });
  };
  try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const port = String(server.address().port);
    await client.connect(new StdioClientTransport({ command: process.execPath,
      args: ['packages/mcp-server/server.ts'], env: { USERX_PORT: port, USERX_EXTERNAL_TOKEN: token } }));
    const onboardingStart = mark();
    await page.goto('http://127.0.0.1:' + port);
    await page.getByRole('button', { name: 'Projects', exact: true }).click();
    await shot('pilot-projects');
    await page.getByRole('button', { name: 'Connect application' }).click();
    await page.getByLabel('Application name').fill('Pilot Notes');
    await page.getByLabel('Authorized URL').fill(target);
    await page.getByLabel('Testing objective', { exact: true }).fill('Create one synthetic note and verify it remains after refreshing.');
    await page.getByLabel('I authorize these reads', { exact: false }).check();
    await page.getByRole('button', { name: 'Create discovery project' }).click();
    const wizard = page.getByRole('region', { name: 'Application onboarding' });
    await wizard.getByText('Advanced discovery boundaries', { exact: true }).click();
    const discover = wizard.getByRole('button', { name: 'Discover with these read boundaries' });
    await discover.click();
    await expect(wizard.getByText('script /static/script.js', { exact: true })).toBeVisible();
    await wizard.getByLabel('Discovery resource paths').fill('/static/style.css\n/static/script.js');
    await wizard.getByLabel('Render scripts from the exact reviewed paths').check();
    await discover.click();
    await expect(wizard.getByText('fetch /api/categories', { exact: true })).toBeVisible();
    const routes = ['stylesheet /static/style.css', 'script /static/script.js', 'fetch /api/categories', 'fetch /api/sub_categories', 'fetch /api/notes'];
    await wizard.getByLabel('Discovery resource paths').fill(routes.map((route) => route.split(' ')[1]).join('\n'));
    await discover.click();
    await wizard.getByRole('button', { name: 'Configure manually' }).click();
    await wizard.getByRole('combobox', { name: 'Permission for ' + newNote, exact: true }).selectOption('read');
    await wizard.getByLabel('Goal control').selectOption({ label: newNote + ' (/)' });
    await wizard.getByLabel('Enable the local MCP connection for this application').check();
    for (const route of routes) await wizard.getByLabel('Approve ' + route, { exact: true }).check();
    await selectEvidence(wizard);
    await approve(wizard, 1);
    const onboardingMs = elapsed(onboardingStart);
    const first = await openModal(await share());
    expect(first.status, JSON.stringify(first)).toBe('ACTIVE');
    expect(first.current.actions.some(({ label }) => label === 'Save')).toBe(false);
    await call('end_exploration', { sessionId: first.sessionId, cancel: false });
    const secondReviewStart = mark();
    const management = page.locator('details.generic-settings');
    await management.getByText('Manage application permissions').click();
    await management.getByRole('button', { name: 'Refresh newly discovered controls' }).click();
    await management.getByRole('combobox', { name: 'Permission for Save', exact: true }).selectOption('mutation');
    await management.getByLabel('Goal control').selectOption({ label: 'Save (/)' });
    await management.getByLabel('Approved POST path').fill('/api/notes');
    await management.getByLabel('Synthetic input for Title').fill(title);
    await management.getByLabel('Synthetic input for Note', { exact: true }).fill(body);
    await approve(management, 2);
    if (await management.getAttribute('open') !== null) await management.getByText('Manage application permissions').click();
    const permissionRevisionMs = elapsed(secondReviewStart);
    const second = await openModal(await share());
    const save = second.current.actions.find(({ label }) => label === 'Save');
    expect(save?.kind).toBe('mutation');
    const proposed = await call('propose_exploration_action', { sessionId: second.sessionId, revision: second.current.revision, actionRef: save.ref });
    const { candidateId } = await call('create_exploration_candidate', { sessionId: second.sessionId, revision: proposed.current.revision, mutationRef: save.ref });
    expect((await (await fetch(endpoint)).json()).filter((entry) => entry.title === title)).toHaveLength(0);
    await page.getByRole('button', { name: 'Review adaptive candidate' }).click();
    await page.getByRole('button', { name: 'Use configured evidence' }).click();
    await page.getByRole('checkbox', { name: /I resolved the draft requirements/u }).check();
    await page.getByRole('button', { name: 'Prepare approval', exact: true }).click();
    await page.getByRole('checkbox', { name: /I approve these actions/u }).check();
    const executionStart = mark();
    await page.getByRole('button', { name: 'Approve and execute' }).click();
    await expect.poll(async () => (await call('get_execution_status', { candidateId })).candidate.state, { timeout: 20_000 }).toBe('COMPLETED');
    const result = await call('get_findings_report', { candidateId });
    const executionMs = elapsed(executionStart);
    expect(result.report.verdict, JSON.stringify(result)).toBe('PASS');
    expect(result.report.assessments.map(({ status }) => status)).toEqual(['MATCH', 'MATCH']);
    await page.getByRole('button', { name: 'Findings', exact: true }).click();
    await expect(page.getByRole('article', { name: 'Testing session report' })).toContainText('PASS');
    await shot('notes-session-report');

    const native = await browser.newContext();
    const nativeTitle = 'Native note ' + randomUUID().slice(0, 8);
    const sample = await native.newPage();
    const nativeStart = mark();
    let nativeFindingMs;
    try {
      await sample.goto(target);
      await sample.getByRole('button', { name: newNote, exact: true }).click();
      await expect(sample.getByRole('heading', { name: 'New Note' })).toBeVisible();
      await expect(sample.getByRole('dialog')).toHaveCount(0);
      const closeName = sample.getByRole('button', { name: '×', exact: true });
      await expect(sample.locator('#noteModal').getByRole('button', { name: '×', exact: true })).toBeVisible();
      await expect(closeName.and(sample.locator('button.delete-note')).first()).toBeVisible();
      nativeFindingMs = elapsed(nativeStart);
      if (output) await sample.screenshot({ path: resolve(output, 'notes-native-finding.png') });
      await sample.getByLabel('Title', { exact: true }).fill(nativeTitle);
      await sample.getByLabel('Note', { exact: true }).fill(body);
      const response = sample.waitForResponse((entry) => entry.url() === endpoint.href && entry.request().method() === 'POST');
      await sample.getByRole('button', { name: 'Save', exact: true }).click();
      expect((await response).ok()).toBe(true);
      await sample.reload();
      await expect(sample.getByText(nativeTitle, { exact: true })).toHaveCount(1);
      expect((await (await native.request.get(endpoint.href)).json()).filter((entry) => entry.title === nativeTitle))
        .toEqual([expect.objectContaining({ priority: 'medium' })]);
    } finally { await native.close(); }
    if (output) await writeFile(resolve(output, 'pilot-notes.json'), JSON.stringify({
      revision: '117304e77f114ded2cd8da94c631c33f56d967f8', client: 'scripted MCP', onboardingMs, permissionRevisionMs,
      discoveryPasses: 3, approvedReadRoutes: routes.length, permissionRevisions: 2, reviewedContextReleases: 2, approvedRuns: 1,
      toolUsage, executionMs, verdict: result.report.verdict, evidence: result.report.assessments.map(({ status }) => status),
      nativeMs: elapsed(nativeStart), nativeFindingMs,
      nativeObservation: 'The visible New Note panel had no dialog role. Dismiss and Delete both had the accessible name ×.',
    }, null, 2) + '\n');
  } finally {
    await client.close();
    if (server.listening) { server.closeAllConnections(); await new Promise((done) => server.close(done)); }
    await server.userxSettled();
    await workspace.close();
    await rm(directory, { recursive: true, force: true });
  }
});

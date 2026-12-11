import { test, expect } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { localServer } from '../../packages/local-product/server.mjs';
import { openWorkspace } from '../../packages/local-product/workspace.mjs';
import { buildRegistry } from '../../packages/local-product/registry.mjs';
import { baselineTasksProject } from '../../examples/local-projects/baseline-tasks.mjs';

const dist = new URL('../../apps/local-dashboard/dist/', import.meta.url);
const live = process.env.USERX_LIVE_CODEX_EVALUATION === '1';
const evidence = process.env.USERX_MCP_EVIDENCE_DIR;
const liveFeedback = process.env.USERX_LIVE_CODEX_FEEDBACK === '1';

test('reviews external candidates and verifies the approved Baseline Tasks outcome matrix', async ({ page }) => {
  test.setTimeout(live || liveFeedback ? 420_000 : 90_000);
  const port = Number(process.env.USERX_MCP_TEST_BASELINE_PORT ?? 4196);
  const backend = spawn(process.execPath, ['examples/baseline-saas/server.ts'], { stdio: 'ignore',
    env: { ...process.env, BASELINE_PORT: String(port) }, windowsHide: true });
  const backendClosed = once(backend, 'close');
  const workspace = await openWorkspace();
  const token = randomBytes(32).toString('hex');
  let mode = 'correct';
  const tasks = baselineTasksProject({ port, mode: () => mode });
  const cases = [tasks];
  if (live) {
    for (const [id, input] of [['add-task', 'structural'], ['create-project', 'structural'], ['create-project', 'semantic']]) {
      const projectId = `${id}-${input}`;
      const scope = { ...tasks.scope, workflowId: projectId };
      const config = { ...tasks, id: projectId, name: id === 'add-task' ? 'Worksheet Add Task' : 'Worksheet Create Project', scope };
      if (id === 'create-project') {
        const projectRequest = scope.requests.find(({ path }) => path === '/api/projects');
        Object.assign(scope, { objective: 'Create a project in the synthetic workspace', labels: ['Create project'], clicks: ['Create project'],
          inputs: [{ id: 'project-name', selector: '#project-form input[name="name"]', entries: [{ id: 'synthetic-name', value: 'Worksheet project' }] }],
          requests: [...scope.requests.filter(({ method }) => method !== 'POST'), { ...projectRequest, method: 'POST' }] });
        config.completionTargets = [];
        config.fixture = { ...tasks.fixture, setup: async (phase, signal) => {
          if (phase !== 'discovery') throw new Error('LOCAL_FIXTURE_REQUIRED');
          return { ...await tasks.fixture.setup(phase, signal), readyFields: { '/': 'project-name' } };
        } };
      }
      cases.push(config);
    }
  }
  const service = localServer({ profiles: buildRegistry(cases), workspace, dist,
    external: { token, projects: cases.map(({ id }) => id) } });
  service.listen(0, '127.0.0.1');
  await once(service, 'listening');
  const servicePort = String(service.address().port);
  const origin = `http://127.0.0.1:${servicePort}`;
  const client = new Client({ name: 'userx-playwright-fixture', version: '1' });
  try {
    await expect.poll(async () => (await fetch(`http://127.0.0.1:${port}/health`).catch(() => null))?.status).toBe(200);
    await client.connect(new StdioClientTransport({ command: process.execPath, args: ['packages/mcp-server/server.ts'],
      env: { USERX_EXTERNAL_TOKEN: token, USERX_PORT: servicePort } }));
    const call = async (name, args) => {
      const response = await client.callTool({ name, arguments: args });
      expect(response.isError ?? false, JSON.stringify(response.content)).toBe(false);
      return response.structuredContent;
    };
    await page.goto(origin);
    await page.getByRole('button', { name: 'External AI Agent' }).click();
    const projectId = tasks.id;
    const pick = async (id, contextMode) => {
      if (id !== projectId || cases.length > 1) await page.getByRole('combobox', { name: 'Project', exact: true }).selectOption(id);
      await page.getByLabel('Context detail').selectOption(contextMode);
      await page.getByRole('button', { name: 'Discover and preview context' }).click();
      await expect(page.getByRole('heading', { name: 'Context awaiting review' })).toBeVisible();
      const payload = await page.locator('.external-controls pre').textContent();
      expect(payload).not.toMatch(/127\.0\.0\.1|synthetic task|observer-key|#task-form|password/iu);
      expect(JSON.parse(payload).actions.filter(({ step }) => step.action === 'click'), `Worksheet project ${id}`).toHaveLength(1);
      await page.getByRole('button', { name: 'Share reviewed context' }).click();
      await expect(page.getByRole('heading', { name: 'Reviewed context shared' })).toBeVisible();
    };
    if (live) {
      const executions = [];
      for (const { id } of cases) {
        await pick(id, id.endsWith('structural') ? 'structural' : 'semantic');
        const evaluator = spawn(process.execPath, ['scripts/evaluate-first-time-agent.mjs', '--external-codex'], {
          env: { ...process.env, USERX_PORT: servicePort, USERX_EXTERNAL_TOKEN: token, USERX_EVALUATION_PROJECT: id,
            USERX_EVALUATION_CASE: id.startsWith('create') ? 'create-project' : 'add-task' }, stdio: ['ignore', 'inherit', 'inherit'], windowsHide: true,
        });
        executions.push(once(evaluator, 'close'));
      }
      await page.getByRole('combobox', { name: 'Project', exact: true }).selectOption(projectId);
      const exits = await Promise.all(executions);
      expect(exits.map(([status]) => status)).toEqual([0, 0, 0, 0]);
      await expect(page.getByText(/Human approval requested/u)).toBeVisible();
      if (evidence) {
        await mkdir(evidence, { recursive: true });
        await page.screenshot({ path: resolve(evidence, 'codex-candidate.png'), fullPage: true });
      }
      expect((await call('get_execution_status', { projectId })).latest).toBeNull();
      return;
    }
    await pick(projectId, 'semantic');
    const context = await call('get_planning_context', { projectId });
    const steps = context.actions.filter(({ step }) => step.action !== 'wait-visible' || step.locator.name === 'Tasks').map(({ step }) => step);
    let candidateId;
    const runCodex = async (args, env = {}) => {
      const processEnv = { ...process.env, USERX_PORT: servicePort, USERX_EXTERNAL_TOKEN: token, ...env };
      const child = spawn(args[0], args.slice(1), { env: processEnv, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
      const completion = once(child, 'close');
      let output = '';
      child.stdout.on('data', (chunk) => { output += chunk; });
      child.stderr.resume();
      const [status] = await completion;
      expect(status).toBe(0);
      return output;
    };
    if (liveFeedback) {
      await runCodex([process.execPath, 'scripts/evaluate-first-time-agent.mjs', '--external-codex']);
      await expect(page.getByLabel('Agent candidate')).toBeVisible();
      candidateId = await page.getByLabel('Agent candidate').inputValue();
    } else {
      ({ candidateId } = await call('submit_candidate', { projectId, contextId: context.contextId,
        draft: { steps, preconditions: [], uiOutcomes: [], savedEvidence: [], unknowns: [], expected: [] },
        hypotheses: ['SAVED_STATE_REQUIRES_CHECK'] }));
      await call('prepare_approval_request', { projectId, contextId: context.contextId, candidateId });
    }
    await expect(page.getByText(/Human approval requested/u)).toBeVisible();
    if (!liveFeedback) {
      await page.getByRole('button', { name: 'Review candidate for saving' }).click();
      await expect(page.getByRole('button', { name: 'Cleared for agent to save' })).toBeDisabled();
      await call('save_reviewed_plan', { projectId, contextId: context.contextId, candidateId });
    }
    if (evidence) {
      await mkdir(evidence, { recursive: true });
      await page.screenshot({ path: resolve(evidence, 'external-agent-fixture.png'), fullPage: true });
    }
    await page.getByRole('button', { name: 'Open candidate in editor' }).click();
    if (liveFeedback) {
      if (!await page.getByRole('combobox', { name: 'Action', exact: true }).evaluateAll((nodes) => nodes.some((node) => node.value === 'wait-visible'))) {
        await page.getByLabel('New action').selectOption('wait-visible');
        await page.getByRole('button', { name: 'Add step' }).click();
      }
    }
    await page.getByRole('button', { name: 'Use Baseline Tasks evidence template' }).click();
    const results = [];
    const matrix = [['correct', 'PASS'], ['duplicate', 'FAIL'], ['correct', 'PASS'], ['observer-unavailable', 'INCONCLUSIVE']];
    for (const [variant, expected] of liveFeedback ? matrix.slice(0, 1) : matrix) {
      mode = variant;
      await page.getByRole('checkbox', { name: /I resolved the draft requirements/u }).check();
      await page.getByRole('button', { name: 'Prepare approval', exact: true }).click();
      await page.getByRole('checkbox', { name: /I approve these actions/u }).check();
      await page.getByRole('button', { name: 'Approve and execute' }).click();
      await expect.poll(async () => {
        const { latest } = await call('get_execution_status', { projectId, candidateId });
        return Boolean(latest && latest.runId !== results.at(-1)?.report.runId);
      }).toBe(true);
      const status = await call('get_execution_status', { projectId, candidateId });
      const found = await call('get_findings_report', { projectId, candidateId });
      expect(status.candidate).toMatchObject({ candidateId, state: 'COMPLETED',
        execution: { runId: found.report.runId, verdict: expected, humanModified: true } });
      expect(found.report.provenance).toMatchObject({ candidateId, approvalId: status.candidate.approvalId,
        journeyId: status.candidate.journeyId, reviewedPlanRevision: status.candidate.reviewed.reviewedPlanRevision });
      expect(found.report.verdict).toBe(expected);
      await expect(page.locator('.external-result')).toContainText(found.report.runId);
      results.push({ variant, ...found });
    }
    if (liveFeedback) {
      const codex = process.env.USERX_CODEX_BIN ?? 'codex';
      const entry = resolve('packages/mcp-server/server.ts');
      const config = `mcp_servers.userx={command=${JSON.stringify(process.execPath)},args=[${JSON.stringify(entry)}],env_vars=["USERX_EXTERNAL_TOKEN","USERX_PORT"],required=true}`;
      const prompt = `Use only the UserX MCP tools. Call get_execution_status and get_findings_report with projectId "${projectId}" and candidateId "${candidateId}". Report the linked run ID, business verdict, and each evidence assessment.`;
      const output = await runCodex([codex, 'exec', '--json', '--ephemeral', '--ignore-user-config', '--sandbox', 'read-only',
        '--skip-git-repo-check', '-c', config, prompt]);
      const calls = output.trim().split(/\r?\n/u).map((line) => JSON.parse(line))
        .filter(({ type, item }) => type === 'item.completed' && item.type === 'mcp_tool_call');
      for (const name of ['get_execution_status', 'get_findings_report']) {
        expect(calls.some(({ item }) => item.server === 'userx' && item.tool === name && item.status === 'completed' &&
          item.arguments?.candidateId === candidateId && JSON.stringify(item.result).includes(results[0].report.runId))).toBe(true);
      }
      expect(results[0].report.assessments.map(({ status }) => status)).toEqual(['MATCH', 'MATCH']);
      return;
    }
    const comparison = await call('compare_runs', { projectId, first: results[1].report.runId, second: results[2].report.runId });
    expect(comparison.compatibility).toBe('compatible');
    expect((await call('get_findings_report', { projectId, candidateId, runId: results[0].report.runId })).report)
      .toEqual(results[0].report);
    expect(new Set(results.map(({ report }) => report.provenance.approvalId)).size).toBe(results.length);
    expect(results[1].findings).toContainEqual(expect.objectContaining({ code: 'SOURCE_COUNT_MISMATCH' }));
    if (evidence) {
      await page.getByRole('button', { name: 'View results' }).click();
      await expect(page.getByTestId('count-INCONCLUSIVE')).toHaveText('1');
      await page.screenshot({ path: resolve(evidence, 'deterministic-outcomes.png'), fullPage: true });
      await writeFile(resolve(evidence, 'fixture-outcomes.json'), JSON.stringify({ source: 'scripted MCP fixture', results, comparison }, null, 2) + '\n');
    }
  } finally {
    await client.close();
    service.closeAllConnections();
    await new Promise((done) => service.close(done));
    await workspace.close();
    backend.kill();
    await backendClosed;
  }
});

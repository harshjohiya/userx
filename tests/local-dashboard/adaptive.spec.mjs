import { test, expect } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { deterministicPlanner, plannerInput } from '../../packages/assisted-journey/plan.mjs';
import { adaptiveTasksProject } from '../../examples/local-projects/adaptive-tasks.mjs';
import { buildRegistry } from '../../packages/local-product/registry.mjs';
import { localServer } from '../../packages/local-product/server.mjs';
import { openWorkspace } from '../../packages/local-product/workspace.mjs';

const live = process.env.USERX_LIVE_ADAPTIVE === '1';
const output = process.env.USERX_ADAPTIVE_EVIDENCE_DIR;
const dist = new URL('../../apps/local-dashboard/dist/', import.meta.url);

test('adaptive observations unlock the guide, produce a candidate and verify an approved outcome', async ({ page }) => {
  test.setTimeout(live ? 300_000 : 90_000);
  const port = Number(process.env.USERX_ADAPTIVE_FIXTURE_PORT ?? 4197);
  const backend = spawn(process.execPath, ['examples/baseline-saas/server.ts'], {
    stdio: 'ignore', env: { ...process.env, BASELINE_PORT: String(port) }, windowsHide: true,
  });
  const backendClosed = once(backend, 'close');
  const workspace = await openWorkspace();
  let mode = 'correct';
  const project = adaptiveTasksProject({ port, mode: () => mode });
  const projectId = project.id;
  const otherProject = { ...project, id: 'adaptive-isolated', name: 'Isolated Adaptive Tasks',
    scope: { ...project.scope, workflowId: 'adaptive-isolated-workflow' } };
  const token = randomBytes(32).toString('hex');
  const service = localServer({ profiles: buildRegistry([project, otherProject]), workspace, dist, external: { token, projects: [projectId, otherProject.id] } });
  service.listen(0, '127.0.0.1');
  await once(service, 'listening');
  const servicePort = String(service.address().port);
  const bridge = { USERX_EXTERNAL_TOKEN: token, USERX_PORT: servicePort };
  const client = new Client({ name: 'adaptive-regression', version: '1' });
  const toolCounts = {};
  try {
    await expect.poll(async () => (await fetch('http://127.0.0.1:' + port + '/health').catch(() => null))?.status).toBe(200);
    await client.connect(new StdioClientTransport({ command: process.execPath, args: ['packages/mcp-server/server.ts'], env: bridge }));
    const call = async (name, args, error) => {
      toolCounts[name] = (toolCounts[name] ?? 0) + 1;
      const response = await client.callTool({ name, arguments: { projectId, ...args } });
      if (error) { expect(response.isError).toBe(true); expect(response.content[0].text).toBe(error); return; }
      expect(response.isError ?? false, JSON.stringify(response.content)).toBe(false);
      return response.structuredContent;
    };
    await page.goto('http://127.0.0.1:' + servicePort);
    const review = async () => {
      await page.getByRole('button', { name: 'Preview exploration context' }).click();
      await page.getByRole('button', { name: 'Share reviewed exploration context' }).click();
      const text = page.getByText(/Ask Codex to explore using project/u);
      await expect(text).toBeVisible();
      return (await text.locator('code').allTextContents()).at(-1);
    };
    await call('start_exploration', { reviewId: '40000000-1234-4321-8321-123456789000' }, 'CONTEXT_REVIEW_REQUIRED');
    const initialReview = await review();
    const staticStart = performance.now();
    const initial = await call('start_exploration', { reviewId: initialReview });
    expect(initial.status, JSON.stringify(initial)).toBe('ACTIVE');
    const staticPlan = deterministicPlanner(plannerInput(project.scope, {
      controls: initial.current.controls.map(({ role, label }) => ({ kind: 'control', role, name: label })),
      links: ['/guide-detour'],
    }));
    const staticEnd = await call('end_exploration', { sessionId: initial.sessionId, cancel: false });
    const baseline = { goalReached: staticEnd.current.goalReached, plannedSteps: staticPlan.steps, budget: staticEnd.budget,
      invalidActions: staticEnd.invalidActions, repeatedActions: staticEnd.repeatedActions, humanInterventions: 1,
      findings: (await call('get_exploration_timeline', { sessionId: initial.sessionId })).findings,
      elapsedMs: Math.round(performance.now() - staticStart), toolUsage: { start_exploration: 1, end_exploration: 1, get_exploration_timeline: 1 } };
    expect(staticPlan.steps).toEqual([{ action: 'navigate', path: '/guide' }]);
    expect(baseline.goalReached).toBe(false);

    const reviewId = await review();
    let sessionId, candidateId, codexCalls;
    if (live) {
      const entry = resolve('packages/mcp-server/server.ts');
      const auto = ['start_exploration', 'propose_exploration_action', 'create_exploration_candidate', 'record_exploration_finding', 'end_exploration']
        .map((name) => name + '={approval_mode="approve"}').join(',');
      const config = `mcp_servers.userx={command=${JSON.stringify(process.execPath)},args=[${JSON.stringify(entry)}],env_vars=["USERX_EXTERNAL_TOKEN","USERX_PORT"],required=true,tools={${auto}}}`;
      const prompt = `Use only UserX MCP tools, no shell, filesystem, or internet. Start an adaptive exploration with projectId ${projectId} and reviewId ${reviewId}. Act as the selected first-time persona. To evaluate alternative paths, investigate the visible Quick task setup route first and come back if it is a dead end. Then find a route to the task form. Inspect each resulting observation and use ONLY its current permitted action refs and revision. When Add task becomes available, propose that mutation (the browser will not execute it). Convert your observed path and the proposed mutation to a candidate. Retrieve the session timeline and report confirmed observations separately from hypotheses.`;
      const child = spawn(process.env.USERX_CODEX_BIN ?? 'codex', ['exec', '--json', '--ephemeral', '--ignore-user-config',
        '--sandbox', 'read-only', '--skip-git-repo-check', '-c', config, prompt], {
        env: { ...process.env, ...bridge }, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], signal: AbortSignal.timeout(220_000),
      });
      const completed = once(child, 'close');
      let raw = '';
      child.stdout.on('data', (chunk) => { raw += chunk; });
      child.stderr.resume();
      expect((await completed)[0]).toBe(0);
      const events = raw.trim().split(/\r?\n/u).map((line) => JSON.parse(line))
        .filter(({ type }) => type === 'item.completed').map(({ item }) => item);
      expect(events.filter(({ type, server }) => type === 'command_execution' || type === 'web_search' ||
        type === 'mcp_tool_call' && server !== 'userx')).toHaveLength(0);
      const calls = events.filter(({ type }) => type === 'mcp_tool_call');
      const resultOf = ({ result }) => result?.structured_content ?? result?.structuredContent ??
        JSON.parse(result?.content?.[0]?.text ?? '{}');
      sessionId = resultOf(calls.find(({ tool }) => tool === 'start_exploration')).sessionId;
      candidateId = resultOf(calls.find(({ tool }) => tool === 'create_exploration_candidate')).candidateId;
      codexCalls = calls.map(({ tool, status, error }) => ({ tool, success: status === 'completed' && !error }));
    } else {
      let state = await call('start_exploration', { reviewId });
      sessionId = state.sessionId;
      await call('start_exploration', { reviewId }, 'BUSY');
      await call('observe_exploration', { projectId: otherProject.id, sessionId }, 'EXPLORATION_NOT_FOUND');
      const isolatedReview = await page.evaluate(async (projectId) => {
        const bootstrap = await fetch('/api/bootstrap').then((response) => response.json());
        const headers = { 'Content-Type': 'application/json', 'X-UserX-Token': bootstrap.token, 'X-UserX-Project': projectId };
        const { review } = await fetch('/api/adaptivepreview', { method: 'POST', headers,
          body: JSON.stringify({ persona: 'first-time' }) }).then((response) => response.json());
        await fetch('/api/adaptiverelease', { method: 'POST', headers, body: JSON.stringify({ reviewId: review.reviewId }) });
        return review.reviewId;
      }, otherProject.id);
      await call('start_exploration', { projectId: otherProject.id, reviewId: isolatedReview }, 'BUSY');
      expect(state.current.actions.some(({ label }) => label === 'Open workspace')).toBe(false);
      const choose = async (label) => {
        const choices = await call('list_exploration_actions', { sessionId });
        const action = choices.actions.find((entry) => entry.label === label);
        expect(action, JSON.stringify(action ? choices : await call('get_exploration_timeline', { sessionId }))).toBeDefined();
        state = await call('propose_exploration_action', { sessionId, revision: choices.revision, actionRef: action.ref });
        return action;
      };
      const previous = state.current.revision;
      const detour = await choose('Quick task setup');
      await call('propose_exploration_action', { sessionId, revision: previous, actionRef: detour.ref }, 'STALE_OBSERVATION');
      await choose('Return to workspace guide');
      await choose('Workspace menu');
      expect(state.current.actions.some(({ label }) => label === 'Personal workspace')).toBe(true);
      await choose('Personal workspace');
      await choose('Continue to task workspace');
      expect(state.current.goalReached).toBe(true);
      const mutation = await choose('Add task');
      expect(state.proposed.kind).toBe('mutation');
      const hypothesis = await call('record_exploration_finding', { sessionId, revision: state.current.revision, code: 'MISSING_EVIDENCE' });
      expect(hypothesis.finding.kind).toBe('hypothesis');
      ({ candidateId } = await call('create_exploration_candidate', { sessionId, revision: state.current.revision, mutationRef: mutation.ref }));
    }
    const exploration = await call('get_exploration_timeline', { sessionId });
    expect(exploration.status).toBe('GOAL_REACHED');
    const saved = workspace.read(projectId);
    expect(saved.explorations.find((record) => record.sessionId === sessionId).candidateId).toBe(candidateId);
    expect(saved.candidates.find((record) => record.id === candidateId).exploration.sessionId).toBe(sessionId);
    expect(exploration.current.goalReached).toBe(true);
    expect(exploration.findings.filter(({ kind }) => kind === 'observed').map(({ code }) => code)).toEqual(
      expect.arrayContaining(['AMBIGUOUS_CONTROL', 'NAVIGATION_DEAD_END', 'UNEXPECTED_DIALOG']));
    expect((await call('get_execution_status', { candidateId })).latest).toBeNull();
    expect((await call('get_execution_status', { candidateId })).candidate.state).toBe('HUMAN_REVIEW_REQUIRED');
    await expect(page.getByRole('button', { name: 'Review adaptive candidate' })).toBeVisible();
    await expect(page.getByText('Recovery was available through Return to workspace guide.', { exact: true })).toBeVisible();
    if (output) {
      await mkdir(output, { recursive: true });
      await page.screenshot({ path: resolve(output, 'adaptive-exploration.png'), fullPage: true });
    }
    await page.getByRole('button', { name: 'Review adaptive candidate' }).click();
    await page.getByRole('button', { name: 'Use Baseline Tasks evidence template' }).click();
    const approvedRun = async (previousRun) => {
      const start = performance.now();
      await page.getByRole('checkbox', { name: /I resolved the draft requirements/u }).check();
      await page.getByRole('button', { name: 'Prepare approval', exact: true }).click();
      await page.getByRole('checkbox', { name: /I approve these actions/u }).check();
      await page.getByRole('button', { name: 'Approve and execute' }).click();
      await expect.poll(async () => {
        const { candidate } = await call('get_execution_status', { candidateId });
        return candidate.state === 'COMPLETED' && candidate.execution?.runId !== previousRun;
      }, { timeout: 18_000 }).toBe(true);
      const evidence = await call('get_findings_report', { candidateId });
      return { ...evidence, elapsedMs: Math.round(performance.now() - start) };
    };
    const outcome = await approvedRun();
    expect(outcome.report.verdict, JSON.stringify(outcome)).toBe('PASS');
    expect(outcome.report.assessments.map(({ status }) => status)).toEqual(['MATCH', 'MATCH']);
    await expect(page.locator('.external-result')).toContainText('PASS');
    if (output) await page.screenshot({ path: resolve(output, 'adaptive-approved-outcome.png'), fullPage: true });
    mode = 'duplicate';
    const duplicate = await approvedRun(outcome.report.runId);
    expect(duplicate.report.verdict).toBe('FAIL');
    expect(duplicate.report.assessments.map(({ status }) => status)).toEqual(['MATCH', 'MISMATCH']);
    const finalTimeline = await call('get_exploration_timeline', { sessionId });
    expect(finalTimeline.findings).toContainEqual(expect.objectContaining({ kind: 'reproduced',
      code: 'BACKEND_OUTCOME_MISMATCH', runId: duplicate.report.runId }));
    expect(duplicate.report.provenance.approvalId).not.toBe(outcome.report.provenance.approvalId);
    await page.getByRole('button', { name: 'Share historical evidence with agent' }).click();
    const archived = await call('get_exploration_history', { runId: duplicate.report.runId });
    expect(archived.findings).toContainEqual(expect.objectContaining({ kind: 'reproduced',
      code: 'BACKEND_OUTCOME_MISMATCH', runId: duplicate.report.runId }));
    expect(archived.observations.every((observation) => !Object.hasOwn(observation, 'actions'))).toBe(true);
    if (output) {
      await expect(page.getByText('Saved-state outcome mismatch', { exact: true })).toBeVisible();
      await page.screenshot({ path: resolve(output, 'adaptive-reproduced-finding.png'), fullPage: true });
      await writeFile(resolve(output, 'adaptive-comparison.json'), JSON.stringify({ baseline, adaptive: {
        source: live ? 'live Codex over MCP' : 'scripted MCP regression', humanInterventions: 1, exploration,
        ...(live ? { codexCalls } : { toolCounts }),
      }, approvedOutcome: outcome, duplicateControl: duplicate, outcomeHumanInterventions: 2 }, null, 2) + '\n');
    }
    await page.getByRole('button', { name: 'Findings', exact: true }).click();
    const sessionReport = page.getByRole('article', { name: 'Testing session report' });
    await expect(sessionReport.getByText('Saved-state evidence contradicted the expected outcome.')).toBeVisible();
    await expect(sessionReport.getByText('Several controls have the same accessible name.').first()).toBeVisible();
    if (!live) await expect(sessionReport.getByText('Hypothesis to verify')).toBeVisible();
    const download = page.waitForEvent('download');
    await sessionReport.getByRole('button', { name: 'Export JSON' }).click();
    const report = JSON.parse(await readFile(await (await download).path(), 'utf8'));
    expect(report.runs.map(({ verdict, evidenceState }) => [verdict, evidenceState])).toEqual([['PASS', 'MATCH'], ['FAIL', 'MISMATCH']]);
    expect(report.sessionId).toBe(sessionId);
    expect(report.candidateId).toBe(candidateId);
    expect(report.findings).toContainEqual(expect.objectContaining({ code: 'NAVIGATION_DEAD_END', kind: 'observed',
      description: 'No permitted action on this page advanced the testing objective.',
      observation: expect.objectContaining({ recoveryActions: ['Return to workspace guide'] }) }));
    expect(JSON.stringify(report)).not.toMatch(/https?:|reviewId|actionRef|mutationRef|authorization|fixtureId/u);
    const markdownFile = page.waitForEvent('download');
    await sessionReport.getByRole('button', { name: 'Export Markdown' }).click();
    const markdown = await readFile(await (await markdownFile).path(), 'utf8');
    expect(markdown).toContain('## Reproduced in approved tests');
    expect(markdown).toContain('Recovery was available through Return to workspace guide.');
    expect(markdown).toContain('The observed record count differed from the declared count.');
    if (output) await page.screenshot({ path: resolve(output, 'pilot-session-report.png'), fullPage: true });
  } finally {
    await client.close();
    service.closeAllConnections();
    await new Promise((done) => service.close(done));
    await service.userxSettled();
    await workspace.close();
    backend.kill();
    await backendClosed;
  }
});

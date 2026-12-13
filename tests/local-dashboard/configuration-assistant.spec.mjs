import { test, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { baselineTasksProject } from '../../examples/local-projects/baseline-tasks.mjs';
import { buildRegistry } from '../../packages/local-product/registry.mjs';
import { localServer } from '../../packages/local-product/server.mjs';
import { openWorkspace } from '../../packages/local-product/workspace.mjs';

const baseline = process.env.USERX_CONFIG_BASELINE;
const output = process.env.USERX_CONFIG_METRICS;
const codex = process.env.USERX_CONFIG_CODEX_BIN;
const apps = [{
  id: 'chhoto', url: process.env.USERX_CONFIG_CHHOTO_URL, button: 'Shorten!', post: '/api/new', saved: '/api/all',
  markerField: 'shortlink', selector: '#loading-text', text: 'Using public mode.',
  inputLabels: ['Long URL', 'Short URL (optional)'],
  credential: { name: 'chhoto-url-auth', variable: 'USERX_DISCOVERY_CHHOTO_OBSERVER' },
}, {
  id: 'todo', url: process.env.USERX_CONFIG_TODO_URL, button: 'Add', post: '/api/todos', saved: '/api/todos',
  markerField: 'title', selector: '.todo-item__title', inputLabels: ['What needs to be done?'],
}];

// The two MCP calls are a repeatable assistant control. Each choice uses the released
// references. Application-specific evidence and any unknown write route stay with the operator.
function draftFrom(context, app) {
  const goal = context.controls.find(({ label, interactions }) => label === app.button && interactions.includes('mutation'));
  expect(goal).toBeDefined();
  const fields = context.inputs.filter(({ label, form, page }) => app.inputLabels.includes(label) && form === goal.form && page === goal.page);
  expect(fields).toHaveLength(app.inputLabels.length);
  const inputs = fields.map(({ ref, label, kinds }) => ({ ref, kind: kinds.includes('url') && label === 'Long URL' ? 'url' :
    kinds.includes('slug') && label === 'Short URL (optional)' ? 'slug' : 'text' }));
  const read = context.reads.find(({ path }) => path === app.saved);
  const signal = context.signals.find(({ text }) => text === app.text);
  const form = context.forms.find(({ ref, method, path }) => ref === goal.form && method === 'POST' && path === app.post);
  return { goal: { ref: goal.ref, interaction: 'mutation' }, reads: context.reads.filter((entry) => entry.approvedForDiscovery).map(({ ref }) => ref),
    writeForm: form?.ref ?? null, inputs, completion: null, possibleObserver: read?.ref ?? null,
    ui: signal ? { kind: 'observed', ref: signal.ref } : app.id === 'todo' ? { kind: 'synthetic-text', ref: inputs[0].ref } : null };
}

async function liveConfiguration({ port, token, projectId, contextId }) {
  const names = ['get_configuration_context', 'submit_configuration_proposal'];
  const toolOptions = names.map((name) => name + '={approval_mode="approve"}').join(',');
  const config = `mcp_servers.userx={command=${JSON.stringify(process.execPath)},args=[${JSON.stringify(resolve('packages/mcp-server/server.ts'))}],env_vars=["USERX_EXTERNAL_TOKEN","USERX_PORT"],required=true,tools={${toolOptions}}}`;
  const prompt = `Use only UserX MCP for project ${projectId} with configuration context ${contextId}. Read the reviewed context with get_configuration_context, then use submit_configuration_proposal for the requested synthetic write. Use observed references, select the goal, propose inputs matching their labels and forms, and include the approved discovery resources for replay. Suggest a refreshed UI signal or the synthetic text we should see after refresh. Only suggest a possible independent read when there is a relevant observed fetch or xhr. Leave the POST-form reference null unless the matching exact form is declared as POST. Stop at the configuration proposal. Use no shell, browser, filesystem, or other tools.`;
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('USERX_DISCOVERY_')));
  const child = spawn(codex, ['exec', '--ephemeral', '--json', '--ignore-user-config', '--sandbox', 'read-only',
    '--skip-git-repo-check', '-c', config, prompt], {
    env: { ...env, USERX_PORT: port, USERX_EXTERNAL_TOKEN: token }, signal: AbortSignal.timeout(160_000),
    windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
  });
  const exited = once(child, 'close');
  let output = '';
  child.stdout.on('data', (chunk) => { output += chunk; });
  child.stderr.resume();
  expect((await exited)[0], 'The existing Codex session must be available for the live comparison').toBe(0);
  const items = output.trim().split(/\r?\n/u).map((line) => JSON.parse(line))
    .filter(({ type }) => type === 'item.completed').map(({ item }) => item);
  expect(items.some(({ type, server, tool }) => type === 'command_execution' ||
    (type === 'mcp_tool_call' && (server !== 'userx' || !names.includes(tool))))).toBe(false);
  const calls = items.filter(({ type }) => type === 'mcp_tool_call');
  expect(calls.some(({ tool, status, error }) => tool === names[1] && status === 'completed' && !error)).toBe(true);
  return { calls: calls.length, rejectedCalls: calls.filter(({ status, error }) => status !== 'completed' || error).length };
}

for (const app of apps) for (const mode of ['manual', 'assisted']) {
  test(`${app.id} ${mode} configuration reaches a separately approved verified result`, async ({ page }) => {
    test.skip(!app.url || !baseline || !output, 'Start the pinned isolated fixtures and set the configuration evaluation variables.');
    test.setTimeout(codex ? 210_000 : 85_000);
    expect(new URL(app.url).hostname).toBe('127.0.0.1');
    const manual = mode === 'manual';
    const work = await openWorkspace();
    const external = { token: randomBytes(32).toString('hex'), projects: ['baseline-tasks'] };
    const root = manual ? resolve(baseline) : resolve('.');
    const factory = manual ? (await import(pathToFileURL(resolve(root, 'packages/local-product/server.mjs')).href)).localServer : localServer;
    const server = factory({ workspace: work, profiles: buildRegistry([baselineTasksProject()]), external,
      dist: pathToFileURL(resolve(root, 'apps/local-dashboard/dist') + '/') }).listen(0, '127.0.0.1');
    await once(server, 'listening');
    const port = String(server.address().port);
    const client = new Client({ name: 'configuration-comparison', version: '1' });
    const projectId = app.id + '-' + mode;
    const counts = { steps: [], reviews: [], manualValues: [], corrections: [], discoveryPasses: 0, configurationMcpCalls: 0 };
    const step = async (name, action, { review = false, manualValue = false, correction = false } = {}) => {
      await action();
      counts.steps.push(name);
      if (review) counts.reviews.push(name);
      if (manualValue) counts.manualValues.push(name);
      if (correction) counts.corrections.push(name);
    };
    const call = async (name, args) => {
      const result = await client.callTool({ name, arguments: { projectId, ...args } });
      expect(result.isError ?? false, name + ' ' + (result.isError ? result.content[0].text : '')).toBe(false);
      return result.structuredContent;
    };
    try {
      await client.connect(new StdioClientTransport({ command: process.execPath, args: [resolve(root, 'packages/mcp-server/server.ts')],
        env: { USERX_PORT: port, USERX_EXTERNAL_TOKEN: external.token } }));
      await page.goto('http://127.0.0.1:' + port);
      await page.getByRole('button', { name: 'Projects', exact: true }).click();
      const start = performance.now();
      await step('Open connection form', () => page.getByRole('button', { name: 'Connect application' }).click());
      await step('Name application', () => page.getByLabel('Application name').fill(app.id + ' ' + mode));
      await step('Enter authorized origin', () => page.getByLabel('Authorized URL').fill(app.url));
      await step('Describe testing objective', () => page.getByLabel('Testing objective', { exact: true }).fill(app.id === 'chhoto'
        ? 'Submit a synthetic short link and verify it independently after refresh.' : 'Add one synthetic task and verify it independently after refresh.'));
      await step('Authorize isolated discovery', () => page.getByLabel('I authorize these reads', { exact: false }).check(), { review: true });
      await step('Create discovery project', () => page.getByRole('button', { name: 'Create discovery project' }).click());
      const wizard = page.getByRole('region', { name: 'Application onboarding' });
      const button = (name) => wizard.getByRole('button', { name, exact: true });
      let reviewedPaths;
      const discover = async (label, action) => {
        const backend = page.waitForResponse((response) => response.url().endsWith('/api/genericdiscover'));
        await step(label, action, { review: true });
        const response = await backend;
        expect(response.ok()).toBe(true);
        reviewedPaths = response.request().postDataJSON().reads;
        counts.discoveryPasses++;
        return (await response.json()).catalog;
      };
      let catalog = await discover('Approve entry-page discovery', () => button('Discover with these read boundaries').click());
      if (manual) {
        const paths = new Set();
        for (let pass = 0; pass < 3; pass++) {
          const unreviewed = catalog.resources.filter(({ path }) => !paths.has(path));
          if (!unreviewed.length) break;
          for (const { path } of unreviewed) paths.add(path);
          await step('Enter discovered resource paths', () => wizard.getByLabel('Discovery resource paths').fill([...paths].join('\n')), { manualValue: true });
          if (pass === 0) await step('Allow scripts from reviewed paths', () => wizard.getByLabel('Render scripts from the exact reviewed paths').check());
          catalog = await discover('Approve exact discovery resources', () => button('Discover with these read boundaries').click());
        }
        await step('Choose write control', () => wizard.getByLabel('Permission for ' + app.button, { exact: true }).selectOption('mutation'), { manualValue: true });
        await step('Choose goal control', () => wizard.getByLabel('Goal control').selectOption({ label: app.button + ' (/)' }), { manualValue: true });
        for (const { path, type } of catalog.resources.filter(({ path }) => paths.has(path))) {
          await step('Select ' + type + ' read', () => wizard.getByLabel('Approve ' + type + ' ' + path, { exact: true }).check());
        }
      } else {
        for (let pass = 0; pass < 3 && await button('Approve listed reads and discover again').count(); pass++) {
          catalog = await discover('Review listed resources and allow this discovery pass', () => button('Approve listed reads and discover again').click());
        }
        await step('Preview exact assistant context', () => button('Preview assistant context').click());
        const release = page.waitForResponse((response) => response.url().endsWith('/api/genericassistantshare'));
        await step('Share reviewed assistant context', () => button('Share reviewed assistant context').click(), { review: true });
        const shareRequest = (await release).request().postDataJSON();
        const startAssistant = performance.now();
        if (codex) {
          const live = await liveConfiguration({ port, token: external.token, projectId, ...shareRequest });
          counts.configurationMcpCalls = live.calls;
          counts.rejectedMcpCalls = live.rejectedCalls;
        } else {
          const context = await call('get_configuration_context', shareRequest);
          const draft = await call('submit_configuration_proposal', { ...shareRequest, proposal: draftFrom(context, app) });
          expect(draft.state).toBe('HUMAN_REVIEW_REQUIRED');
          counts.configurationMcpCalls = 2;
        }
        counts.assistantMs = Math.round(performance.now() - startAssistant);
        expect(work.read(projectId).registrations).toBeUndefined();
        await step('Load assistant proposal as a draft', () => button('Load assistant proposal').click());
        await expect(wizard.getByText('Assistant draft for', { exact: false })).toBeVisible();
        const currentGoal = wizard.getByLabel('Goal control');
        const currentWrite = wizard.getByLabel('Permission for ' + app.button, { exact: true });
        const expandPermissions = async () => {
          if (!(await currentGoal.isVisible())) await step('Open permission settings',
            () => wizard.getByText('Interaction permissions and exact read routes', { exact: true }).click());
        };
        const selected = await currentGoal.inputValue();
        if (JSON.parse(selected)[2] !== app.button || await currentWrite.inputValue() !== 'mutation') {
          await expandPermissions();
          const [,, priorName] = JSON.parse(selected);
          if (priorName !== app.button) await step('Remove incorrect goal permission',
            () => wizard.getByLabel('Permission for ' + priorName, { exact: true }).selectOption(''), { correction: true });
          await step('Choose the expected write', () => currentWrite.selectOption('mutation'), { correction: true });
          await step('Correct the goal', () => currentGoal.selectOption({ label: app.button + ' (/)' }), { correction: true });
        }
        for (const { path, type } of catalog.resources) {
          const route = wizard.getByLabel('Approve ' + type + ' ' + path, { exact: true });
          const intended = reviewedPaths.includes(path);
          if (await route.isChecked() === intended) continue;
          await expandPermissions();
          await step('Correct ' + type + ' read ' + path, () => route.setChecked(intended), { correction: true });
        }
        const completion = wizard.getByLabel('Visible completion signal');
        if (await completion.inputValue()) {
          if (!(await completion.isVisible())) await step('Open UI evidence settings',
            () => wizard.getByText('Refreshed UI selector and completion signal', { exact: true }).click());
          await step('Use the refreshed result check', () => completion.selectOption(''), { correction: true });
        }
        for (const { name } of catalog.fields.filter(({ name }) => !app.inputLabels.includes(name))) {
          const field = wizard.getByLabel('Synthetic input for ' + name, { exact: true });
          if (await field.count() === 1 && await field.inputValue()) {
            await step('Remove unnecessary input ' + name, () => field.fill(''), { correction: true });
          }
        }
      }
      const approvedPost = wizard.getByLabel('Approved POST path');
      if (await approvedPost.inputValue() !== app.post) await step('Enter exact POST path', () => approvedPost.fill(app.post),
        { manualValue: true, correction: Boolean(await approvedPost.inputValue()) });
      const generated = 'userx-' + randomUUID().slice(0, 8);
      const values = [];
      for (const [index, name] of app.inputLabels.entries()) {
        const field = wizard.getByLabel('Synthetic input for ' + name, { exact: true });
        const previous = await field.inputValue();
        const urlField = app.id === 'chhoto' && index === 0;
        const valid = urlField ? previous.startsWith('https://example.com/') : app.id === 'chhoto' ? /^userx-[a-z0-9-]+$/u.test(previous) : Boolean(previous);
        if (manual || !valid) await step('Enter synthetic input', () => field.fill(urlField ? 'https://example.com/' + generated : generated),
          { manualValue: true, correction: Boolean(previous) });
        values.push(await field.inputValue());
      }
      const marker = values.at(-1);
      const uiText = app.text ?? marker;
      const selector = wizard.getByLabel('Visible result selector');
      const expectedText = wizard.getByLabel('Exact visible text');
      if (await selector.inputValue() !== app.selector || await expectedText.inputValue() !== uiText) {
        if (!(await selector.isVisible())) await step('Open UI evidence settings', () => wizard.getByText('Refreshed UI selector and completion signal', { exact: true }).click());
        for (const [name, field, value] of [['Enter result selector', selector, app.selector], ['Enter expected visible text', expectedText, uiText]]) {
          const previous = await field.inputValue();
          if (previous !== value) await step(name, () => field.fill(value), { manualValue: true, correction: Boolean(previous) });
        }
      }
      if (!manual) await step('Open independent observer settings', () => wizard.getByText('Independent saved-state observer', { exact: true }).click());
      for (const [label, value] of [['Read-only API path', app.saved], ['Synthetic marker field', app.markerField],
        ['Synthetic marker value', marker], ['Field comparisons', app.id === 'chhoto' ? 'longlink=' + JSON.stringify(values[0]) : 'completed=false']]) {
        await step('Enter ' + label.toLowerCase(), () => wizard.getByLabel(label).fill(value), { manualValue: true });
      }
      if (app.credential) {
        await step('Open separate credential settings', () => wizard.getByText('Separate read-only credentials', { exact: true }).click());
        await step('Enter observer cookie name', () => wizard.getByLabel('Observer cookie name').fill(app.credential.name), { manualValue: true });
        await step('Enter observer environment variable', () => wizard.getByLabel('Observer environment variable').fill(app.credential.variable), { manualValue: true });
      }
      await step('Confirm independent complete read', () => wizard.getByLabel(/This explicitly authorized read/u).check(), { review: true });
      await step('Confirm isolated synthetic configuration', () => wizard.getByLabel(/This is an authorized, isolated application/u).check(), { review: true });
      await step('Test observer connection', () => button('Test observer connection').click());
      await expect(wizard.getByText('Observer connected', { exact: false })).toBeVisible();
      await step('Enable local journey MCP connection', () => wizard.getByLabel('Enable the local MCP connection for this application').check(), { review: true });
      await step('Prepare configuration review', () => button('Review application configuration').click());
      await expect(wizard.getByRole('heading', { name: 'Review revision 1' })).toBeVisible();
      await step('Approve and save exact configuration', () => button('Approve and save application').click(), { review: true });
      await expect(page.getByRole('heading', { name: 'Adaptive exploration' })).toBeVisible();
      const onboardingMs = Math.round(performance.now() - start);
      const registration = work.read(projectId).registrations[0];
      expect(Boolean(registration.configurationProposalId)).toBe(!manual);
      const metrics = { app: app.id, mode, assistant: manual ? null : codex ? 'live Codex' : 'scripted MCP', onboardingMs, ...counts };
      await mkdir(output, { recursive: true });
      const measurement = resolve(output, projectId + '.json');
      const record = (outcome) => writeFile(measurement, JSON.stringify({ ...metrics, ...outcome }, null, 2) + '\n');
      await record({ observedOutcome: 'UNTESTED' });
      const after = performance.now();
      await page.getByRole('button', { name: 'Preview exploration context' }).click();
      await page.getByRole('button', { name: 'Share reviewed exploration context' }).click();
      const guidance = page.getByText(/Ask Codex to explore using project/u);
      await expect(guidance).toBeVisible();
      const reviewId = (await guidance.locator('code').allTextContents()).at(-1);
      const first = await call('start_exploration', { reviewId });
      const action = first.current.actions.find(({ label }) => label === app.button);
      expect(action?.kind, JSON.stringify({ controls: first.current.controls, reads: registration.config.reads,
        inputs: registration.config.write.fields.map(({ selector }) => selector) })).toBe('mutation');
      const proposed = await call('propose_exploration_action', {
        sessionId: first.sessionId, revision: first.current.revision, actionRef: action.ref,
      });
      const { candidateId } = await call('create_exploration_candidate', {
        sessionId: first.sessionId, revision: proposed.current.revision, mutationRef: action.ref,
      });
      await page.getByRole('button', { name: 'Review adaptive candidate' }).click();
      await page.getByRole('button', { name: 'Use configured evidence' }).click();
      await page.getByRole('checkbox', { name: /I resolved the draft requirements/u }).check();
      await page.getByRole('button', { name: 'Prepare approval', exact: true }).click();
      await expect(page.getByText('Observer connected', { exact: false })).toBeVisible();
      await page.getByRole('checkbox', { name: /I approve these actions/u }).check();
      await page.getByRole('button', { name: 'Approve and execute' }).click();
      await expect.poll(async () => (await call('get_execution_status', { candidateId })).candidate.state, { timeout: 30_000 }).toBe('COMPLETED');
      const { report } = await call('get_findings_report', { candidateId });
      expect(report.verdict).toBe('PASS');
      expect(report.assessments.map(({ status }) => status)).toEqual(['MATCH', 'MATCH']);
      expect(report.provenance.candidateId).toBe(candidateId);
      await record({ observedOutcome: report.verdict, postOnboardingMs: Math.round(performance.now() - after),
        executionReviews: ['Share exploration context', 'Resolve draft requirements', 'Approve execution'] });
    } finally {
      await client.close();
      server.closeAllConnections();
      await new Promise((done) => server.close(done));
      await server.userxSettled();
      await work.close();
    }
  });
}

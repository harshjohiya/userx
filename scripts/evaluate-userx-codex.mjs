import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const semanticRefs = new Map([
  ['fill project-name', 'fill control-1-1'], ['click Create project', 'click control-1-2'],
  ['fill task-title', 'fill control-1-3'], ['fill task-marker', 'fill control-1-4'], ['click Add task', 'click control-1-5'],
]);
const stepKey = (step) => `${step.action} ${step.path ?? step.inputId ?? step.locator?.name}`;

export async function evaluateCodex({ id, reference, deterministic, score }) {
  const projectId = process.env.USERX_EVALUATION_PROJECT ?? 'baseline-tasks';
  const port = process.env.USERX_PORT ?? '4179';
  const token = process.env.USERX_EXTERNAL_TOKEN;
  const codex = process.env.USERX_CODEX_BIN ?? 'codex';
  if (!/^[a-f0-9]{64}$/u.test(token ?? '') || !/^[a-z][a-z0-9-]{0,63}$/u.test(projectId) || !/^\d{1,5}$/u.test(port)) {
    throw new Error('INVALID_EVALUATION_CONFIGURATION');
  }
  const entry = resolve('packages/mcp-server/server.ts');
  const local = new Client({ name: 'userx-evaluation-preflight', version: '1' });
  await local.connect(new StdioClientTransport({ command: process.execPath, args: [entry], env: {
    USERX_EXTERNAL_TOKEN: token, USERX_PORT: port,
  } }));
  let context;
  try {
    const result = await local.callTool({ name: 'get_planning_context', arguments: { projectId } });
    context = result.structuredContent;
    if (!context) throw new Error('Review and share the synthetic worksheet project in the UserX dashboard first.');
  } finally { await local.close(); }

  const structural = context.actions.some(({ step }) => step.path?.startsWith('/action-'));
  const expectedControls = id === 'create-project' ? ['fill', 'click'] : ['fill', 'fill', 'click'];
  const mapped = new Map();
  const candidates = context.actions.filter(({ step }) => step.action !== 'wait-visible');
  if (structural && candidates.map(({ step }) => step.action).join() === ['navigate', ...expectedControls].join()) {
    candidates.forEach(({ step }, index) => mapped.set(stepKey(step), reference[index]));
  }
  const mapStep = (step) => mapped.get(stepKey(step)) ?? (step.action === 'navigate' && step.path === '/' ? 'navigate /page-1'
    : semanticRefs.get(stepKey(step)) ?? 'additional ' + step.action);
  const match = new Set(context.actions.map(({ step }) => JSON.stringify([stepKey(step), step.fixture, step.locator?.role])));
  const events = [];
  let accepted, usage, failureHint, approvalRequested = false, launchError = false;
  const config = `mcp_servers.userx={command=${JSON.stringify(process.execPath)},args=[${JSON.stringify(entry)}],env_vars=["USERX_EXTERNAL_TOKEN","USERX_PORT"],required=true,tools={submit_candidate={approval_mode="approve"},prepare_approval_request={approval_mode="approve"}}}`;
  const prompt = `Use only the UserX MCP tools in this local synthetic Baseline Tasks planning evaluation. Call list_projects, discover_applications, read_application_map and get_planning_context for ${projectId}. Draft a journey to ${id === 'add-task' ? 'add one task to the existing project' : 'create one project'}. Use each required form field and exact step objects from the reviewed context. Call submit_candidate with draft.steps and empty arrays for preconditions, uiOutcomes, savedEvidence, unknowns and expected. Then call prepare_approval_request using the returned candidateId. These calls prepare a local draft and a human-review request. Only a dashboard user can approve application execution. Do not call shell tools or use the filesystem. Call get_execution_status with the returned candidateId at the end.`;
  const child = spawn(codex, ['exec', '--json', '--ephemeral', '--ignore-user-config', '--sandbox', 'read-only',
    '--skip-git-repo-check', '-c', config, '-'], { env: { ...process.env, USERX_PORT: port }, signal: AbortSignal.timeout(210_000),
    stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
  const completion = once(child, 'close').catch(() => { launchError = true; return [null]; });
  child.stdin.on('error', () => {});
  child.stdin.end(prompt);
  let otherToolCalls = 0;
  for await (const line of createInterface({ input: child.stdout })) {
    let event;
    try { event = JSON.parse(line); } catch { continue; }
    if (event.type === 'turn.completed' && ['input_tokens', 'cached_input_tokens', 'output_tokens'].every((key) =>
      Number.isSafeInteger(event.usage?.[key]) && event.usage[key] >= 0)) usage = event.usage;
    if (event.type !== 'item.completed') continue;
    const { item } = event;
    if (item.type === 'agent_message' && typeof item.text === 'string') {
      if (/unavailable|exposed|not (?:present|available)|read.only/iu.test(item.text)) failureHint = 'agent reported a tool availability issue';
      if (/permission|denied|approval policy/iu.test(item.text)) failureHint = 'agent reported a permission issue';
    }
    if (item.type !== 'mcp_tool_call' || item.server !== 'userx') {
      if (['command_execution', 'mcp_tool_call', 'web_search'].includes(item.type)) otherToolCalls++;
      continue;
    }
    const success = item.status === 'completed' && !item.error && item.result?.isError !== true && item.result?.is_error !== true;
    const entry = { tool: item.tool, success };
    if (item.tool === 'submit_candidate') {
      const steps = item.arguments?.draft?.steps;
      if (Array.isArray(steps)) {
        entry.invalidActions = steps.filter((step) => !step || !match.has(JSON.stringify([stepKey(step), step.fixture, step.locator?.role]))).length;
        entry.steps = steps.map((step) => step && match.has(JSON.stringify([stepKey(step), step.fixture, step.locator?.role])) ? mapStep(step) : 'invalid');
        Object.assign(entry, score(entry.steps, reference));
      }
      const result = item.result?.structured_content ?? item.result?.structuredContent;
      if (success && result?.valid === true && entry.steps) accepted = entry;
    }
    if (item.tool === 'prepare_approval_request' && success) approvalRequested = true;
    events.push(entry);
  }
  const [exitCode] = await completion;
  return { evaluation: 'live-codex-mcp', case: id, inputMode: structural ? 'structural' : 'semantic', reference,
    deterministic, accepted: accepted ?? null, approvalRequested, otherToolCalls, calls: events,
    corrections: events.filter(({ tool, success }) => tool === 'submit_candidate' && !success).length,
    ...(usage && { usage }), exitCode, ...(launchError && { launchError }), ...(!accepted && failureHint && { failureHint }), execution: 'UNTESTED' };
}

import { mkdir, writeFile } from 'node:fs/promises';
import { createInterface } from 'node:readline/promises';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { anthropicPlan, instruction } from '../packages/local-product/anthropic.mjs';
import { candidate, planningContext } from '../packages/local-product/onboarding.mjs';
import { reviewedInput } from '../packages/local-product/model-context.mjs';
import { deterministicPlanner } from '../packages/assisted-journey/plan.mjs';
import { evaluateCodex } from './evaluate-userx-codex.mjs';

const mode = process.argv[2];
if (process.argv.length !== 3 || !['--live', '--fixture', '--external-codex'].includes(mode)) {
  process.stderr.write('Usage: node scripts/evaluate-first-time-agent.mjs --live|--fixture|--external-codex\n');
  process.exit(2);
}

const field = (name, form) => ({ name, form, role: 'textbox', type: 'text', field: true, required: true,
  locator: { name, role: 'textbox' } });
const button = (name, form) => ({ name, form, role: 'button', type: 'submit', submit: true,
  locator: { name, role: 'button' } });
const map = { pages: [{ path: '/', links: [], controls: [field('Project name', 0), button('Create project', 0),
  field('Task title', 1), field('Task marker', 1), button('Add task', 1)], forms: [{ method: 'GET', controls: 2 },
  { method: 'GET', controls: 3 }] }], observedReads: [], exploration: { persona: 'first-time', status: 'workflow-entry-found' } };
const cases = [
  { id: 'create-project', objective: 'Create a project in the synthetic workspace',
    reference: ['navigate /page-1', 'fill control-1-1', 'click control-1-2'] },
  { id: 'add-task', objective: 'Add a task to the existing synthetic project',
    reference: ['navigate /page-1', 'fill control-1-3', 'fill control-1-4', 'click control-1-5'] },
].map((testCase) => {
  const scope = { workflowId: testCase.id, objective: testCase.objective };
  const context = planningContext(scope, map);
  const semantic = { objective: testCase.objective, labels: [...context.refs].map(([ref, step]) =>
    ({ ref, label: step.name ?? 'Synthetic workspace' })) };
  return { ...testCase, scope, context, inputs: {
    structural: reviewedInput(context, 'structural', null), semantic: reviewedInput(context, 'semantic', semantic),
  } };
});

if (mode === '--live') {
  if (!process.env.ANTHROPIC_API_KEY || !/^[a-zA-Z0-9.-]{1,90}$/u.test(process.env.USERX_ANTHROPIC_MODEL ?? '')) {
    process.stderr.write('Configure ANTHROPIC_API_KEY and USERX_ANTHROPIC_MODEL in this PowerShell session.\n');
    process.exit(2);
  }
  process.stdout.write('Provider request previews\n' + instruction + '\n');
  for (const testCase of cases) for (const [inputMode, input] of Object.entries(testCase.inputs)) {
    process.stdout.write(testCase.id + ' / ' + inputMode + '\n' + JSON.stringify(input) + '\n');
  }
  if (!process.stdin.isTTY) {
    process.stderr.write('Live transmission requires review in an interactive terminal.\n');
    process.exit(2);
  }
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await prompt.question('Type SEND SYNTHETIC EVALUATION to authorize these four requests: ');
  prompt.close();
  if (answer !== 'SEND SYNTHETIC EVALUATION') process.exit(0);
}

function score(steps, expected) {
  const matrix = Array.from({ length: steps.length + 1 }, () => new Array(expected.length + 1).fill(0));
  for (let i = 0; i < steps.length; i++) for (let j = 0; j < expected.length; j++) {
    matrix[i + 1][j + 1] = steps[i] === expected[j] ? matrix[i][j] + 1 : Math.max(matrix[i][j + 1], matrix[i + 1][j]);
  }
  const correct = matrix[steps.length][expected.length];
  return { correctlyOrdered: correct, missing: expected.filter((step) => !steps.includes(step)),
    extraOrOutOfOrder: steps.length - correct, minimumEdits: expected.length + steps.length - 2 * correct };
}

const results = [];
if (mode === '--external-codex') {
  const testCase = cases.find(({ id }) => id === (process.env.USERX_EVALUATION_CASE ?? 'add-task'));
  if (!testCase) throw new Error('INVALID_EVALUATION_CASE');
  const raw = deterministicPlanner(testCase.context.input);
  const draft = candidate(testCase.context, raw, testCase.scope, map);
  const aliases = new Map([...testCase.context.refs].map(([id, step]) => [step, id]));
  const steps = draft.steps.map((step) => `${step.action} ${aliases.get(step)}`);
  const report = await evaluateCodex({ id: testCase.id, reference: testCase.reference, deterministic: { steps, ...score(steps, testCase.reference) }, score });
  const directory = resolve('.artifacts/first-time-user-agent');
  await mkdir(directory, { recursive: true });
  const file = resolve(directory, 'codex-evaluation-' + randomUUID() + '.json');
  await writeFile(file, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
  process.stdout.write(JSON.stringify(report, null, 2) + '\nSaved ' + file + '\n');
  process.exit(report.accepted && report.approvalRequested ? 0 : 1);
}
for (const testCase of cases) {
  for (const source of ['deterministic', 'structural', 'semantic']) {
    const start = performance.now();
    let metrics;
    let outcome;
    let generationError = null;
    let validationError = null;
    try {
      const useProvider = source !== 'deterministic' && mode === '--live';
      const raw = useProvider ? await anthropicPlan(testCase.inputs[source], {
        key: process.env.ANTHROPIC_API_KEY, model: process.env.USERX_ANTHROPIC_MODEL, onUsage: (entry) => { metrics = entry; },
      }) : source === 'semantic' ? { ...deterministicPlanner(testCase.context.input),
        steps: [{ action: 'navigate', path: '/unknown' }] } : deterministicPlanner(testCase.context.input);
      try {
        const validated = candidate(testCase.context, raw, testCase.scope, map);
        const ids = new Map([...testCase.context.refs].map(([alias, step]) => [step, alias]));
        const proposed = validated.steps.map((step) => step.action + ' ' + ids.get(step));
        outcome = { proposed, invalidActions: 0, ...score(proposed, testCase.reference) };
      } catch {
        validationError = 'INVALID_PROPOSAL';
        outcome = { proposed: null, invalidActions: null, ...score([], testCase.reference) };
      }
    } catch (error) {
      generationError = ['MODEL_UNAVAILABLE', 'MODEL_TIMEOUT', 'MODEL_REQUEST_FAILED', 'MODEL_INVALID_OUTPUT',
        'MODEL_INPUT_TOO_LARGE', 'CANCELLED'].includes(error?.message) ? error.message : 'EVALUATION_ERROR';
      outcome = { proposed: null, invalidActions: null, ...score([], testCase.reference) };
    }
    results.push({ case: testCase.id, source: source === 'deterministic' ? source : mode === '--fixture' ? 'fixture' : 'anthropic',
      inputMode: source === 'deterministic' ? null : source, reference: testCase.reference,
      ...outcome, generationError, validationError, providerCall: metrics ?? null, elapsedMs: Math.round(performance.now() - start) });
  }
}
const report = { evaluation: mode === '--live' ? 'live' : 'fixture', providerCalls: results.filter(({ providerCall }) => providerCall).length,
  referenceType: 'Developer-reviewed Baseline Tasks action worksheet',
  results, comparison: mode === '--live' ? cases.map(({ id }) => {
    const matching = results.filter((result) => result.case === id && result.source === 'anthropic');
    const structural = matching.find((result) => result.inputMode === 'structural');
    const semantic = matching.find((result) => result.inputMode === 'semantic');
    return { case: id, correctlyOrderedDelta: structural?.proposed && semantic?.proposed ?
      semantic.correctlyOrdered - structural.correctlyOrdered : null };
  }) : [] };
const directory = resolve('.artifacts/first-time-user-agent');
await mkdir(directory, { recursive: true });
const file = resolve(directory, 'model-evaluation-' + randomUUID() + '.json');
await writeFile(file, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
process.stdout.write(JSON.stringify(report, null, 2) + '\nSaved ' + file + '\n');
if (mode === '--live' && results.some(({ source, validationError, proposed }) => source === 'anthropic' && (validationError || !proposed))) {
  process.exitCode = 1;
}

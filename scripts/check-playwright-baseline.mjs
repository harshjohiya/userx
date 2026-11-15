import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const CASES = new Map([
  ['correct task persistence', { mode: 'correct', runner: 'passed', verdict: 'PASS' }],
  ['missing task after refresh', { mode: 'missing-after-refresh', runner: 'failed', verdict: 'FAIL' }],
  ['wrong owner and project', { mode: 'wrong-owner-project', runner: 'failed', verdict: 'FAIL' }],
  ['duplicate saved tasks', { mode: 'duplicate', runner: 'failed', verdict: 'FAIL' }],
  ['unavailable required observer', { mode: 'observer-unavailable', runner: 'skipped', verdict: 'INCONCLUSIVE' }],
  ['invalid fixture is rejected before journey', { mode: null, runner: 'skipped', verdict: 'INCONCLUSIVE; journey UNTESTED' }],
]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function requireCondition(condition, message) {
  if (!condition) throw new Error(message);
}

function specsIn(suites) {
  return suites.flatMap(suite => [...(suite.specs ?? []), ...specsIn(suite.suites ?? [])]);
}

function attachment(result, name) {
  const matches = result.attachments?.filter(item => item.name === name) ?? [];
  requireCondition(matches.length === 1, `expected exactly one ${name} attachment`);
  requireCondition(matches[0].contentType === 'application/json' && typeof matches[0].body === 'string', `${name} must have a JSON body`);
  const body = Buffer.from(matches[0].body, 'base64').toString('utf8');
  requireCondition(!/"(?:password|observerKey|x-observer-key|baseline_session)"/i.test(body), `${name} contains a secret field`);
  return JSON.parse(body);
}

function artifact(result, name, contentType) {
  const matches = result.attachments?.filter(item => item.name === name) ?? [];
  requireCondition(matches.length === 1, `expected exactly one ${name} artifact`);
  requireCondition(matches[0].contentType === contentType, `${name} has wrong content type`);
  requireCondition((typeof matches[0].path === 'string' && existsSync(matches[0].path)) || typeof matches[0].body === 'string', `${name} artifact is missing`);
}

function checkStatus(test, result, runner) {
  requireCondition(test.expectedStatus === (runner === 'skipped' ? 'skipped' : 'passed'), `wrong Playwright expectedStatus`);
  requireCondition(test.status === (runner === 'failed' ? 'unexpected' : runner === 'passed' ? 'expected' : 'skipped'), `wrong Playwright aggregate status`);
  requireCondition(result.status === runner && result.retry === 0, `wrong runner result or retry`);
  requireCondition(Number.isFinite(result.duration) && result.duration >= 0, `invalid test duration`);
  if (runner === 'failed') requireCondition(result.errors?.length === 1, `business failure needs one assertion error`);
  else requireCondition((result.errors?.length ?? 0) === 0, `unexpected runner error`);
  artifact(result, 'trace', 'application/zip');
  if (runner === 'failed') artifact(result, 'screenshot', 'image/png');
}

function checkSkip(test, prefix) {
  const skips = test.annotations?.filter(item => item.type === 'skip') ?? [];
  requireCondition(skips.length === 1 && skips[0].description === prefix, `missing or wrong skip reason`);
}

function checkCommonObservation(data, mode, runIds) {
  requireCondition(data.mode === mode && data.fixture?.selectedMode === mode && data.fixture?.acceptedStatus === 201, `selected fixture mode was not confirmed`);
  requireCondition(typeof data.runId === 'string' && UUID.test(data.runId) && !runIds.has(data.runId), `missing, invalid or reused run ID`);
  runIds.add(data.runId);
  const expected = data.expected;
  const actual = data.actual;
  requireCondition(expected?.uiCount === 1 && expected.apiCount === 1 && expected.marker === data.runId, `declared count or marker changed`);
  requireCondition(expected.title === `Publish launch notes ${data.runId}` && UUID.test(expected.ownerId) && UUID.test(expected.projectId), `declared title/owner/project is invalid`);
  requireCondition(Array.isArray(data.evidence) && data.evidence.includes('refreshed DOM') && data.evidence.includes('authorized read-only API'), `observation sources missing`);
  requireCondition(Number.isInteger(actual?.uiCount) && actual.uiCount >= 0 && Number.isInteger(actual.matchingUiCount) && actual.matchingUiCount >= 0, `refreshed UI counts missing`);
  requireCondition(Array.isArray(actual.uiMarkers) && actual.uiMarkers.length === actual.uiCount && actual.uiMarkers.every(marker => marker === data.runId), `refreshed UI marker evidence missing or wrong`);
  return { expected, actual };
}

function checkTask(task, expected, owner = expected.ownerId, project = expected.projectId) {
  requireCondition(task && UUID.test(task.id) && task.marker === expected.marker && task.title === expected.title && task.ownerId === owner && task.projectId === project, `saved task fields do not match case expectation`);
}

function cleanError(result) {
  return result.errors?.[0]?.message?.replace(/\x1b\[[0-9;]*m/g, '') ?? '';
}

function checkCase(name, test, result, runIds) {
  const definition = CASES.get(name);
  checkStatus(test, result, definition.runner);
  if (name === 'invalid fixture is rejected before journey') {
    const data = attachment(result, 'fixture-preflight');
    requireCondition(data.submittedRunId === '-'.repeat(36) && data.actualStatus === 400 && data.actual?.error === 'Invalid or reused fixture', `invalid fixture was not rejected`);
    requireCondition(data.researchClassification === definition.verdict && !result.attachments.some(item => item.name === 'outcome-observation'), `invalid fixture was misclassified or journey ran`);
    checkSkip(test, 'Fixture preflight rejected invalid run ID; business journey untested');
    return;
  }
  const data = attachment(result, 'outcome-observation');
  const { expected, actual } = checkCommonObservation(data, definition.mode, runIds);
  if (name === 'unavailable required observer') {
    requireCondition(actual.uiCount === 1 && actual.matchingUiCount === 1 && actual.apiStatus === 503 && actual.tasks === null && actual.observerError === 'Required observer did not return HTTP 200', `observer case lacks required 503 observation`);
    artifact(result, 'observer-unavailable-screenshot', 'image/png');
    checkSkip(test, 'Required read observer unavailable or invalid (503); saved outcome is inconclusive');
    return;
  }
  requireCondition(actual.apiStatus === 200 && Array.isArray(actual.tasks) && actual.observerError === undefined, `required read API evidence missing`);
  const error = cleanError(result);
  if (name === 'missing task after refresh') {
    requireCondition(actual.uiCount === 0 && actual.matchingUiCount === 0 && actual.tasks.length === 0, `missing-task fault did not fire`);
    requireCondition(error.includes('Task must remain visible under the project after browser refresh') && error.includes('toBeVisible() failed') && error.includes('element(s) not found'), `wrong business failure reason for missing task`);
  } else if (name === 'wrong owner and project') {
    requireCondition(actual.uiCount === 1 && actual.matchingUiCount === 1 && actual.tasks.length === 1, `wrong-owner case count changed`);
    checkTask(actual.tasks[0], expected, 'other-user', 'other-project');
    requireCondition(error.includes('toMatchObject') && error.includes('other-user') && error.includes('other-project'), `wrong business failure reason for ownership`);
  } else if (name === 'duplicate saved tasks') {
    requireCondition(actual.uiCount === 1 && actual.matchingUiCount === 1 && actual.tasks.length === 2 && actual.tasks[0].id !== actual.tasks[1].id, `duplicate fault did not fire`);
    actual.tasks.forEach(task => checkTask(task, expected));
    requireCondition(error.includes('toHaveLength') && error.includes('Expected length: 1') && error.includes('Received length: 2'), `wrong business failure reason for duplicate`);
  } else {
    requireCondition(actual.uiCount === 1 && actual.matchingUiCount === 1 && actual.tasks.length === 1, `correct case count changed`);
    checkTask(actual.tasks[0], expected);
  }
}

export function checkReport(report) {
  const errors = [];
  const cases = [];
  const runIds = new Set();
  const specs = specsIn(report?.suites ?? []);
  const seen = new Set();
  for (const spec of specs) {
    if (!CASES.has(spec.title)) { errors.push(`unexpected test case: ${spec.title}`); continue; }
    if (seen.has(spec.title)) { errors.push(`duplicate test case: ${spec.title}`); continue; }
    seen.add(spec.title);
    const definition = CASES.get(spec.title);
    try {
      requireCondition(spec.tests?.length === 1 && spec.tests[0].results?.length === 1, `expected exactly one attempt`);
      const test = spec.tests[0];
      const result = test.results[0];
      checkCase(spec.title, test, result, runIds);
      cases.push({ name: spec.title, runner: result.status, research: definition.verdict, durationMs: result.duration });
    } catch (error) {
      errors.push(`${spec.title}: ${error.message}`);
    }
  }
  for (const name of CASES.keys()) if (!seen.has(name)) errors.push(`missing test case: ${name}`);
  if (report.stats?.expected !== 1 || report.stats?.unexpected !== 3 || report.stats?.skipped !== 2 || report.stats?.flaky !== 0) errors.push('wrong Playwright suite totals');
  if (!Array.isArray(report.errors) || report.errors.length !== 0) errors.push('top-level runner errors present');
  return { ok: errors.length === 0, cases, errors };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  try {
    const path = process.argv[2] ?? 'test-results/baseline.json';
    const checked = checkReport(JSON.parse(readFileSync(path, 'utf8')));
    for (const item of checked.cases) console.log(`${item.name}: Playwright ${item.runner}; research ${item.research}; ${item.durationMs} ms`);
    for (const error of checked.errors) console.error(`CHECK FAILED: ${error}`);
    if (checked.ok) console.log('Expected six-case matrix reproduced. Playwright failures remain failures.');
    process.exitCode = checked.ok ? 0 : 1;
  } catch (error) {
    console.error(`CHECK FAILED: ${error.message}`);
    process.exitCode = 1;
  }
}

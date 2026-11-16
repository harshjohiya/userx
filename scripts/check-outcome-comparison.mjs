import { readFileSync } from 'node:fs';
import { checkReport as checkNativeReport } from './check-playwright-baseline.mjs';

const native = JSON.parse(readFileSync('test-results/baseline.json', 'utf8'));
const helper = JSON.parse(readFileSync('test-results/helper-experiment.json', 'utf8'));
const nativeCheck = checkNativeReport(native);
if (!nativeCheck.ok) throw new Error(`Native baseline invalid: ${nativeCheck.errors.join('; ')}`);

const definitions = new Map([
  ['correct task persistence', ['correct', 'PASS', 'ALL_REQUIRED_EVIDENCE_MATCHED', 1, 200, 1]],
  ['missing task after refresh', ['missing-after-refresh', 'FAIL', 'UI_COUNT_OR_TITLE', 0, 200, 0]],
  ['wrong owner and project', ['wrong-owner-project', 'FAIL', 'STORED_FIELDS', 1, 200, 1]],
  ['duplicate saved tasks', ['duplicate', 'FAIL', 'STORED_COUNT', 1, 200, 2]],
  ['unavailable required observer', ['observer-unavailable', 'INCONCLUSIVE', 'REQUIRED_READ_UNAVAILABLE_OR_INVALID', 1, 503, null]],
  ['invalid fixture is rejected before journey', ['invalid-fixture', 'INCONCLUSIVE', 'FIXTURE_REJECTED', null, 400, null]],
]);
function requireTrue(value, message) {
  if (!value) throw new Error(`B/C comparison failed: ${message}`);
}
function flatten(suites) {
  return suites.flatMap(suite => [...(suite.specs ?? []), ...flatten(suite.suites ?? [])]);
}
requireTrue(helper.stats?.expected === 6 && helper.stats?.unexpected === 0 && helper.stats?.skipped === 0 && helper.stats?.flaky === 0, 'helper runner totals invalid');
requireTrue(Array.isArray(helper.errors) && helper.errors.length === 0, 'helper top-level errors present');
const specs = flatten(helper.suites ?? []);
requireTrue(specs.length === 6, 'expected exactly six helper specs');
const seen = new Set();
const ids = new Set();
for (const spec of specs) {
  const def = definitions.get(spec.title);
  requireTrue(Boolean(def) && !seen.has(spec.title), `unknown or duplicate: ${spec.title}`);
  seen.add(spec.title);
  const [mode, verdict, reason, uiCount, apiStatus, count] = def;
  const tst = spec.tests?.[0], result = tst?.results?.[0];
  requireTrue(spec.tests?.length === 1 && tst?.results?.length === 1 &&
    tst.status === 'expected' && result?.status === 'passed' && result.retry === 0 &&
    (result.errors?.length ?? 0) === 0, `unexpected runner status: ${spec.title}`);
  const attachments = result.attachments?.filter(a => a.name === 'helper-evidence') ?? [];
  requireTrue(attachments.length === 1 && attachments[0].contentType === 'application/json' &&
    typeof attachments[0].body === 'string', `missing evidence attachment: ${spec.title}`);
  const payload = Buffer.from(attachments[0].body, 'base64').toString('utf8');
  requireTrue(!/"(?:password|observerKey|x-observer-key|baseline_session)"/i.test(payload), 'secret key found in B attachment');
  const data = JSON.parse(payload);
  requireTrue(data.mode === mode && data.decision?.verdict === verdict &&
    data.decision?.reason === reason && data.decision?.journey === (mode === 'invalid-fixture' ? 'UNTESTED' : 'EXECUTED'),
    `wrong classification: ${spec.title}`);
  if (mode === 'invalid-fixture') {
    requireTrue(data.status === 400 && !data.evidence, 'invalid fixture did not stop before journey');
    continue;
  }
  const e = data.evidence;
  requireTrue(typeof data.runId === 'string' && !ids.has(data.runId), 'reused or missing run ID');
  ids.add(data.runId);
  requireTrue(e?.expected?.marker === data.runId && e.expected.title === `Publish launch notes ${data.runId}` &&
    typeof e.expected.ownerId === 'string' && typeof e.expected.projectId === 'string', 'invalid declared contract');
  requireTrue(e.ui?.count === uiCount && e.ui?.matchingTitleCount === uiCount &&
    e.ui?.markers?.length === uiCount && e.ui.markers.every(m => m === data.runId),
    `wrong UI observation: ${spec.title}`);
  requireTrue(e.read?.status === apiStatus, `wrong API HTTP status: ${spec.title}`);
  if (apiStatus === 503) {
    requireTrue(e.read.tasks === null && typeof e.read.error === 'string', 'unavailable read falsely treated as valid');
  } else {
    requireTrue(Array.isArray(e.read.tasks) && e.read.tasks.length === count, `wrong saved count: ${spec.title}`);
    for (const task of e.read.tasks) {
      requireTrue(task.marker === data.runId && task.title === e.expected.title &&
        typeof task.id === 'string' && task.id.length > 0, 'invalid saved row');
      if (mode === 'wrong-owner-project') {
        requireTrue(task.ownerId === 'other-user' && task.projectId === 'other-project', 'wrong-owner defect not exercised');
      } else {
        requireTrue(task.ownerId === e.expected.ownerId && task.projectId === e.expected.projectId, 'wrong saved scope');
      }
    }
    if (mode === 'duplicate') requireTrue(e.read.tasks[0].id !== e.read.tasks[1].id, 'duplicate not distinct');
  }
}
for (const key of definitions.keys()) requireTrue(seen.has(key), `missing B test: ${key}`);
const nativeMatrix = new Map(nativeCheck.cases.map(c => [c.name, c.research]));
for (const [name, [, verdict]] of definitions) requireTrue(nativeMatrix.get(name) === (name === 'invalid fixture is rejected before journey' ? 'INCONCLUSIVE; journey UNTESTED' : verdict), `C/B research disagreement: ${name}`);
console.log('B/C comparison ACCEPTED: same six seeded outcomes, zero false PASS, required observer gap remains INCONCLUSIVE.');
console.log('C runner: 1 passed, 3 failed, 2 skipped (expected); B runner: 6 passed (verdict assertions). Runner statuses are NOT directly comparable.');
console.log('No developer-time reduction, API generality, real-app accuracy or demand claim follows from these synthetic runs.');

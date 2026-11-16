import { readFileSync } from 'node:fs';

const matrix = [
  { arm: 'C', report: 'test-results/vikunja-fault-native.json', expected: 0, unexpected: 2, prefix: 'Fault C:' },
  { arm: 'B', report: 'test-results/vikunja-fault-helper.json', expected: 2, unexpected: 0, prefix: 'Fault B:' },
];
const assert = (ok, message) => { if (!ok) throw new Error('Controlled fault verification failed: ' + message); };
function flatten(suites) {
  return suites.flatMap(suite => [...(suite.specs ?? []), ...flatten(suite.suites ?? [])]);
}
const observed = new Map();
const markers = new Set();
for (const arm of matrix) {
  const report = JSON.parse(readFileSync(arm.report, 'utf8'));
  assert(!report.errors?.length, arm.arm + ': runner infrastructure errors');
  assert(report.stats?.expected === arm.expected && report.stats?.unexpected === arm.unexpected &&
    report.stats?.flaky === 0 && report.stats?.skipped === 0, arm.arm + ': wrong status totals');
  const specs = flatten(report.suites ?? []);
  assert(specs.length === 2, arm.arm + ': expected exactly two scenarios');
  for (const spec of specs) {
    assert(spec.title.startsWith(arm.prefix), arm.arm + ': unexpected test ' + spec.title);
    const mode = spec.title.includes('duplicate persisted') ? 'duplicate' :
      spec.title.includes('missing persisted') ? 'missing' : null;
    assert(mode !== null && !observed.has(arm.arm + ':' + mode), 'missing or duplicate mode');
    const tst = spec.tests?.[0], result = tst?.results?.[0];
    assert(spec.tests?.length === 1 && tst?.results?.length === 1 && result?.retry === 0,
      arm.arm + ': tests did not execute exactly once');
    assert(tst.status === (arm.arm === 'C' ? 'unexpected' : 'expected'), arm.arm + ': wrong Playwright classification');
    assert(result.status === (arm.arm === 'C' ? 'failed' : 'passed'), arm.arm + ': wrong raw test result');
    if (arm.arm === 'C') {
      const errorText = [result.error?.message, ...(result.errors ?? []).map(err => err.message)].join(' ');
      assert(errorText.includes('Business contract: exactly one saved task') &&
        /toHaveLength|to have length/i.test(errorText),
        'native failure was not caused by the required saved-count business assertion');
    } else assert((result.errors ?? []).length === 0, 'helper had unexpected runner errors');

    const attachments = result.attachments?.filter(a => a.name === 'controlled-fault-evidence') ?? [];
    assert(attachments.length === 1 && attachments[0].contentType === 'application/json' &&
      typeof attachments[0].body === 'string', arm.arm + ': evidence attachment missing');
    const body = Buffer.from(attachments[0].body, 'base64').toString('utf8');
    assert(!/"(?:password|token|email|authorization|cookie|secret)"/i.test(body), 'secret field in evidence');
    const data = JSON.parse(body);
    assert(data.arm === arm.arm && data.mode === mode, 'mismatched arm/mode in evidence');
    const seed = data.seed, evidence = data.evidence;
    assert(seed?.mode === mode && seed?.beforeCount === 1 &&
      seed.afterCount === (mode === 'duplicate' ? 2 : 0) &&
      /^\d+$/.test(seed.originalTaskId) &&
      [200, 201, 204].includes(seed.mutationHttpStatus),
      'real-app mutation not proven');
    assert(mode === 'duplicate' ? /^\d+$/.test(seed.alteredTaskId) &&
      seed.alteredTaskId !== seed.originalTaskId : seed.alteredTaskId === null,
      'mutated task identities invalid');
    assert(evidence?.expected && typeof evidence.expected.marker === 'string' &&
      typeof evidence.expected.title === 'string' && evidence.expected.title.endsWith(evidence.expected.marker) &&
      /^\d+$/.test(evidence.expected.ownerId) && /^\d+$/.test(evidence.expected.projectId),
      'missing exact business contract');
    assert(!markers.has(evidence.expected.marker), 'reused fixture marker across independent runs');
    markers.add(evidence.expected.marker);
    const count = mode === 'duplicate' ? 2 : 0;
    assert(evidence.ui?.count === count && evidence.ui?.matchingTitleCount === count &&
      evidence.ui?.markers?.length === count &&
      evidence.ui.markers.every(marker => marker === evidence.expected.marker),
      'refreshed UI observation not actually contradictory');
    assert(evidence.read?.status === 200 && evidence.read.tasks?.length === count,
      'authorized persisted read not contradictory');
    for (const task of evidence.read.tasks) {
      assert(task.marker === evidence.expected.marker && task.title === evidence.expected.title &&
        task.ownerId === evidence.expected.ownerId && task.projectId === evidence.expected.projectId &&
        /^\d+$/.test(task.id), 'incorrect saved task fields');
    }
    if (mode === 'duplicate') {
      const ids = new Set(evidence.read.tasks.map(t => t.id));
      assert(ids.size === 2 && ids.has(seed.originalTaskId) && ids.has(seed.alteredTaskId),
        'persisted duplicate did not contain distinct expected task IDs');
    }
    if (arm.arm === 'B') {
      assert(data.decision?.verdict === 'FAIL' && data.decision?.reason === 'UI_COUNT_OR_TITLE' &&
        data.decision?.journey === 'EXECUTED', 'helper did not classify known-bad real app as FAIL');
    } else assert(!data.decision, 'native control contaminated with helper classifier');
    observed.set(arm.arm + ':' + mode, { verdict: 'FAIL', count });
  }
}
for (const mode of ['duplicate', 'missing']) {
  assert(observed.has('C:' + mode) && observed.has('B:' + mode), 'missing mirrored real-app control: ' + mode);
  assert(observed.get('C:' + mode).count === observed.get('B:' + mode).count, 'different observed saved counts');
}
console.log('Real-app fault gate ACCEPTED: Vikunja persisted duplicate (2) and missing (0) seeded correctly in both C and B.');
console.log('Native C: 2 intentional failed assertions; helper B: 2 passing tests that assert research FAIL. No false PASS on four exercised defect cases.');
console.log('This is controlled test-only corruption through a legitimate app API, NOT a vulnerability or genuine Vikunja defect. No developer time or product demand measured.');

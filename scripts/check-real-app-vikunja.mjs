import { readFileSync } from 'node:fs';

const arms = [
  ['C', 'test-results/vikunja-native.json', ['C: correct task outcome on Vikunja', 'C: required observer unavailable is not a saved-state PASS']],
  ['B', 'test-results/vikunja-helper.json', ['B: correct task outcome on Vikunja', 'B: required observer unavailable gives INCONCLUSIVE, not PASS']],
];
function check(ok, why) {
  if (!ok) throw new Error(`Vikunja pilot rejected: ${why}`);
}
function flatten(suites) {
  return suites.flatMap(suite => [...(suite.specs ?? []), ...flatten(suite.suites ?? [])]);
}
const perArm = new Map();
for (const [arm, file, names] of arms) {
  const report = JSON.parse(readFileSync(file, 'utf8'));
  check(!report.errors?.length, `${arm}: unexpected runner errors`);
  check(report.stats?.expected === (arm === 'C' ? 1 : 2), `${arm}: passed totals wrong`);
  check(report.stats?.skipped === (arm === 'C' ? 1 : 0), `${arm}: skipped totals wrong`);
  check(report.stats?.unexpected === 0 && report.stats?.flaky === 0, `${arm}: unexpected/flaky cases`);
  const specs = flatten(report.suites ?? []);
  check(specs.length === 2, `${arm}: required exactly two tests`);
  const cases = new Map();
  for (const spec of specs) {
    check(names.includes(spec.title) && !cases.has(spec.title), `${arm}: extra or duplicate case ${spec.title}`);
    const result = spec.tests?.[0]?.results?.[0];
    check(spec.tests?.length === 1 && spec.tests[0].results?.length === 1 && result,
      `${arm}: missing test execution`);
    check(!result.errors?.length, `${arm}: unexpected assertion errors`);
    const expectSkip = arm === 'C' && spec.title.includes('observer unavailable');
    check(result.status === (expectSkip ? 'skipped' : 'passed'), `${arm}: bad runner status ${spec.title}`);
    const evidence = result.attachments?.filter(a => a.name === 'real-app-observation') ?? [];
    check(evidence.length === 1 && evidence[0].contentType === 'application/json' && evidence[0].body,
      `${arm}: required evidence absent`);
    const text = Buffer.from(evidence[0].body, 'base64').toString('utf8');
    check(!/"(?:token|password|email|authorization|secret|cookie)"/i.test(text), `${arm}: secret field leaked`);
    const data = JSON.parse(text);
    check(data.arm === arm, `${arm}: incorrect source in attachment`);
    const missing = spec.title.includes('observer unavailable');
    check(data.case === (missing ? 'observer-unavailable' : 'correct'), `${arm}: wrong case tag`);
    check(data.expected && typeof data.expected.marker === 'string' &&
      typeof data.expected.title === 'string' && data.expected.title.endsWith(data.expected.marker) &&
      /^\d+$/.test(data.expected.ownerId) && /^\d+$/.test(data.expected.projectId),
      `${arm}: invalid expected contract`);
    check(data.ui?.count === 1 && data.ui?.matchingTitleCount === 1 &&
      data.ui?.markers?.length === 1 && data.ui.markers[0] === data.expected.marker,
      `${arm}: refreshed UI observation mismatch`);
    if (missing) {
      check(data.read?.status === 401 && data.read?.tasks === null && typeof data.read.error === 'string',
        `${arm}: required missing observer was not proven`);
      if (arm === 'C') check(data.research === 'INCONCLUSIVE', 'C: mislabeled absent observer');
      else check(data.result?.verdict === 'INCONCLUSIVE' &&
        data.result.reason === 'REQUIRED_READ_UNAVAILABLE_OR_INVALID', 'B: absent observer treated as success');
    } else {
      check(data.read?.status === 200 && data.read.tasks?.length === 1,
        `${arm}: required authorized read invalid`);
      const task = data.read.tasks[0];
      check(task.marker === data.expected.marker && task.title === data.expected.title &&
        task.ownerId === data.expected.ownerId && task.projectId === data.expected.projectId &&
        typeof task.id === 'string' && /^\d+$/.test(task.id), `${arm}: incorrect saved task`);
      if (arm === 'B') check(data.result?.verdict === 'PASS' &&
        data.result.reason === 'ALL_REQUIRED_EVIDENCE_MATCHED', 'B: unexpected correct-case verdict');
    }
    cases.set(spec.title, data);
  }
  for (const name of names) check(cases.has(name), `${arm}: missing ${name}`);
  perArm.set(arm, cases);
}
console.log('Vikunja real-app technical smoke: C and B confirmed task persistence through UI + authorized API; both avoid false PASS when observer authentication fails.');
console.log('Evidence scope: Vikunja v2.8.0 SQLite-backed app, API read is a distinct HTTP path, not a direct database transaction/durability proof.');
console.log('No controlled business defect injected, developer timing or adoption shown. Assessment NEEDS CLARIFICATION unchanged.');

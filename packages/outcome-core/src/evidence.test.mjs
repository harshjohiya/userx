import assert from 'node:assert/strict';
import test from 'node:test';
import { classifyEvidence } from './evidence.ts';

function fixture() {
  const expected = [
    { id: 'list', role: 'ui', count: 1, fields: { title: 'Synthetic' } },
    { id: 'files', role: 'saved', count: 0 },
    { id: 'index', role: 'saved', count: 2, fields: { active: true } },
  ];
  const records = [[{ title: 'Synthetic' }], [], [{ active: true }, { active: true }]];
  const observations = expected.map(({ id, role }, index) => ({ id, role, status: 'ok',
    authorized: true, independentOfAction: true, scoped: true, fresh: true, complete: true,
    ...(role === 'ui' ? { refreshed: true } : {}), records: records[index] }));
  return { journey: 'EXECUTED', expected, observations };
}

test('all required sources match with separate counts and fields', () => {
  const input = fixture();
  assert.deepEqual(classifyEvidence(input), {
    verdict: 'PASS', journey: 'EXECUTED', reason: 'ALL_REQUIRED_EVIDENCE_MATCHED', source: null,
    assessments: input.expected.map(({ role }, i) => ({ ref: `source-${i + 1}`, role, check: 'MATCH', reason: 'SOURCE_MATCHED' })),
  });
  input.expected[2] = { id: 'index', role: 'saved', count: 2 };
  assert.equal(classifyEvidence(input).verdict, 'PASS', 'positive count-only contract');
});

for (const [name, edit, verdict, reason, source] of [
  ['wrong count', (i) => i.observations[1].records.push({}), 'FAIL', 'SOURCE_COUNT_MISMATCH', 'source-2'],
  ['wrong fields', (i) => i.observations[2].records[0].active = false, 'FAIL', 'SOURCE_FIELD_MISMATCH', 'source-3'],
  ['missing required fields', (i) => delete i.observations[2].records[0].active, 'INCONCLUSIVE', 'SOURCE_FIELD_MISSING', 'source-3'],
  ['required source omitted', (i) => i.observations.splice(1, 1), 'INCONCLUSIVE', 'SOURCE_MISSING', 'source-2'],
  ['duplicate declaration', (i) => i.expected.push(i.expected[1]), 'INCONCLUSIVE', 'DUPLICATE_DECLARATION', null],
  ['duplicate observation', (i) => i.observations.push(i.observations[1]), 'INCONCLUSIVE', 'SOURCE_DUPLICATE', 'source-2'],
  ['unexpected observation', (i) => i.observations.push({ ...i.observations[1], id: 'unknown' }), 'INCONCLUSIVE', 'UNEXPECTED_OBSERVATION', null],
  ['malformed observation envelope', (i) => i.observations.push(null), 'INCONCLUSIVE', 'INVALID_OBSERVATIONS', null],
  ['role mismatch', (i) => i.observations[1].role = 'ui', 'INCONCLUSIVE', 'SOURCE_INVALID', 'source-2'],
  ['unauthorized status', (i) => i.observations[1].status = 'unauthorized', 'INCONCLUSIVE', 'SOURCE_UNAUTHORIZED', 'source-2'],
  ['unauthorized flag', (i) => i.observations[1].authorized = false, 'INCONCLUSIVE', 'SOURCE_UNAUTHORIZED', 'source-2'],
  ['action response supplied as read', (i) => i.observations[1].independentOfAction = false, 'INCONCLUSIVE', 'SOURCE_NOT_INDEPENDENT', 'source-2'],
  ['unscoped read', (i) => i.observations[1].scoped = false, 'INCONCLUSIVE', 'SOURCE_UNSCOPED', 'source-2'],
  ['stale evidence', (i) => i.observations[1].fresh = false, 'INCONCLUSIVE', 'SOURCE_STALE', 'source-2'],
  ['incomplete nonempty evidence', (i) => i.observations[2].complete = false, 'INCONCLUSIVE', 'SOURCE_INCOMPLETE', 'source-3'],
  ['incomplete empty evidence', (i) => i.observations[1].complete = false, 'INCONCLUSIVE', 'SOURCE_INCOMPLETE', 'source-2'],
  ['unavailable empty evidence', (i) => i.observations[1].status = 'unavailable', 'INCONCLUSIVE', 'SOURCE_UNAVAILABLE', 'source-2'],
  ['malformed record', (i) => i.observations[1].records = [null], 'INCONCLUSIVE', 'SOURCE_INVALID', 'source-2'],
  ['nested record', (i) => i.observations[2].records[0].extra = { nested: true }, 'INCONCLUSIVE', 'SOURCE_INVALID', 'source-3'],
  ['non-finite scalar', (i) => i.observations[2].records[0].active = Infinity, 'INCONCLUSIVE', 'SOURCE_INVALID', 'source-3'],
  ['UI without refresh', (i) => i.observations[0].refreshed = false, 'INCONCLUSIVE', 'UI_NOT_REFRESHED', 'source-1'],
  ['valid UI contradiction', (i) => i.observations[0].records = [], 'FAIL', 'SOURCE_COUNT_MISMATCH', 'source-1'],
  ['invalid count', (i) => i.expected[1].count = -1, 'INCONCLUSIVE', 'INVALID_CONTRACT', null],
  ['empty declaration', (i) => i.expected = [], 'INCONCLUSIVE', 'INVALID_CONTRACT', null],
]) {
  test(name, () => {
    const input = fixture();
    edit(input);
    const result = classifyEvidence(input);
    assert.deepEqual([result.verdict, result.reason, result.source], [verdict, reason, source]);
  });
}

test('keeps simultaneous mismatches and uses declaration order inside saved precedence', () => {
  const input = fixture();
  input.observations[0].records = [];
  input.observations[1].records = [{}];
  input.observations[2].records[0].active = false;
  const result = classifyEvidence(input);
  assert.equal(result.verdict, 'FAIL');
  assert.equal(result.source, 'source-2');
  assert.deepEqual(result.assessments.map(({ check }) => check), ['MISMATCH', 'MISMATCH', 'MISMATCH']);
  input.observations.reverse();
  assert.deepEqual(classifyEvidence(input), result);
});

test('trusted saved contradiction outranks an unavailable source and malformed extra evidence', () => {
  const input = fixture();
  input.observations[1].status = 'unavailable';
  input.observations[2].records[0].active = false;
  input.observations.push(null);
  const result = classifyEvidence(input);
  assert.equal(result.verdict, 'FAIL');
  assert.equal(result.source, 'source-3');
  assert.deepEqual(result.assessments.map(({ check }) => check), ['MATCH', 'UNKNOWN', 'MISMATCH']);
});

test('required unknown saved evidence outranks a UI contradiction', () => {
  const input = fixture();
  input.observations[0].records = [];
  input.observations[2].status = 'unavailable';
  const result = classifyEvidence(input);
  assert.equal(result.verdict, 'INCONCLUSIVE');
  assert.equal(result.source, 'source-3');
  assert.equal(result.assessments[0].check, 'MISMATCH');
});

test('unexecuted and invalid journeys cannot verify sources', () => {
  const input = fixture();
  assert.deepEqual(classifyEvidence({ ...input, journey: 'UNTESTED' }), {
    journey: 'UNTESTED', verdict: 'INCONCLUSIVE', reason: 'JOURNEY_UNTESTED', source: null, assessments: [],
  });
  assert.equal(classifyEvidence({ ...input, journey: 'PENDING' }).reason, 'INVALID_JOURNEY');
});

test('inherited properties, accessors, sparse records and sparse observation lists fail closed', () => {
  let invoked = 0;
  for (const records of [Array(2), [Object.create({ active: true }), { active: true }],
    [{ get active() { invoked++; return true; } }, { active: true }],
    Object.defineProperty([{ active: true }, { active: true }], '0', { get() { invoked++; return { active: true }; } })]) {
    const input = fixture();
    input.observations[2].records = records;
    assert.equal(classifyEvidence(input).reason, 'SOURCE_INVALID');
  }
  for (const observation of [Object.create(fixture().observations[1]),
    { ...fixture().observations[1], get complete() { invoked++; return true; } }]) {
    const input = fixture();
    input.observations[1] = observation;
    assert.equal(classifyEvidence(input).verdict, 'INCONCLUSIVE');
  }
  const input = fixture();
  delete input.observations[1];
  assert.equal(classifyEvidence(input).reason, 'INVALID_OBSERVATIONS');
  assert.equal(invoked, 0);
});

test('input mutation cannot alter emitted decisions, and source data and thrown errors are redacted', () => {
  const input = fixture();
  const sentinel = 'PRIVATE_SENTINEL';
  input.expected[2].id = `${sentinel}:https://example.test/token`;
  input.observations[2].id = input.expected[2].id;
  input.expected[2].fields = { [`${sentinel}_FIELD`]: `${sentinel}_EXPECTED` };
  input.observations[2].records = [{ [`${sentinel}_FIELD`]: `${sentinel}_ROW` }, { [`${sentinel}_FIELD`]: 'x' }];
  const exposed = classifyEvidence(input);
  const snapshot = JSON.stringify(exposed);
  assert.equal(exposed.verdict, 'FAIL');
  input.expected[2].fields = {};
  input.observations[2].records.length = 0;
  assert.equal(JSON.stringify(exposed), snapshot);
  assert(!snapshot.includes(sentinel));
  const thrown = classifyEvidence(new Proxy(input, { getPrototypeOf() { throw Error(sentinel); } }));
  assert.equal(thrown.reason, 'INVALID_INPUT');
  assert(!JSON.stringify(thrown).includes(sentinel));
});

import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { classifyOutcome } from './index.ts';

function fresh() {
  return {
    journey: 'EXECUTED',
    expected: {
      count: 1,
      savedFields: { marker: 'm1', title: 'New item', ownerId: 'u1', workspaceId: 'w1' },
      uiFields: { marker: 'm1', title: 'New item' },
    },
    ui: { refreshed: true, records: [{ marker: 'm1', title: 'New item' }] },
    saved: {
      status: 'ok', authorized: true, independentOfAction: true,
      records: [{ marker: 'm1', title: 'New item', ownerId: 'u1', workspaceId: 'w1' }],
    },
  };
}
test('valid authorized saved state and post-refresh UI pass', () => {
  const r = classifyOutcome(fresh());
  assert.deepEqual(r, { verdict: 'PASS', journey: 'EXECUTED',
    reason: 'ALL_REQUIRED_EVIDENCE_MATCHED', source: 'both',
    checks: { ui: 'MATCH', saved: 'MATCH' } });
});

const cases = [
  ['missing saved row', x => { x.saved.records = []; x.ui.records = []; }, 'FAIL', 'READ_COUNT_MISMATCH'],
  ['duplicate saved row', x => { x.saved.records.push({ ...x.saved.records[0] }); }, 'FAIL', 'READ_COUNT_MISMATCH'],
  ['wrong owner', x => { x.saved.records[0].ownerId = 'other'; }, 'FAIL', 'READ_FIELD_MISMATCH'],
  ['wrong workspace', x => { x.saved.records[0].workspaceId = 'other'; }, 'FAIL', 'READ_FIELD_MISMATCH'],
  ['wrong title', x => { x.saved.records[0].title = 'other'; }, 'FAIL', 'READ_FIELD_MISMATCH'],
  ['missing refreshed UI row', x => { x.ui.records = []; }, 'FAIL', 'UI_COUNT_MISMATCH'],
  ['wrong UI marker', x => { x.ui.records[0].marker = 'other'; }, 'FAIL', 'UI_FIELD_MISMATCH'],
  ['unavailable required read', x => { x.saved.status = 'unavailable'; }, 'INCONCLUSIVE', 'READ_UNAVAILABLE'],
  ['unauthorized required read', x => { x.saved.status = 'unauthorized'; }, 'INCONCLUSIVE', 'READ_UNAUTHORIZED'],
  ['untrusted authorization claim', x => { x.saved.authorized = false; }, 'INCONCLUSIVE', 'READ_UNTRUSTED'],
  ['read is create response, not independent', x => { x.saved.independentOfAction = false; }, 'INCONCLUSIVE', 'READ_UNTRUSTED'],
  ['malformed read status', x => { x.saved.status = 'malformed'; }, 'INCONCLUSIVE', 'READ_INVALID'],
  ['malformed read structure', x => { x.saved.records = {}; }, 'INCONCLUSIVE', 'READ_INVALID'],
  ['malformed stored field', x => { x.saved.records[0].ownerId = { nested: true }; }, 'INCONCLUSIVE', 'READ_INVALID'],
  ['required stored field missing', x => { delete x.saved.records[0].ownerId; }, 'INCONCLUSIVE', 'READ_FIELD_MISSING'],
  ['required UI field missing', x => { delete x.ui.records[0].marker; }, 'INCONCLUSIVE', 'UI_FIELD_MISSING'],
  ['UI not refreshed', x => { x.ui.refreshed = false; }, 'INCONCLUSIVE', 'UI_INVALID'],
  ['invalid UI observation', x => { x.ui.records = 'invalid'; }, 'INCONCLUSIVE', 'UI_INVALID'],
  ['no observer', x => { x.saved = null; }, 'INCONCLUSIVE', 'READ_UNAVAILABLE'],
  ['negative expected count', x => { x.expected.count = -1; }, 'INCONCLUSIVE', 'INVALID_CONTRACT'],
  ['fractional expected count', x => { x.expected.count = 0.5; }, 'INCONCLUSIVE', 'INVALID_CONTRACT'],
  ['nested expected field', x => { x.expected.savedFields.ownerId = { nested: true }; }, 'INCONCLUSIVE', 'INVALID_CONTRACT'],
  ['no binding fields', x => { x.expected.savedFields = {}; }, 'INCONCLUSIVE', 'INVALID_CONTRACT'],
  ['invalid UI field contract', x => { x.expected.uiFields.title = undefined; }, 'INCONCLUSIVE', 'INVALID_CONTRACT'],
  ['untested journey', x => { x.journey = 'UNTESTED'; }, 'INCONCLUSIVE', 'JOURNEY_UNTESTED'],
];
for (const [name, change, verdict, reason] of cases) {
  test(name, () => {
    const x = fresh();
    change(x);
    const actual = classifyOutcome(x);
    assert.equal(actual.verdict, verdict, name);
    assert.equal(actual.reason, reason, name);
    assert.notEqual(actual.verdict, 'PASS');
  });
}
test('valid saved mismatch is FAIL even if UI evidence is invalid', () => {
  const x = fresh();
  x.saved.records[0].ownerId = 'wrong';
  x.ui = null;
  const r = classifyOutcome(x);
  assert.deepEqual([r.verdict, r.reason, r.checks.ui], ['FAIL', 'READ_FIELD_MISMATCH', 'UNKNOWN']);
});
test('unavailable required read prevents PASS despite UI contradiction', () => {
  const x = fresh(); x.saved.status = 'unavailable'; x.ui.records = [];
  assert.equal(classifyOutcome(x).verdict, 'INCONCLUSIVE');
});
test('expected count zero with empty records is valid', () => {
  const x = fresh(); x.expected = { count: 0, savedFields: {} }; x.ui.records = []; x.saved.records = [];
  assert.equal(classifyOutcome(x).verdict, 'PASS');
});
test('UI count-only with saved field checks is valid', () => {
  const x = fresh(); delete x.expected.uiFields; x.ui.records = [{}];
  assert.equal(classifyOutcome(x).verdict, 'PASS');
});
test('inherited record fields do not satisfy required fields', () => {
  const x = fresh();
  x.saved.records[0] = Object.assign(Object.create({ ownerId: 'u1' }), {
    marker: 'm1', title: 'New item', workspaceId: 'w1',
  });
  assert.equal(classifyOutcome(x).reason, 'READ_FIELD_MISSING');
});
test('missing or unknown journey fails closed', () => {
  assert.equal(classifyOutcome(null).verdict, 'INCONCLUSIVE');
  assert.equal(classifyOutcome({ journey: 'MAYBE' }).journey, 'UNTESTED');
});
test('the result is redacted and has no input field names or values', () => {
  const x = fresh();
  x.expected.savedFields.secretToken = 'secret-XYZ';
  x.saved.records[0].secretToken = 'wrong-value-SECRET';
  const r = classifyOutcome(x);
  assert.equal(r.verdict, 'FAIL');
  const output = JSON.stringify(r);
  for (const part of ['secret-XYZ', 'wrong-value-SECRET', 'secretToken', 'workspaceId', 'u1']) {
    assert.equal(output.includes(part), false, 'leaked: ' + part);
  }
});

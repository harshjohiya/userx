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
  ['wrong UI title', x => { x.ui.records[0].title = 'other'; }, 'FAIL', 'UI_FIELD_MISMATCH'],
  ['UI title with suffix', x => { x.ui.records[0].title += ' (incorrect)'; }, 'FAIL', 'UI_FIELD_MISMATCH'],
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
  ['unsafe expected count', x => { x.expected.count = Number.MAX_SAFE_INTEGER + 1; }, 'INCONCLUSIVE', 'INVALID_CONTRACT'],
  ['nonfinite expected count', x => { x.expected.count = Infinity; }, 'INCONCLUSIVE', 'INVALID_CONTRACT'],
  ['nonfinite expected scalar', x => { x.expected.savedFields.ownerId = NaN; }, 'INCONCLUSIVE', 'INVALID_CONTRACT'],
  ['nonfinite observed scalar', x => { x.saved.records[0].ownerId = Infinity; }, 'INCONCLUSIVE', 'READ_INVALID'],
  ['sparse UI rows without field checks', x => {
    delete x.expected.uiFields;
    x.ui.records = Array(1);
  }, 'INCONCLUSIVE', 'UI_INVALID'],
  ['sparse saved rows at declared count', x => { x.saved.records = Array(1); }, 'INCONCLUSIVE', 'READ_INVALID'],
  ['sparse saved rows at other count', x => { x.saved.records.length = 2; }, 'INCONCLUSIVE', 'READ_INVALID'],
  ['inherited saved authorization', x => {
    delete x.saved.authorized;
    Object.setPrototypeOf(x.saved, { authorized: true });
  }, 'INCONCLUSIVE', 'READ_UNTRUSTED'],
  ['inherited expectation field', x => {
    Object.setPrototypeOf(x.expected.savedFields, { secret: 'required' });
  }, 'INCONCLUSIVE', 'INVALID_CONTRACT'],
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
test('multiple valid rows are checked and all declared fields must match', () => {
  const x = fresh();
  x.expected.count = 2;
  x.ui.records.push({ ...x.ui.records[0] });
  x.saved.records.push({ ...x.saved.records[0] });
  assert.equal(classifyOutcome(x).verdict, 'PASS');
  x.saved.records[1].title = 'wrong';
  assert.equal(classifyOutcome(x).reason, 'READ_FIELD_MISMATCH');
});
test('invalid fields take precedence independently of field and row order', () => {
  const x = fresh();
  x.expected.count = 2;
  x.saved.records.push({ ...x.saved.records[0], title: NaN });
  x.saved.records[0].ownerId = 'wrong';
  delete x.saved.records[0].workspaceId;
  const first = classifyOutcome(x);
  assert.equal(first.reason, 'READ_INVALID');
  x.saved.records.reverse();
  x.expected.savedFields = Object.fromEntries(Object.entries(x.expected.savedFields).reverse());
  assert.deepEqual(classifyOutcome(x), first);
  x.saved.records[0].title = x.expected.savedFields.title;
  assert.equal(classifyOutcome(x).reason, 'READ_FIELD_MISSING');
});
test('accessor fields are invalid and are not evaluated', () => {
  const x = fresh();
  Object.defineProperty(x.saved.records[0], 'title', {
    get() { assert.fail('Record getter ran'); },
  });
  assert.equal(classifyOutcome(x).reason, 'READ_INVALID');
});
test('mutating one decision does not affect later decisions', () => {
  const first = classifyOutcome(null);
  first.checks.ui = 'MATCH';
  assert.equal(classifyOutcome(null).checks.ui, 'UNKNOWN');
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

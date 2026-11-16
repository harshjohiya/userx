import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { classifyOutcome, classifyRejectedFixture } from './classify-outcome.ts';

const id = '11111111-1111-4111-8111-111111111111';
const project = '22222222-2222-4222-8222-222222222222';
const owner = '33333333-3333-4333-8333-333333333333';
function correct() {
  return {
    expected: { marker: id, title: 'Created task', ownerId: owner, projectId: project },
    ui: { count: 1, matchingTitleCount: 1, markers: [id] },
    read: { status: 200, tasks: [{ id: 'task1', marker: id, title: 'Created task', ownerId: owner, projectId: project }] },
  };
}
test('correct outcome passes', () => assert.equal(classifyOutcome(correct()).verdict, 'PASS'));
test('missing save fails', () => {
  const x = correct(); x.ui = { count: 0, matchingTitleCount: 0, markers: [] }; x.read.tasks = [];
  assert.deepEqual(classifyOutcome(x).reason, 'UI_COUNT_OR_TITLE');
  assert.equal(classifyOutcome(x).verdict, 'FAIL');
});
test('wrong ownership fails', () => {
  const x = correct(); x.read.tasks[0].ownerId = 'other-user'; x.read.tasks[0].projectId = 'other-project';
  assert.equal(classifyOutcome(x).reason, 'STORED_FIELDS');
});
test('duplicate saved rows fail even with one visible row', () => {
  const x = correct(); x.read.tasks.push({ ...x.read.tasks[0], id: 'task2' });
  assert.equal(classifyOutcome(x).reason, 'STORED_COUNT');
});
test('unavailable required observer is inconclusive', () => {
  const x = correct(); x.read = { status: 503, tasks: null };
  assert.equal(classifyOutcome(x).verdict, 'INCONCLUSIVE');
});
test('invalid fixture leaves journey untested', () => {
  assert.deepEqual(classifyRejectedFixture(400), { verdict: 'INCONCLUSIVE', reason: 'FIXTURE_REJECTED', journey: 'UNTESTED' });
});
test('missing observer does not produce false PASS despite correct UI', () => {
  const x = correct(); x.read = { status: null, tasks: null };
  assert.notEqual(classifyOutcome(x).verdict, 'PASS');
});
test('malformed observer does not produce false PASS', () => {
  const x = correct(); x.read = { status: 200, tasks: null };
  assert.equal(classifyOutcome(x).verdict, 'INCONCLUSIVE');
});
test('missing UI marker is a business mismatch', () => {
  const x = correct(); x.ui.markers = [null];
  assert.equal(classifyOutcome(x).reason, 'UI_MARKER');
});
test('malformed UI observation is inconclusive', () => {
  const x = correct(); x.ui = { count: 2, matchingTitleCount: 1, markers: [id] };
  assert.equal(classifyOutcome(x).verdict, 'INCONCLUSIVE');
});
test('blank required contract is inconclusive', () => {
  const x = correct(); x.expected.ownerId = '';
  assert.equal(classifyOutcome(x).verdict, 'INCONCLUSIVE');
});

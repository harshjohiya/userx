import assert from 'node:assert/strict';
import test from 'node:test';
import { classifyEvidence } from './evidence.ts';
import { runWorkflow } from './workflow.ts';

const observed = (records = [], extra = {}) => ({ status: 'ok', records, authorized: true,
  independentOfAction: true, scoped: true, fresh: true, complete: true, refreshed: true, ...extra });
const timeouts = { journeyMs: 1000, observerMs: 1000 };

function options(overrides = {}) {
  return { expected: ['ui', 'files', 'hash'].map((id) => ({ id, count: 0, role: id === 'ui' ? 'ui' : 'saved' })),
    journey: async () => 'fixture', timeouts,
    observers: ['ui', 'files', 'hash'].map((id) => ({ id, observe: async () => observed() })), ...overrides };
}

test('observers run after the journey and results follow declared order', async () => {
  const input = options();
  let resolveLast;
  const waitForLast = new Promise((resolve) => { resolveLast = resolve; });
  input.observers[0].observe = (context) => { assert.equal(context, 'fixture'); return waitForLast; };
  input.observers[1].observe = () => { resolveLast(observed()); return observed(); };
  input.observers.reverse();
  const result = await runWorkflow(input);
  assert.equal(result.journey, 'COMPLETED');
  assert.equal(result.decision.verdict, 'PASS');
  assert.deepEqual(result.collection.map(({ ref, status }) => [ref, status]),
    [['source-1', 'COLLECTED'], ['source-2', 'COLLECTED'], ['source-3', 'COLLECTED']]);
});

test('unexpected observer exception cannot erase an independent contradiction or expose its error', async () => {
  const input = options();
  input.observers[1].observe = () => { throw Error('SECRET_REQUEST_HEADER'); };
  input.observers[2].observe = () => observed([{ secret: 'SECRET_RECORD' }]);
  const result = await runWorkflow(input);
  assert.equal(result.configuration, 'VALID');
  assert.equal(result.decision.verdict, 'FAIL');
  assert.equal(result.decision.source, 'source-3');
  assert.deepEqual(result.collection.map((source) => source.status), ['COLLECTED', 'ERROR', 'COLLECTED']);
  assert.doesNotMatch(JSON.stringify(result), /SECRET_|files|hash/);
});

test('observer timeouts abort only that observer and ignore late completions', async () => {
  const input = options({ timeouts: { ...timeouts, observerMs: 35 } });
  let resolveLate;
  let aborts = 0;
  input.observers[1].observe = (_, signal) => new Promise((resolve) => {
    resolveLate = resolve;
    signal.addEventListener('abort', () => aborts++, { once: true });
  });
  const result = await runWorkflow(input);
  const output = JSON.stringify(result);
  assert.equal(aborts, 1);
  assert.equal(result.collection[1].status, 'TIMED_OUT');
  assert.equal(result.decision.verdict, 'INCONCLUSIVE');
  assert.equal(result.decision.assessments[2].check, 'MATCH');
  resolveLate(observed([{}]));
  await Promise.resolve();
  assert.equal(JSON.stringify(result), output);
});

test('observer cancellation retains already collected observations', async () => {
  const abort = new AbortController();
  const input = options({ signal: abort.signal });
  let started;
  const observerStarted = new Promise((resolve) => { started = resolve; });
  input.observers[1].observe = (_, signal) => new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(Error('CREDENTIAL_ABORT')), { once: true });
    started();
  });
  input.observers[2].observe = () => observed([{}]);
  const run = runWorkflow(input);
  await observerStarted;
  await new Promise(setImmediate);
  abort.abort('CREDENTIAL_ABORT');
  const result = await run;
  assert.equal(result.journey, 'COMPLETED');
  assert.equal(result.collection[1].status, 'CANCELLED');
  assert.equal(result.decision.verdict, 'FAIL');
  assert.doesNotMatch(JSON.stringify(result), /CREDENTIAL_ABORT/);
});

test('a timed-out journey is unverified, calls no observers, and is invoked once', async () => {
  const input = options({ timeouts: { ...timeouts, journeyMs: 35 } });
  let executions = 0;
  let aborted = false;
  input.journey = (signal) => {
    executions++;
    signal.addEventListener('abort', () => { aborted = true; });
    return new Promise(() => {});
  };
  for (const observer of input.observers) observer.observe = () => assert.fail('observer must not run');
  const result = await runWorkflow(input);
  assert.equal(executions, 1);
  assert(aborted);
  assert.equal(result.journey, 'TIMED_OUT');
  assert.equal(result.decision.journey, 'UNTESTED');
  assert.equal(result.decision.verdict, 'INCONCLUSIVE');
  assert(result.collection.every(({ status }) => status === 'NOT_RUN'));
});

test('before-start cancellation and a thrown journey error remain distinct', async () => {
  const cancelled = await runWorkflow(options({ signal: AbortSignal.abort('SECRET'), journey: () => assert.fail() }));
  const failed = await runWorkflow(options({ journey: () => { throw Error('SECRET'); } }));
  assert.equal(cancelled.journey, 'CANCELLED');
  assert.equal(failed.journey, 'FAILED');
  assert.deepEqual(cancelled.decision, failed.decision);
  assert.doesNotMatch(JSON.stringify([cancelled, failed]), /SECRET/);
});

test('missing registration is unknown and unexpected or duplicate registration blocks the journey', async () => {
  const input = options();
  const missing = input.observers.pop();
  assert.equal((await runWorkflow(input)).collection[2].status, 'MISSING');
  input.journey = () => assert.fail('invalid configuration ran a mutating journey');
  const unexpected = await runWorkflow({ ...input, observers: [...input.observers, { ...missing, id: 'SENSITIVE_EXTRA' }] });
  const duplicate = await runWorkflow({ ...input, observers: [...input.observers, input.observers[0]] });
  for (const result of [unexpected, duplicate]) {
    assert.equal(result.journey, 'NOT_RUN');
    assert.equal(result.configuration, 'INVALID_OBSERVERS');
    assert.doesNotMatch(JSON.stringify(result), /SENSITIVE_EXTRA/);
  }
});

test('multiple contradictions retain all checks and saved source precedence', async () => {
  const input = options();
  input.observers.forEach((observer) => { observer.observe = () => observed([{}]); });
  const result = await runWorkflow(input);
  assert.equal(result.decision.source, 'source-2');
  assert.deepEqual(result.decision.assessments.map((assessment) => assessment.check), ['MISMATCH', 'MISMATCH', 'MISMATCH']);
});

test('authorization, malformed trust and incomplete empty observations remain unknown', async () => {
  const input = options();
  input.observers[0].observe = () => ({ status: 'unauthorized' });
  input.observers[1].observe = () => observed([], { complete: false });
  input.observers[2].observe = () => ({ status: 'ok', records: [] });
  const result = await runWorkflow(input);
  assert.equal(result.decision.verdict, 'INCONCLUSIVE');
  assert.deepEqual(result.collection.map(({ status }) => status), ['UNAUTHORIZED', 'INCOMPLETE', 'MALFORMED']);
});

test('contract and collected own row values are snapshotted and UI-only PASS has UI scope', async () => {
  const row = { title: 'expected' };
  const expected = [{ id: 'PRIVATE_UI', role: 'ui', count: 1, fields: { title: 'expected' } },
    { id: 'other', role: 'ui', count: 0 }];
  let release;
  const input = options({ expected, observers: [
    { id: 'PRIVATE_UI', observe: () => observed([row]) },
    { id: 'other', observe: () => new Promise((resolve) => { release = resolve; }) },
  ] });
  const run = runWorkflow(input);
  expected[0].fields.title = 'changed';
  await new Promise(setImmediate);
  row.title = 'changed';
  release(observed());
  const result = await run;
  assert.equal(result.decision.verdict, 'PASS');
  assert(result.decision.assessments.every(({ role }) => role === 'ui'));
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE_UI|expected|title/);
  assert.equal(classifyEvidence({ journey: 'EXECUTED', expected: [{ id: 'ui', role: 'ui', count: 0 }],
    observations: [{ id: 'ui', role: 'ui', ...observed() }] }).verdict, 'PASS');
});

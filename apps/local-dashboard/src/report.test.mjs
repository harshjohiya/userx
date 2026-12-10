import assert from 'node:assert/strict';
import test from 'node:test';
import { comparisonIdentity, MAX_REPORT_BYTES, parseLabels, parseReport } from './report.ts';

const report = {
  schemaVersion: 1, workflowId: 'meeting-deletion', configuration: 'VALID', journey: 'COMPLETED',
  collection: [{ ref: 'source-1', status: 'COLLECTED' }, { ref: 'source-2', status: 'UNAVAILABLE' }, { ref: 'source-3', status: 'COLLECTED' }],
  decision: { verdict: 'FAIL', journey: 'EXECUTED', reason: 'SOURCE_COUNT_MISMATCH', source: 'source-3', assessments: [
    { ref: 'source-1', role: 'ui', check: 'MATCH', reason: 'SOURCE_MATCHED' },
    { ref: 'source-2', role: 'saved', check: 'UNKNOWN', reason: 'SOURCE_UNAVAILABLE' },
    { ref: 'source-3', role: 'saved', check: 'MISMATCH', reason: 'SOURCE_COUNT_MISMATCH' },
  ] },
};
const metadata = { runId: '66c1d737-bc7c-4d9c-bbcc-c99fc50bb7f2', recordedAt: '2026-12-09T09:00:00.000Z',
  cliVersion: '0.1.0-alpha.2', sdkVersion: '0.1.0-alpha.3' };
const encoded = (data = report) => JSON.stringify(data);

test('parses legacy stdout reports and saved reports with separate version metadata', () => {
  assert.deepEqual(parseReport(encoded()), report);
  assert.deepEqual(parseReport('\ufeff' + encoded({ ...report, metadata })), { ...report, metadata });
});

test('retains a valid failure alongside unavailable evidence and multiple mismatches', () => {
  const copy = structuredClone(report);
  copy.collection[0].status = 'COLLECTED';
  copy.decision.assessments[0].check = 'MISMATCH';
  copy.decision.assessments[0].reason = 'SOURCE_COUNT_MISMATCH';
  assert.deepEqual(parseReport(encoded(copy)).decision.assessments.map(({ check }) => check), ['MISMATCH', 'UNKNOWN', 'MISMATCH']);
});

test('keeps cancelled execution separate from an untested business journey', () => {
  const cancelled = { ...report, journey: 'CANCELLED', collection: [{ ref: 'source-1', status: 'NOT_RUN' }],
    decision: { verdict: 'INCONCLUSIVE', journey: 'UNTESTED', reason: 'JOURNEY_UNTESTED', source: null, assessments: [] } };
  assert.deepEqual(parseReport(encoded(cancelled)), cancelled);
  assert.throws(() => parseReport(encoded({ ...report, journey: 'CANCELLED' })), /INVALID_REPORT/u);
});

test('rejects malformed schema, unsupported versions, invalid references and missing structure', () => {
  for (const payload of ['{bad', '[]', 'null', ' '.repeat(MAX_REPORT_BYTES + 1), encoded({ ...report, schemaVersion: 2 }),
    encoded({ ...report, collection: [...report.collection, report.collection[0]] }),
    encoded({ ...report, decision: { ...report.decision, source: 'source-4' } }),
    encoded({ ...report, metadata: { ...metadata, recordedAt: '2026-02-30T09:00:00.000Z' } }),
    encoded({ ...report, configuration: '__proto__' }),
    encoded({ ...report, decision: { ...report.decision, reason: 'constructor' } })]) {
    assert.throws(() => parseReport(payload), /INVALID_REPORT/u);
  }
});

test('privacy sentinels in extra root, source, decision and metadata fields never become display data', () => {
  const sentinel = 'SYNTHETIC_PRIVATE_CREDENTIAL';
  const payloads = [
    { ...report, credentials: sentinel },
    { ...report, metadata: { ...metadata, token: sentinel } },
    { ...report, metadata: { ...metadata, sdkVersion: sentinel } },
    { ...report, collection: [{ ...report.collection[0], label: sentinel }] },
    { ...report, decision: { ...report.decision, records: [sentinel] } },
    { ...report, decision: { ...report.decision, reason: sentinel } },
    { ...report, decision: { ...report.decision, assessments: [{ ...report.decision.assessments[0], stack: sentinel }] } },
  ];
  for (const invalid of payloads) {
    assert.throws(() => parseReport(encoded(invalid)), (error) => error.message === 'INVALID_REPORT');
  }
});

test('labels live in a separate explicit mapping and require bounded text and valid reference keys', () => {
  const mapping = parseLabels(JSON.stringify({ schemaVersion: 1, project: 'Trace',
    workflows: { 'meeting-deletion': { r1: { 'source-3': 'Audio hash registry' } } } }));
  assert.equal(mapping.workflows.get('meeting-deletion').get('r1').get('source-3'), 'Audio hash registry');
  const legacy = parseLabels(JSON.stringify({ schemaVersion: 1, project: 'Trace',
    workflows: { 'meeting-deletion': { 'source-3': 'Audio hash registry' } } }));
  assert.equal(legacy.workflows.get('meeting-deletion').size, 0);
  assert.throws(() => parseLabels(JSON.stringify({ schemaVersion: 1, project: '<img src=private>', workflows: {} })), /INVALID_REPORT/u);
  assert.throws(() => parseLabels(JSON.stringify({ schemaVersion: 1, project: 'Trace', workflows: { 'meeting-deletion': { name: 'Registry' } } })), /INVALID_REPORT/u);
});

test('rejects contradictory decisions, source checks, and collection statuses', () => {
  for (const change of [
    (value) => { value.decision.verdict = 'PASS'; },
    (value) => { value.decision.verdict = 'INCONCLUSIVE'; value.decision.source = 'source-2'; value.decision.reason = 'SOURCE_UNAVAILABLE'; },
    (value) => { value.decision.assessments[2].check = 'MATCH'; },
    (value) => { value.collection[2].status = 'UNAVAILABLE'; },
    (value) => { value.decision.source = 'source-1'; },
  ]) {
    const candidate = structuredClone(report);
    change(candidate);
    assert.throws(() => parseReport(encoded(candidate)), /INVALID_REPORT/u);
  }
});

test('known revisions align only within the same workflow and source shape', () => {
  const declared = (contractRevision) => parseReport(encoded({ ...report, metadata: { ...metadata, contractRevision } }));
  assert.equal(comparisonIdentity(declared('r1'), declared('r1')), 'compatible');
  assert.equal(comparisonIdentity(declared('r1'), declared('r2')), 'different');
  assert.equal(comparisonIdentity(declared('r1'), parseReport(encoded(report))), 'unknown');
  const otherRole = declared('r1');
  otherRole.decision.assessments[0].role = 'saved';
  assert.equal(comparisonIdentity(declared('r1'), otherRole), 'different');
  assert.throws(() => declared('credential-sentinel'), /INVALID_REPORT/u);
});

test('saved report bindings prevent cross-integration and legacy source alignment', () => {
  const binding = '6c17a4b2-97e6-4245-be5b-b8b17e582431';
  const otherBinding = 'd36045ae-219f-4e87-b4d4-d014b1b38bfd';
  const scoped = (contractBinding) => parseReport(encoded({ ...report, metadata: {
    ...metadata, contractRevision: 'r1', ...(contractBinding ? { contractBinding } : {}),
  } }));
  assert.equal(comparisonIdentity(scoped(binding), scoped(binding)), 'compatible');
  assert.equal(comparisonIdentity(scoped(binding), scoped(otherBinding)), 'different');
  assert.equal(comparisonIdentity(scoped(binding), scoped()), 'unknown');
  assert.throws(() => scoped('private-observer-version'), /INVALID_REPORT/u);
  assert.throws(() => parseReport(encoded({ ...report, metadata: { ...metadata, contractBinding: binding } })), /INVALID_REPORT/u);
});

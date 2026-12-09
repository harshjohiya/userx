import assert from 'node:assert/strict';
import test from 'node:test';
import { classifyEvidence } from '../../packages/outcome-core/src/evidence.ts';
import { storageSources, traceDeletionEvidence } from './trace-deletion-evidence.mjs';

const empty = Object.fromEntries(storageSources.map((key) => [key, 0]));

test('Trace storage mapping identifies the hash registry as the only conditional residual', () => {
  const result = classifyEvidence(traceDeletionEvidence([], { ...empty, hashRegistry: 1 }));
  assert.equal(result.verdict, 'FAIL');
  assert.equal(result.source, 'source-7');
  assert.deepEqual(result.assessments.map(({ check }) => check), [...Array(6).fill('MATCH'), 'MISMATCH']);
  assert(!JSON.stringify(result).includes('hashRegistry'));
});

test('Trace recovery and probe outage are distinct from one another', () => {
  assert.equal(classifyEvidence(traceDeletionEvidence([], empty)).verdict, 'PASS');
  const outage = classifyEvidence(traceDeletionEvidence([], undefined, 'unavailable'));
  assert.equal(outage.verdict, 'INCONCLUSIVE');
  assert.deepEqual(outage.assessments.map(({ check }) => check), ['MATCH', ...Array(6).fill('UNKNOWN')]);
  const missing = { ...empty };
  delete missing.hashRegistry;
  assert.equal(classifyEvidence(traceDeletionEvidence([], missing)).verdict, 'INCONCLUSIVE');
});

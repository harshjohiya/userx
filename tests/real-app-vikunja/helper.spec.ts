import { expect, test } from '@playwright/test';
import { classifyOutcome } from '../../experiments/outcome-helper/classify-outcome.ts';
import { createSyntheticAccount, createThroughBrowser, observeVikunja, verifyProjectExists } from '../../experiments/real-app-vikunja/vikunja.ts';

// B = existing tiny outcome classifier on the SAME genuine app contract and
// read adapter as C. This is not a generalized integration product.
test('B: correct task outcome on Vikunja', async ({ page, request }, info) => {
  const account = await createSyntheticAccount(request);
  const project = await createThroughBrowser(page, account);
  const observed = await observeVikunja(page, request, account, project);
  await verifyProjectExists(request, account, project);
  const result = classifyOutcome(observed.evidence);
  await info.attach('real-app-observation', {
    body: JSON.stringify({ arm: 'B', case: 'correct', expected: observed.evidence.expected,
      ui: observed.evidence.ui, read: observed.evidence.read, result }),
    contentType: 'application/json',
  });
  expect(result).toEqual({ verdict: 'PASS', reason: 'ALL_REQUIRED_EVIDENCE_MATCHED', journey: 'EXECUTED' });
});

test('B: required observer unavailable gives INCONCLUSIVE, not PASS', async ({ page, request }, info) => {
  const account = await createSyntheticAccount(request);
  const project = await createThroughBrowser(page, account);
  const observed = await observeVikunja(page, request, account, project, 'invalid-observer-token');
  const result = classifyOutcome(observed.evidence);
  await info.attach('real-app-observation', {
    body: JSON.stringify({ arm: 'B', case: 'observer-unavailable', expected: observed.evidence.expected,
      ui: observed.evidence.ui, read: observed.evidence.read, result }),
    contentType: 'application/json',
  });
  expect(result).toEqual({
    verdict: 'INCONCLUSIVE', reason: 'REQUIRED_READ_UNAVAILABLE_OR_INVALID', journey: 'EXECUTED',
  });
});

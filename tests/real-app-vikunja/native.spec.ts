import { expect, test } from '@playwright/test';
import { createSyntheticAccount, createThroughBrowser, observeVikunja, verifyProjectExists } from '../../experiments/real-app-vikunja/vikunja.ts';

// C = strong native Playwright: assertions against actual UI and an authorized
// API read of a distinct production-code application. No UserX classifier here.
test('C: correct task outcome on Vikunja', async ({ page, request }, info) => {
  const account = await createSyntheticAccount(request);
  const project = await createThroughBrowser(page, account);
  const observed = await observeVikunja(page, request, account, project);
  await info.attach('real-app-observation', {
    body: JSON.stringify({ arm: 'C', case: 'correct', expected: observed.evidence.expected,
      ui: observed.evidence.ui, read: observed.evidence.read }),
    contentType: 'application/json',
  });
  await verifyProjectExists(request, account, project);
  expect(observed.evidence.ui?.count, 'Expected exactly one visible task after refresh').toBe(1);
  expect(observed.evidence.ui?.matchingTitleCount).toBe(1);
  expect(observed.evidence.ui?.markers).toEqual([account.marker]);
  expect(observed.apiReadStatus, 'Authorized separate API read must succeed').toBe(200);
  expect(observed.evidence.read.tasks, 'Authenticated saved-task read must be valid').not.toBeNull();
  expect(observed.evidence.read.tasks).toHaveLength(1);
  expect(observed.evidence.read.tasks?.[0]).toMatchObject(observed.evidence.expected);
});

test('C: required observer unavailable is not a saved-state PASS', async ({ page, request }, info) => {
  const account = await createSyntheticAccount(request);
  const project = await createThroughBrowser(page, account);
  const observed = await observeVikunja(page, request, account, project, 'invalid-observer-token');
  await info.attach('real-app-observation', {
    body: JSON.stringify({ arm: 'C', case: 'observer-unavailable', expected: observed.evidence.expected,
      ui: observed.evidence.ui, read: observed.evidence.read, research: 'INCONCLUSIVE' }),
    contentType: 'application/json',
  });
  // This is an intentional missing read (no evidence of stored state). Distinguish
  // raw runner skip from an application FAIL. Treating it as PASS is forbidden.
  expect(observed.evidence.ui?.matchingTitleCount).toBe(1);
  expect(observed.apiReadStatus).not.toBe(200);
  test.skip(true, 'Required API observer rejected authentication; saved-state claim INCONCLUSIVE');
});

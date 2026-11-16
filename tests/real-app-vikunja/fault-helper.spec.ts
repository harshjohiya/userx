import { expect, test } from '@playwright/test';
import { classifyOutcome } from '../../experiments/outcome-helper/classify-outcome.ts';
import { createSyntheticAccount, createThroughBrowser } from '../../experiments/real-app-vikunja/vikunja.ts';
import { observeAfterFault, seedControlledFault, type FaultMode } from '../../experiments/real-app-vikunja/fault-fixtures.ts';

// B observes the SAME real app, test-only mutations, refreshed UI and read
// adapter as C. Passing this test means the expected FAIL verdict was observed.
for (const mode of ['duplicate', 'missing'] as const satisfies readonly FaultMode[]) {
  test(`Fault B: ${mode} persisted task yields explicit FAIL verdict`, async ({ page, request }, info) => {
    const account = await createSyntheticAccount(request);
    const project = await createThroughBrowser(page, account);
    const seeded = await seedControlledFault(request, account, project, mode);
    const observed = await observeAfterFault(page, request, account, project, mode);
    const decision = classifyOutcome(observed.evidence);
    await info.attach('controlled-fault-evidence', {
      body: JSON.stringify({ arm: 'B', mode, seed: seeded, evidence: observed.evidence, decision }),
      contentType: 'application/json',
    });
    expect(decision).toEqual({
      verdict: 'FAIL',
      reason: 'UI_COUNT_OR_TITLE',
      journey: 'EXECUTED',
    });
  });
}

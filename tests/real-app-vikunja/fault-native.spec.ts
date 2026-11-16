import { expect, test } from '@playwright/test';
import { createSyntheticAccount, createThroughBrowser } from '../../experiments/real-app-vikunja/vikunja.ts';
import { observeAfterFault, seedControlledFault, type FaultMode } from '../../experiments/real-app-vikunja/fault-fixtures.ts';

// C deliberately uses ordinary native Playwright assertions against the
// real-app persisted state. Its two tests are EXPECTED TO FAIL. The separate
// checker accepts them only with proven injected faults and exact evidence.
for (const mode of ['duplicate', 'missing'] as const satisfies readonly FaultMode[]) {
  test(`Fault C: ${mode} persisted task must not be treated as a successful create`, async ({ page, request }, info) => {
    const account = await createSyntheticAccount(request);
    const project = await createThroughBrowser(page, account);
    const seeded = await seedControlledFault(request, account, project, mode);
    const observed = await observeAfterFault(page, request, account, project, mode);
    await info.attach('controlled-fault-evidence', {
      body: JSON.stringify({ arm: 'C', mode, seed: seeded, evidence: observed.evidence }),
      contentType: 'application/json',
    });
    // An unmodified strong Playwright expectation is deliberately contradicted
    // by the real-app backend mutation. Do not assert an EXPECTED bad count here:
    // that would turn application defects green by construction.
    expect(observed.evidence.read.status).toBe(200);
    expect(observed.evidence.read.tasks, 'Business contract: exactly one saved task').toHaveLength(1);
    expect(observed.evidence.ui?.count, 'Business contract: one visible task').toBe(1);
  });
}

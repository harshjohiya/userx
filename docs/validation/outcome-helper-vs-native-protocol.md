# B versus C: controlled outcome-checking comparison

**Status:** predeclared experiment, not a product release or developer study. **NEEDS CLARIFICATION** remains the UserX assessment verdict. This document does not report any experimental results.

## Research question and counterargument

Can a small explicit outcome classifier (B) make the difference between a successful UI action, correct saved state, a contradictory result and unavailable evidence clearer **without** weakening a well-built native Playwright baseline (C)?

The strongest counterargument is that native Playwright already supports the same observations, assertions, traces, fixtures and API checks. The classifier cannot invent business rules, create credentials, establish an independent read observer, or fix application bugs. This experiment can establish technical parity and API surface, **not developer time savings or product demand**.

## Fixed contract / intervention

Control **C** is the already-merged native suite `tests/baseline/journey.spec.ts`, run by `npm run validate:baseline`. It must remain unchanged.

Experimental **B** is the separate suite `tests/helper-experiment/journey.spec.ts` and the small pure classifier `experiments/outcome-helper/classify-outcome.ts`.

Both use the *same* synthetic server, credentials endpoint, UI steps, browser reload, marker/owner/project assertions, authorized read endpoint, one worker, Chromium and six deterministic modes. Each attempted case gets a fresh synthetic run ID. The invalid-fixture control attempts only setup. Both arms must count fixture setup, sign-in, observer integration and task creation as shared work even though the helper does not abstract them away.

**The intervention is only outcome classification:** B turns explicit UI + read observations into `{verdict,reason,journey}` while C expresses contradictions as ordinary Playwright assertion failures and missing required observations as skips. B uses normal passing Playwright tests to assert that deliberately bad fixtures yield the declared **FAIL** verdict. Thus **raw runner status differs by design**, and passing B tests do not mean the seeded application is correct. Compare research verdicts and evidence, not green counts.

## Predeclared controls and acceptance matrix

| Mode | Expected UI after refresh | Read observation | Expected research verdict | B reason |
| --- | --- | --- | --- | --- |
| correct | exactly one marked row | 200, one matching stored row | PASS | ALL_REQUIRED_EVIDENCE_MATCHED |
| missing-after-refresh | 0 rows | 200, 0 rows | FAIL | UI_COUNT_OR_TITLE |
| wrong-owner-project | one matching marked row | 200, stored owner/project differs | FAIL | STORED_FIELDS |
| duplicate | one matching marked row | 200, 2 distinct stored rows | FAIL | STORED_COUNT |
| observer-unavailable | one matching marked row | 503, no valid saved read | INCONCLUSIVE | REQUIRED_READ_UNAVAILABLE_OR_INVALID |
| invalid fixture | no journey | setup HTTP 400 | INCONCLUSIVE; journey UNTESTED | FIXTURE_REJECTED |

The comparison fails if either suite misses a case, produces an unexpected defect, has an invalid observation, hides a missing read as PASS, changes the baseline matrix, or lacks a fresh run. B unit tests also exercise malformed observer/UI evidence, missing required contracts and missing UI markers.

## Reproduction and safeguards

On **Node 24+**, with port 4178 free:

```powershell
npm ci --no-audit --no-fund
npx playwright install chromium
npm run typecheck
npm run typecheck:helper
npm run test:helper-unit
npm run compare:outcome
```

`compare:outcome` reruns the native baseline through the existing fresh-report gate, then runs B in a separate Playwright configuration, then checks the case evidence and verdicts independently. The command exits **0 only on an accepted matrix**, while the raw C Playwright exit remains **1** for intentional defects. The helper Playwright exit is 0 because its research-verdict assertions pass, not because all simulated application behaviors are correct.

Output JSON, traces and screenshots reside under `test-results/` (Git-ignored); do not upload raw artifacts. Traces may contain synthetic cookies and observer keys. A separate CI workflow runs the same commands on Ubuntu 24.04. If a runner cannot launch Chromium, mark the run **environment failure**, not application FAIL.

## Measurements and limitations

For every successful arm, record:

- Verified cases, raw runner status, research verdict and exact mismatch reasons.
- Evidence availability: refreshed UI markers and authorized read status, count, owner/project and title.
- Number and nature of *new* helper-specific source files and required configuration; account for the duplicated journey/observer work in B.
- Suite duration and per-case duration as **machine runtime** only; repeated runs should be on unchanged code and comparable hardware.
- Unit test and comparison-gate failures, including deliberately mutated malformed evidence.

Do **not** calculate a developer setup-time improvement or diagnosis-time reduction from line counts, machine durations or public anecdotes. A fair human comparison would require timed participants adapting both arms, with order randomized and all integration effort counted. The shared in-memory server is not a durable database proof.

## Decision logic (predeclared)

- **Parity without simplification:** C remains adequate. Do not claim B deserves a product.
- **Any false PASS, missing required evidence accepted as PASS, or unexplained classification:** stop and correct; no GO.
- **B preserves correctness and demonstrably reduces repeated domain-independent integration or interpretation work:** eligible for an actual timed developer adaptation study; still not a GO.
- **Repeated cross-journey reviewer/reporting friction:** only then consider a minimal A interface mock.

The earlier public reports about lost-response/retry duplicates motivate a **separate future negative control**, not a silent change to the original six-case matrix. It requires a predeclared server fault, client retry behavior, independent read and matching C control before it can be compared.

No interviews, participants, adoption, time savings, real-SaaS evidence, or deployment are claimed here.

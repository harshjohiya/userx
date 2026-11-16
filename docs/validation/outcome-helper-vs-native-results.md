# Outcome helper (B) versus native Playwright (C): first controlled run

**Date:** 2026-11-16. **Environment:** GitHub Actions Ubuntu 24.04, Node 24.12.0, Chromium installed via the lockfile-pinned Playwright CLI. **Source:** [run 43813166980](https://github.com/harshjohiya/userx/actions/runs/43813166980) on the experiment branch.

## Verified CI steps

- npm install from lockfile: PASS
- Native TypeScript check: PASS
- Helper TypeScript check: PASS
- Helper classifier unit tests: **11/11 passed**
- Native C fresh-report validator: Playwright raw exit **1**, research checker exit **0**, expected matrix accepted
- Helper B Playwright suite: **6/6 passed** (these test **expected research verdicts**, not app correctness)
- Independent comparison check: PASS; exact six-case verdict parity, no accepted false PASS

## Per-case research outcomes (both arms)

| Scenario | C native runner | B runner | Research verdict in both |
| --- | --- | --- | --- |
| Correct persistence | passed | passed | PASS |
| Missing after refresh | failed | passed | FAIL |
| Wrong owner/project | failed | passed | FAIL |
| Duplicate saved tasks | failed | passed | FAIL |
| Unavailable observer | skipped | passed | INCONCLUSIVE |
| Invalid fixture | skipped | passed | INCONCLUSIVE setup; journey UNTESTED |

The apparent six green tests in B are **NOT a reason to believe simulated application defects are fixed**. The B tests specifically assert the corresponding non-PASS verdicts and require evidence. The research classifications, not the raw runner statuses, are the valid comparison axis.

## Descriptive machine timing (single run only)

- C suite: **11.7 seconds**, including a ~3.5-second web-first visibility assertion timeout for the missing-task defect.
- B suite: **3.9 seconds**; its classifier returns an explicit missing-task FAIL without waiting for the original browser locator timeout.
- These are **not** matched performance measurements: C and B deliberately differ in their failure-reporting style and timing, and each was run once on this CI job. Do not report a percentage speedup or convert these to developer labor savings.

## Interpretation

The classifier has achieved **synthetic six-case technical parity**, with explicit reason codes and a required-observer inconclusive state. This is a feasibility result. It does **not** demonstrate fewer lines of integration, less authoring/diagnosis time, superior accuracy on an independent app, or repeated small-team demand.

The helper still duplicates journey and observer-adapter code in its test arm and does not solve the difficult parts of real SaaS integration (credentials, business rules, trustworthy reads, fixture setup). Native Playwright remains a strong control and viable final outcome.

## Decision

**Experiment gate: PASS for technical parity; product verdict: NEEDS CLARIFICATION.** Keep PR in draft for reviewer feedback; do not choose B as product architecture yet. Next narrow test would be a predeclared lost-response/retry negative control in both arms, or a timed real-app adaptation study (no inferred human time).

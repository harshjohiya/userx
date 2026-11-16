# Real-app pilot results: Vikunja v2.8.0 — first verified smoke

**Observed:** 2026-11-16. **Source:** [Ubuntu GitHub Actions run 43864382433](https://github.com/harshjohiya/userx/actions/runs/43864382433) at commit `055a93bf`. **Environment:** Ubuntu 24.04, Node 24.12.0, pinned Playwright/Chromium, disposable loopback-only Vikunja Docker image `vikunja/vikunja:2.8.0` using SQLite. **Project decision:** NEEDS CLARIFICATION.

## Actual verified matrix

| Arm | Scenario | Raw Playwright outcome | Research classification |
| --- | --- | --- | --- |
| C — native Playwright | New account → UI login → project → task → refresh → authenticated task read | passed | PASS, bounded UI + HTTP API observation |
| C — native Playwright | Same journey, invalid required read-observer token | skipped (explicit) | INCONCLUSIVE for saved-state claim |
| B — experimental classifier | Same third-party app, UI and authenticated task read | passed (expected verdict assertion) | PASS, bounded UI + HTTP API observation |
| B — experimental classifier | Invalid required read-observer token | passed (expected inconclusive assertion) | INCONCLUSIVE for saved-state claim |

The runner's `1 passed / 1 skipped` for C and `2 passed` for B are **not** directly comparable developer or app-quality metrics. The independent checker verified both underlying observations and verdict semantics, including one exact saved record, expected title/marker, project ID and creator identity, and HTTP 401 for the deliberately missing observer.

**Runtime from one CI job only:** C suite **5.2 seconds**; B suite **4.8 seconds**. These are machine runtimes for differently structured tests, not a measured speedup or developer effort.

## Environment and engineering debugging observations

These are actual recorded *engineering blockers*, not business defects:

1. [Run 43863043277](https://github.com/harshjohiya/userx/actions/runs/43863043277) failed before launching a browser because Vikunja's UID 1000 could not write `/app/vikunja/files`. Fixed by disposable writable Docker mounts for its `/db` and `/app/vikunja/files` paths.
2. [Run 43863645241](https://github.com/harshjohiya/userx/actions/runs/43863645241) reached Vikunja but selected no tests due to overly anchored Playwright `--grep` patterns.
3. [Run 43863937789](https://github.com/harshjohiya/userx/actions/runs/43863937789) passed the native control but B received HTTP 429 on account registration: the third-party app rate-limits unauthenticated requests. Raised the no-auth limit only inside disposable loopback CI.
4. [Run 43864177256](https://github.com/harshjohiya/userx/actions/runs/43864177256) passed C and B browser tests, then failed due to a wrapper variable-name error before its evidence gate. Corrected without changing the outcome classifier.
5. [Run 43864382433](https://github.com/harshjohiya/userx/actions/runs/43864382433) passed app startup, both C/B browser arms and the independent evidence gate. All generated account data and container files were deleted after the run.

Do not reframe the earlier failures as application bugs, research FAIL verdicts, or false PASS tests.

## What this does and does not show

**Shown:** a developer-written adapter can run the strong native Playwright suite and existing UserX classifier on an external third-party application with its own UI, authentication, SQLite storage and authorized task-read API. The correct case was verified, and a missing observer did not become a successful saved-state claim.

**Not shown:** direct independent SQL read or durability guarantee, a business defect in Vikunja, correct detection of a seeded real-app duplicate/missing/wrong-scope defect, an unbiased developer-side integration, reduced human setup or diagnosis time, actual repeated use, or any user demand. The adapter and observer were hand-written by the research team, and two scenarios were checked, not the whole original six-case matrix. The original `pilot-measurements.csv` remains untouched because **no participant sessions were run**.

## Decision and next work

**Technical integration smoke: PASS; product/market GO: NOT SUPPORTED; NEEDS CLARIFICATION remains.**

Keep this PR as a bounded engineering record; the next fair validation must examine a true safely injected backend inconsistency on the same real-app workflow and measure actual integration/diagnosis work with external developers (or explicitly mark the demand evidence absent). If C remains adequate and B doesn't simplify developer work, publish the native recipe instead of building an unjustified product layer. The separate AfterSave response-loss/retry research spike is optional, not yet implemented.

# Native Playwright baseline: audited results

**Audit and final repetitions:** 2026-11-15. **Assessment:** **NEEDS CLARIFICATION**. This is a controlled local research baseline, with no UserX product implementation or demand claim. The predeclared contract is in [playwright-baseline-protocol.md](playwright-baseline-protocol.md).

## Source audit

| Concern | Verified behavior and limit |
| --- | --- |
| Fixture and isolation | `POST /__fixture` accepts a fresh UUID and deterministic mode, returns that mode and a unique synthetic account; the test checks the echo. Server projects/tasks are keyed through a per-run login session. The invalid UUID receives HTTP 400 before any browser journey. State lasts only for the server process. |
| Journey and refresh | Browser signs in, creates a unique project/task, and checks the project response name and fixture owner. It sees the initial task, then reloads. After reload the test performs the authorized API read before terminal outcome assertions. It records all task-list rows, matching-title rows and row markers, then checks the project heading, visible task, exact one-row count and UI marker. |
| Saved outcome | The separate `request` fixture reads `GET /__observer/tasks` with a synthetic observer key. The test asserts HTTP 200, exactly one returned row, and matching marker, title, fixture owner ID and created project ID. The observer shares the toy app's in-memory store, so this is a controlled observation path rather than an independent database commit proof. |
| Deliberate faults | Missing mode returns an optimistic task but saves none. Wrong-owner/project mode saves one row with both wrong IDs while the UI displays it under the intended project. Duplicate mode saves two rows and collapses the UI display. Observer mode returns HTTP 503 after a valid UI journey. Source paths and actual attachments agree. |
| Skips and error meaning | Observer 503 is a justified Playwright skip and research **INCONCLUSIVE**. Bad fixture is a justified skip, **INCONCLUSIVE** setup and **UNTESTED** business journey. The checker requires the skip reasons and rejects browser/environment errors disguised as expected business failures. |
| Artifacts and secrets | Observation JSON excludes password and observer-key values, but a checked final-run trace contains synthetic session-cookie and observer-header values. Traces, screenshots, reports and local repetition copies are Git-ignored and must not be committed or shared without review. |

The source audit confirmed the echoed fixture mode, required API read before post-refresh outcome assertions, complete UI row count and marker, and separate research checker. This review additionally checked the project response name and owner, recorded every refreshed UI row marker in the attachment, required those markers in the checker, rejected secret fields in observation JSON, and required exact skip reasons. The checker reads Playwright's machine-readable JSON and attachments, requires exactly six named cases with one attempt each, verifies observations and business failure reasons, and prints **runner status and research classification separately**. It does not change Playwright's own exit code.

## Exact local setup

Observed on Windows NT **10.0.26300.0**, Node **24.12.0**, npm **11.6.2**, `@playwright/test` **1.65.1**, TypeScript **5.9.3**, `@types/node` **24.10.1**, and Playwright Chromium/headless-shell revision **1255** (Chrome for Testing **159.0.8154.6**). Package versions are pinned in `package-lock.json`; Chromium is installed separately. From `H:\my_project\userx` in PowerShell:

```powershell
npm ci --offline=false --no-audit --no-fund
npx playwright install chromium
npm run typecheck
npm run validate:baseline
npm run test:checker
```

The lockfile installation succeeded during initial setup; typecheck succeeded during this audit. `npm run validate:baseline` runs Playwright on `127.0.0.1:4178` with one worker and no retries, requires its raw exit **1** for the three seeded business assertion failures, and requires the research checker to exit **0** for the exact matrix. The validation command itself exits **0** only when both conditions hold, then publishes its fresh report for `npm run test:checker`. Running `npm run test:baseline` and `npm run check:baseline` separately remains useful for inspection but is not a freshness gate. The checker suite passed ten checks: one acceptance check and nine mutations covering missing/unexpected cases, a launch error substituted for a business failure, missing attachment, false PASS, changed stored data, wrong UI marker, leaked secret field and unjustified skip. These checks do not suppress Playwright failures.

An earlier setup attempt failed before any browser journey because the matching Chromium executable was absent. It was treated as an environment error, not a business FAIL. `npx playwright install chromium` resolved that prerequisite. During this audit a sandboxed launch failed with `spawn EPERM`; that run had no cases and was excluded from the repetitions. The three reported runs used an authorized execution context that could spawn the browser and local server.

## Three unchanged-code repetitions

The finalized application, tests and checker were not edited between the three runs below. Each used the original raw commands `npm run test:baseline`, followed by `npm run check:baseline`. These runs predate the freshness gate. Full JSON copies are local and ignored at `.artifacts/baseline-repeats/audit-2026-11-15/run-1.json` through `run-3.json`; HTML, screenshots and traces under `test-results/` and `playwright-report/` reflect the **last** run only.

| Run | Playwright exit / summary | Checker exit | Suite duration |
| --- | --- | ---: | ---: |
| 1 | 1: 1 passed, 3 failed, 2 skipped | 0 | 10,341 ms |
| 2 | 1: 1 passed, 3 failed, 2 skipped | 0 | 9,583 ms |
| 3 | 1: 1 passed, 3 failed, 2 skipped | 0 | 9,715 ms |

| Case | Expected research result | Actual refreshed UI / API in **all three** | Playwright result in all three | Research result in all three | Duration: run 1 / 2 / 3 (ms) |
| --- | --- | --- | --- | --- | ---: |
| Correct persistence | PASS | UI 1 with marker; HTTP 200, saved 1; marker/title/owner/project matched | passed | **PASS** | 815 / 625 / 738 |
| Missing after refresh | FAIL: task absent | UI 0; HTTP 200, saved 0 after initial optimistic row | failed: missing visible task | **FAIL** | 3,629 / 3,548 / 3,590 |
| Wrong owner/project | FAIL: both IDs wrong | UI 1 with marker; HTTP 200, saved 1 with `other-user` and `other-project` | failed: field mismatch | **FAIL** | 614 / 631 / 616 |
| Duplicate saved tasks | FAIL: saved count 2 | UI 1 with marker; HTTP 200, saved 2 with same marker and different row IDs | failed: exact count mismatch | **FAIL** | 668 / 617 / 609 |
| Observer unavailable | INCONCLUSIVE | UI 1 with marker; read HTTP 503; saved count unknown | skipped with required-observer reason | **INCONCLUSIVE** | 707 / 667 / 626 |
| Invalid fixture | INCONCLUSIVE setup; journey UNTESTED | Preflight HTTP 400; no journey attempted | skipped with fixture reason | **INCONCLUSIVE; journey UNTESTED** | 12 / 13 / 12 |

Fresh run, user, project and task IDs differed by design. The observed count/status pattern and classification did not change. The three same-machine runs show no observed classification flip; they do **not** establish statistical flake reliability or cross-platform support.

## Fresh-report gate verification (2026-11-15)

On the same Windows/Chromium machine, `npm run typecheck` exited **0**. `npm run validate:baseline` exited **0** after reporting raw Playwright exit **1** and checker exit **0**; its fresh report again contained 1 passed, 3 failed and 2 skipped with the six research classifications above. `npm run test:checker` then exited **0** with 10 passing checks. This is a new local validation, separate from the three raw-command repetitions.

To challenge report freshness, a valid `test-results/baseline.json` was left in place, then `PLAYWRIGHT_BROWSERS_PATH` was set to a nonexistent `.artifacts/missing-browsers-for-audit` directory before running `npm run validate:baseline`. Browser launch failed, raw Playwright exited **1**, the checker exited **1** on that run's invalid report, the validation command exited **1**, and the old published report was absent afterward. `node scripts/check-playwright-baseline.mjs test-results/nonexistent-baseline.json` exited **1** for a missing report. With no published report, `npm run test:checker` exited **1** and named its `npm run validate:baseline` prerequisite. The pull-request workflow runs these commands on Ubuntu 24.04; its remote result must be assessed separately from these local observations.

## Evidence locations

- Standard HTML report: `playwright-report/index.html`; machine-readable results: `test-results/baseline.json`.
- Expected/actual JSON: each test's `outcome-observation` attachment in the HTML/JSON report; invalid setup uses `fixture-preflight`.
- Failure screenshots: `test-results/artifacts/journey-missing-task-after-refresh/test-failed-1.png`, `journey-wrong-owner-and-project/test-failed-1.png`, and `journey-duplicate-saved-tasks/test-failed-1.png` beneath the same artifacts root. The observer case has a screenshot attached to the report.
- Traces: `test-results/artifacts/journey-<case>/trace.zip` for all six cases. Use `npx playwright show-report` or `npx playwright show-trace <path>` locally.

All generated evidence is excluded by `.gitignore`. The report and trace paths are not PR attachments.

## Effort and limits

The baseline includes a synthetic app, Playwright suite and config, research checker and checker tests, a fresh-report gate, pull-request workflow, dependency/browser setup and documentation. Source file counts are descriptive; human authoring, fixture adaptation and diagnosis time was **not timed**. Future comparisons must count the target app, synthetic fixture, login and observer work as shared effort, rather than hiding it under one arm.

The in-memory store survives browser refresh but not server restart. The UI and read observer share one process. Local verification covered only this Windows/Chromium setup and synthetic journey. No developer interviews, real-app integration, actual repair-and-rerun session, response-loss/retry condition or UserX extension/platform comparison occurred. Native Playwright detected all three seeded business defects; any future UserX form must show a measured improvement in adaptation effort, evidence comprehension or correctness beyond this baseline. The **NEEDS CLARIFICATION** verdict remains unchanged.

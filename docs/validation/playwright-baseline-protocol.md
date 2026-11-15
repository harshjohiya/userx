# Native Playwright baseline protocol

**Status:** predeclared controlled research protocol. This is a comparison baseline, not a UserX product or market validation. The assessment verdict remains **NEEDS CLARIFICATION**. The five assessment files under `.specify/assessments/journey-outcome-evidence/` informed this protocol.

## Fixed journey and authorization

The sole target is the locally started synthetic app at `http://127.0.0.1:4178`. The Playwright suite creates one fresh synthetic account and empty workspace per attempted case, signs in through the browser, creates one uniquely named project, adds one uniquely marked task, confirms its initial display, refreshes the browser, then makes an authorized read-only API request for all saved tasks with that marker **before terminal outcome assertions**. It records the refreshed UI count and verifies the task under that project. The researcher inspects the Playwright HTML report, observation attachment, screenshot and trace. No external site, production account, payment or customer data is involved.

The setup endpoint `POST /__fixture` is used only on loopback by the test. A UUID run ID selects a deterministic mode and yields a synthetic email, random password, expected user ID and random observer key. The fixture response echoes the selected mode, which the test checks. The observer request supplies its key as `x-observer-key`. Tests do not put password or observer-key values in the explicit outcome JSON attachment. **Traces can capture authentication traffic and session values.** The browser uses its own cookie session; the Playwright `request` fixture makes the observer call independently. Each attempted case uses a new run ID and task marker. There is no shared mutable fixture between cases. The app is restarted for a suite run, and its state is in memory only.

## Declared outcome contract

Expected UI: sign-in succeeds; the project creation response has the requested name and fixture owner; the new project heading appears; the new task appears immediately and remains visible after a browser reload, under the same project, with **exactly one task-list row** and the run marker. The observation attachment records every refreshed row marker. Expected API: `GET /__observer/tasks?runId=<id>&marker=<id>` returns HTTP 200 with **exactly one** saved task whose marker, title, owner ID and project ID match the fixture and project creation response. A task-creation response or transient UI row alone does not establish this API result. The observer is required for the full contract.

The project creation response supplies the project ID for the comparison; the fixture supplies the expected user ID. The read API reports stored task rows. This observer is separate from the UI list route, but both are implemented by the same toy server and backed by the same in-memory store. It is a controlled oracle, not proof of durable database commit or independence from an arbitrary real app.

## Predeclared matrix

| Case | Deterministic behavior | Expected observation | Research classification |
| --- | --- | --- | --- |
| Correct | Store one matching task | Reloaded UI row; API count 1 with matching fields | PASS |
| Missing after refresh | Return a successful create response and show an optimistic row, but save no task | UI row disappears on reload; API count 0 | FAIL |
| Wrong owner/project | Save one task with other owner and project IDs, while UI presents it under requested project | Reloaded UI row; API count 1 with mismatched ownership/project | FAIL |
| Duplicate | Save two rows with same marker, while UI collapses them to one row | Reloaded UI row; API count 2 | FAIL |
| Observer unavailable | Save correctly; read endpoint responds 503 | Reloaded UI row; required API outcome unknown | INCONCLUSIVE |
| Invalid fixture | Reject malformed fixture before any browser mutation | Fixture setup HTTP 400; journey not run | INCONCLUSIVE for attempted setup; journey UNTESTED |

No random failures or retry fault injection are included. A seeded condition counts as exercised only when its mode was accepted and the specified observation was captured. The create-proposal lost-response/retry example remains a separate future question.

## Verdict and runner semantics

- **PASS:** all required valid UI and API expectations were actually checked and matched.
- **FAIL:** a valid required observation conclusively contradicts an expected business outcome. State the exact mismatch and source.
- **INCONCLUSIVE:** setup is invalid, a required observer is unavailable or malformed, or execution fails before a trustworthy business comparison. Never turn an HTTP 503, missing probe or runner exception into a verified app failure.
- **UNTESTED:** the journey or particular case was not attempted. The invalid-fixture case has an attempted setup, but its sign-in/project/task journey is UNTESTED.

Playwright's native **passed / failed / skipped** statuses are recorded separately from these research classifications. In this suite, known business mismatches intentionally produce ordinary Playwright assertion failures. An unavailable required observer or invalid fixture is attached as evidence and marked skipped with an explicit reason. A runner error without a valid observation is reviewed as INCONCLUSIVE, regardless of Playwright's failed status. The report must show both axes.

The separate research checker reads Playwright's JSON report and observation attachments. It requires exactly these six cases, one attempt each, exact seeded observations including refreshed UI markers, matching assertion failure reasons, exact skip annotations, and expected artifact references. It rejects secret fields in observation JSON. It returns zero only for the declared matrix. Playwright's own command still returns a failure exit code for the three seeded defects; the checker does not turn those tests green.

For a validated run, use `npm run validate:baseline`. This command deletes the previous published JSON report, gives Playwright a unique report path, requires raw Playwright exit **1**, then requires checker exit **0** against that run's report. Only after both checks pass does it publish `test-results/baseline.json`. A missing report, browser launch error, unexpected runner exit or changed matrix fails the command and leaves the published report absent. `npm run test:baseline` and `npm run check:baseline` remain useful for inspecting raw results, but running them separately does not prove report freshness. `npm run test:checker` uses the published report; run the validation command first in a clean checkout. No report or trace is committed or uploaded by CI.

## Measurement and reproducibility

Pin Node, npm, TypeScript, Playwright, Chromium and OS versions in the result report. Install from the lockfile and run the validated command from a clean checkout. The pull-request workflow uses Node 24.12.0 on Ubuntu 24.04 and installs Chromium through the pinned Playwright package. Keep one worker, no retries, bounded assertion waits and a fixed loopback port; fail if that port is occupied rather than silently attaching to another server. Record exact command, start/end or runner duration, exit status, screenshot/trace path and raw observations per case. Repeat the suite to look for inconsistent status or actual data; do not declare general absence of flakiness from a small number of runs.

Measure configuration work as target-app/fixture/observer implementation, test authoring, dependency/browser installation, and diagnosis separately. This repository does not contain a participant study or reliable human time log, so file counts and machine execution duration are descriptive proxies, not measured developer effort. Future comparisons must reuse this same app, modes, contract, observer and artifact policy, charging shared setup to each arm or identifying it clearly as shared.

## Privacy and retention

All identities and data are synthetic. Local screenshots, traces and HTML/JSON reports can include credentials, cookies and observer headers; the actual trace was checked and contains synthetic session-cookie and observer-header values. `.gitignore` excludes generated artifacts and dependencies. Do not commit or upload them. Share only reviewed, redacted findings. The in-memory app state disappears on server exit. Delete local artifacts when no longer needed; no automatic telemetry or cloud service is used.

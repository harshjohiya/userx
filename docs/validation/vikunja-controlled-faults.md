# Vikunja controlled persisted-state fault experiment

**Protocol predeclared:** 2026-11-16. **Status:** awaiting CI observations. **Assessment remains NEEDS CLARIFICATION.**

## Purpose

Test whether a strong native Playwright control **C** and UserX's existing deterministic outcome helper **B** both reject an incorrect saved result on a *third-party application* rather than only on the synthetic reference. This is a safely controlled research experiment, **not** a discovered Vikunja vulnerability, defect, exploit or an actual user incident.

The target is the existing pinned Vikunja v2.8.0 SQLite-backed container on loopback `127.0.0.1:3456`. The full positive and unavailable-observer cases from [PR #14](https://github.com/harshjohiya/userx/pull/14) must remain unchanged and pass first. No upstream Vikunja source, schema, test database or application binary is patched.

## Predeclared test-only mutations (two modes)

Each run creates a unique disposable synthetic user through the *real* Vikunja registration endpoint and uses the real Chromium UI for sign-in, project creation, task creation and initial reload. The test obtains a valid separate authenticated API token for the same user and verifies **one** task with the unique title, marker, project ID and user identity.

Then **only the research harness**, using that test account in the disposable container, deliberately mutates the app's true SQLite-backed state through its normal authenticated HTTP API:

| Mode | Test-only mutation | Prove actual saved state | Post-refresh expected observations | Required research verdict |
| --- | --- | --- | --- | --- |
| duplicate | `PUT /api/v1/projects/:id/tasks`, creating a second task with same unique title | Authorized `GET /api/v1/projects/:id/tasks` returns both distinct IDs | UI task count **2**; API task count **2** | **FAIL** |
| missing | `DELETE /api/v1/tasks/:id`, deleting the original synthetic task | Authorized GET returns **0** tasks with the marker | UI task count **0**; API task count **0** | **FAIL** |

The researcher must verify the mutation itself occurred **before** judging a browser test. If the test-only API call fails, the task list cannot be read, or the browser fails before observing the mutated state, the experiment is **invalid/blocked**, **not** an application-defect detection.

**Important distinction:** These modes simulate a bad saved outcome **after** an otherwise successful creation. They are not proof that Vikunja itself loses records or duplicates tasks, and they do not model lost-response/app-owned retries. That remains a separate optional protocol.

## C versus B comparison

- **C native Playwright:** retain an ordinary assertion of **exactly one stored task**. With mutation, the corresponding raw browser tests should **fail**. An explicit evidence attachment records both seeded and observed state. Expected failure of this business assertion is required; failures from setup, login, selector timeouts or API errors are **not** accepted.
- **B helper:** pass the same real UI + authorized API read to `classifyOutcome()`. It must return `{verdict:'FAIL', reason:'UI_COUNT_OR_TITLE', journey:'EXECUTED'}`. The B test passes because that expected **research FAIL** was correctly observed.
- **Independent comparison gate:** accept **only** 2 deliberately failed C runner tests and 2 correctly classified B tests, each with full evidence, unique markers, authorized HTTP 200 saved reads, a known original ID, observed 0/2 rows, and distinct IDs in the duplicate condition. Reject any false PASS. The runner deletes stale reports, requires expected exit codes and invokes the evidence gate independently.
- The original C/B synthetic comparison and the real-app normal/observer-unavailable pilot stay unchanged, and execute before the negative controls.

## Execution

Follow [Vikunja pilot setup](real-app-vikunja-pilot.md) using disposable, loopback-only, permission-correct Docker mounts. With Node 24, Chromium and the server ready:

```powershell
npm ci --no-audit --no-fund
npx playwright install chromium
npm run typecheck:vikunja
npm run validate:vikunja
npm run validate:vikunja:faults
```

The GitHub Actions workflow automates these commands. The original real-app positive runner excludes fault specs by explicit case-title expressions, and the negative runner selects only `Fault C:` and `Fault B:` cases. The raw native Playwright exit **1** is accepted only after the *independent evidence checker* verifies exactly the expected two failed saved-count assertions.

## Measurements, limitations and decision

Record actual CI machine runtimes and failures as engineering observations, **not** as human authoring/setup/diagnosis minutes. Original `pilot-measurements.csv` stays empty until real consented participant sessions. This study cannot demonstrate backend faults in real production traffic, independent direct-SQL durability, a fault lost upstream but reported as failure, test-user adoption or saved developer time.

**Gate:** technical defect-detection parity (2/2 modes, each arm) and zero accepted false PASS. **No decision about an MVP, standalone dashboard or product value follows.** If this experiment passes, the next important work is measuring real adaptation/integration effort and reviewing whether native Playwright C is already adequate. If it fails, report which part is unsupported or malformed, and correct the protocol rather than changing expected results after the fact.

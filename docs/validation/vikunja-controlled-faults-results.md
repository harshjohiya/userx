# Results: controlled missing and duplicate saved tasks in real Vikunja

**Date:** 2026-11-16  
**Source:** [GitHub Actions run 43866679034](https://github.com/harshjohiya/userx/actions/runs/43866679034), commit `d2b5a26`  
**Target:** unmodified externally maintained Vikunja v2.8.0, disposable local Docker/SQLite, Ubuntu 24.04, Node 24.12.0 and pinned Chromium.  
**Status:** controlled research parity PASS, product assessment **NEEDS CLARIFICATION**.

## Verified outcomes

The original correct/unavailable-observer C/B pilot passed **before** the new fault tests. TypeScript checks and container startup also passed. A separate independent checker accepted the following **actual observed** evidence, not merely expected values:

| Controlled test-only state mutation | Authenticated task read after mutation | Refreshed UI | C raw Playwright | B research verdict |
| --- | --- | --- | --- | --- |
| Second task created via app API | 2 tasks with distinct IDs | 2 matching task rows | **FAIL**: expected length 1, received 2 | **FAIL** (UI_COUNT_OR_TITLE) |
| Original synthetic task deleted via app API | 0 tasks | 0 matching task rows | **FAIL**: expected length 1, received 0 | **FAIL** (UI_COUNT_OR_TITLE) |

Before each mutation, a separate authenticated application API read established **exactly one** original task. The harness then performed an authorized API create/delete using the test-only account, checked the expected post-mutation state, refreshed the real browser UI, and attached the observed values. The independent gate verified both C failures were exactly the expected `toHaveLength(1)` saved-count business assertion. Any failure caused by setup, authentication, API access, missing mutation, or browser readiness would have failed the gate.

**Runner interpretation:** C reported 2 failed browser tests **by design**, while B reported 2 passing tests **that each assert the required research FAIL verdict**. Their green/red runner statuses cannot be compared as app correctness. The independent gate passed: **2/2 fault scenarios classified FAIL in both arms, 0 accepted false PASS** among four executions.

## Machine runtime (single CI execution)

- C negative-control suite: roughly **7 seconds**, excluding the separate positive baseline.
- B negative-control suite: **5.9 seconds**.
- These are machine test-runner times from one run, with different failure-reporting behavior; **not** human integration or diagnosis time savings.

## Scope and limitations

**What this demonstrates:** a researcher-configured adapter can test an actual third-party application that stores tasks in SQLite; valid app-owned HTTP reads expose incorrect saved counts; both the strong native Playwright test and the small UserX classifier detect those contradictions without hiding them as PASS.

**What it does not demonstrate:**
- Vikunja itself introduced a defect. The researcher **deliberately created the wrong state** using legitimate authenticated app APIs **after the good journey**. This is a controlled fixture mutation, not a bug, vulnerability, or real-world incident.
- A failure in the app's create-request path, response loss, automatic retry, idempotency, tenant isolation, durability under crash, or a separate direct SQL observer.
- A complete six-case real-app negative-control matrix; this experiment covers exactly **missing and duplicate** outcomes.
- Better developer ergonomics than well-written native Playwright, an easier observer adapter, elapsed human setup/diagnosis time, independent external participants, repeated user adoption, or demand for a standalone UserX product.

The original `pilot-measurements.csv` is still empty. No interview or participant data was invented.

## Research decision

**Technical defect-detection parity for these two real-app cases: PASS.** This is useful feasibility evidence **for both** Playwright C and UserX helper B, and does not establish B as better. The next priority is to examine honest *full setup and observer integration burden* across C and B and obtain first-hand developer feedback or explicitly retain a demand-evidence blocker. The optional lost-response/app-owned retry experiment is a **separate hypothesis**, not covered here.

**Product verdict stays NEEDS CLARIFICATION; no MVP GO.**

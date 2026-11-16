# First-value research use case — proposed scope alignment

**Status:** proposed for maintainer review; **research benchmark only**, not product / architecture approval.  
**Date:** 2026-11-16  
**Assessment:** [journey-outcome-evidence](../../.specify/assessments/journey-outcome-evidence/decision.md) — **NEEDS CLARIFICATION**.  
**Tracker:** [Issue #12](https://github.com/harshjohiya/userx/issues/12).

## Decision requested

Make **first-project/task outcome verification** the one canonical **research and real-app adaptation benchmark** for the next phase:

> For a fresh, authorized synthetic account and workspace, can an application create a project and one task, retain the correct task under the expected project after refresh, and provide trustworthy evidence of the intended saved outcome?

This is a **scope proposal**, not a selection of a product form. It aligns with the [current PRD](prd.md), the [merged native Playwright baseline](../validation/playwright-baseline-protocol.md), and the [experimental B/C comparison](../validation/outcome-helper-vs-native-protocol.md). Only a reviewed/merged scope decision establishes the team's canonical research example; an **MVP GO requires a separate evidence-based decision**.

## Who and which job

- **Initial evaluation cohort:** solo SaaS founders / engineers in **1–5 engineer browser-app teams** who use Playwright or comparable end-to-end testing and can authorize a **local/staging** workflow with synthetic test data. Teams without E2E coverage are a **separate secondary cohort**, not pooled into the same effort calculation.
- **Job:** know whether a valuable create/update journey actually achieved its declared business outcome; see *what* disagreed, *which observation* supports the claim, and how to rerun after a genuine fix.
- **Current alternatives:** strong native Playwright fixtures, UI assertions, API requests, trace viewer and reports; existing test utilities. C remains a valid end state. Our added tool has not yet shown a reproducible user-time or correctness advantage on a real application.

## Fixed first benchmark: project → task → refresh → outcome

**User journey:** sign in using a fresh synthetic user → create a uniquely named project → add a uniquely marked task → observe initial UI → refresh → inspect refreshed UI and (if required) perform an **authorized read-only** state observation.

**Contract declared before execution:**
- The task's *expected* unique marker, title, owner, project, and count **1**.
- The actual observed task rows, markers and scope after refresh.
- A required-or-optional backend observer, its authorization/trust basis, response validity, and consistency deadline; a shared in-memory observer is only a controlled test observation, **not independent proof of database durability**.
- Explicit classification **PASS / FAIL / INCONCLUSIVE**, with **UNTESTED** for an unexecuted journey. Report raw Playwright status separately. Never call a missing required observer PASS.

**Predeclared six-case matrix** (see linked benchmark protocols):

| Case | Research result | Why |
| --- | --- | --- |
| Correct task retained | PASS | Exactly one correct refreshed UI task and required saved read agree |
| Task absent after refresh | FAIL | Contradictory valid UI/read evidence |
| Wrong owner or project | FAIL | Saved fields violate the declared scope |
| Duplicate saved records | FAIL | Saved count violates exactly-one contract |
| Required observer unavailable or invalid | INCONCLUSIVE | Saved-state claim cannot be established |
| Invalid fixture rejected before journey | INCONCLUSIVE setup; journey UNTESTED | No authorized valid journey occurred |

**Observed so far:** on the *synthetic* app, [PR #4](https://github.com/harshjohiya/userx/pull/4) established the strong native C baseline; [PR #11](https://github.com/harshjohiya/userx/pull/11) demonstrated B's six-case research-verdict parity with 11 helper unit tests. These results **do not** establish human effort savings, repeat use, trusted database persistence, or product demand.

## Status of AfterSave / lost response and retry

The older [AfterSave decision record](decision.md), [demo walkthrough](../demo-walkthrough.md), and original [roadmap](../roadmap.md) describe a *different* narrow fault-injection hypothesis: the server commits a create request, the client cannot see the response, and an app-owned retry may create duplicates. **Preserve this as a separate, optional, test-only experiment**; do not silently make it the required first project/task benchmark or the entire UserX architecture.

If prioritized, first predeclare an independent **B vs C** protocol with:
1. A normal create baseline with exact saved count / fields.
2. A demonstrably completed upstream commit followed by *controlled loss of browser-visible response* and an *observed app-owned retry*.
3. Distinct non-idempotent duplicate and idempotent exactly-one outcomes, fresh synthetic markers per case, and no fixture reset between attempt and retry.
4. Evidence that fault injection actually fired; unavailable/untrusted observer or unfired fault **INCONCLUSIVE**, unattempted journey **UNTESTED**.
5. Equivalent valid native Playwright controls, honest results and an isolated report/PR.

A separate AfterSave spike could improve research confidence, but **cannot replace** real-app adaptation or user-demand evidence.

## Next experiment and decision gates

1. **Real-app C control:** using [the authorized pilot protocol](../validation/real-application-pilot.md), choose one **non-toy** local/staging SaaS and adapt the strong native recipe. Predeclare the action, target, observer, fixture/cleanup, required claims and what counts as a valid defect. Do **not** access production/customer data without explicit authorization.
2. **Same-app B attempt:** adapt the small classifier/helper to exactly the same app, contract, observer, defect cases and constraints; count all authoring/setup/integration, including observer and fixture effort.
3. **Measure actual evidence:** record developer minutes only if actually observed, diagnosis and repair/rerun, intervention, false PASS, source validity, failed/blocked attempts, and explicit UI-only versus API-backed claims. Do not transfer public anecdotes into participant CSV.
4. **Firsthand user feedback:** include relevant users and strong native-Playwright counterexamples; without it, product demand/adoption remains unresolved even if the maintainer can demonstrate real-app feasibility.
5. **Reassess:** choose **C** if the recipe is adequate; consider **B** only if it measurably reduces repeated work or prevents real mistakes at reasonable added cost; consider **A** only if a repeated reviewer/control-plane gap is demonstrated.
6. A maintainer separately approves a **GO / NEEDS CLARIFICATION / KILL-or-PIVOT**, then an appropriately narrow feature specification, architecture/security plan, issue breakdown and implementation PR. No CLI/dashboard or MVP development is authorized here.

## What this proposal does and does not change

**Clarifies:** the target cohort and canonical benchmark for the *research phase*, plus the separate status of AfterSave. Updates the early roadmap/decision language to remove conflicting next-step instructions.

**Preserves:** all seven draft constitutional principles, the strong C benchmark, the six original cases, the need for participant/real-app evidence, all security boundaries, and the current **NEEDS CLARIFICATION** verdict. The current [PRD](prd.md) remains a *proposed product direction*; its CLI/dashboard and P0 feature list are **not approved implementation scope**.

**Not yet established:** an open-source public release, accepted product form, validated demand, independent database durability, setup-time reduction, safe real-app integration, or maintainer GO.

## Provenance and review note

- [PR #3](https://github.com/harshjohiya/userx/pull/3): five-stage assessment, NEEDS CLARIFICATION.
- [PR #4](https://github.com/harshjohiya/userx/pull/4): native C research baseline.
- [PR #9](https://github.com/harshjohiya/userx/pull/9): approved interview and real-app protocol.
- [PR #10](https://github.com/harshjohiya/userx/pull/10): 21-source secondary evidence scan.
- [PR #11](https://github.com/harshjohiya/userx/pull/11): B/C synthetic classifier parity.
- [Issue #12](https://github.com/harshjohiya/userx/issues/12): pre-MVP approval checklist.

**Maintainer review required:** inspect this scope choice alongside the older AfterSave documents and the proposed draft-constitution wording change. An agreed research benchmark is **not** an architecture choice or permission to skip the GO gate.

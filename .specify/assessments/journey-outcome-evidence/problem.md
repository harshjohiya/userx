# Problem Definition: Critical Journey Outcomes

- **Slug**: journey-outcome-evidence
- **Created**: 2026-11-14
- **Inputs used**: [intake.md](intake.md), [research.md](research.md), user instructions, [PRD](../../../docs/product/prd.md), [architecture](../../../docs/architecture.md), [tech-stack](../../../docs/tech-stack.md), and [draft constitution](../../memory/constitution.md). The [older decision record](../../../docs/product/decision.md) was read to identify scope discrepancies.
- **Evidence state**: Reported workflow outcome failures are plausible; target-user demand and incremental value over Playwright have **low confidence**. No interview, comparative benchmark, or UserX implementation is recorded. See [research.md](research.md).
- **Decision state**: Definition for review only; no GO/KILL verdict or product form selected.

## Problem Statement

**Hypothesis:** In a small browser SaaS team, the engineer responsible for a critical first-value journey may struggle to keep a repeatable check that connects the user's goal to the actual outcome and explains a failure clearly. The work includes safe test state, explicit business expectations, an observation after refresh or an authorized independent read, and enough evidence to diagnose and rerun after a change. It matters when a seemingly successful interaction masks a missing or incorrect result. Firsthand issue reports establish plausible outcome mismatches, but they do not establish this segment's frequency, cost, or unmet demand. [Research: users and demand](research.md#users--demand)

This statement deliberately describes a **problem to validate**. It does not assert that Playwright lacks browser automation, API assertions, traces, reports, or replay; its documentation covers those capabilities. [Research: prior art](research.md#prior-art-and-competitor-comparison)

## Affected Users & Stakeholders

| Group | Proposed pain or role | Evidence status |
| --- | --- | --- |
| **Provisional initial user: engineer or technical founder in a 1–5 engineer browser SaaS team already using Playwright, with a critical create-and-refresh journey but no maintained business-outcome check** | May have browser tests that prove steps or transient UI states while needing to assemble fixtures, post-refresh assertions, optional test-only reads, and diagnosis evidence for an actual user goal. | **HYPOTHESIS, low confidence.** Selected because this cohort can compare incremental value against an existing strong Playwright workflow and has the access to configure safe fixtures. The segment comes from [PRD §2](../../../docs/product/prd.md); no interview establishes that it has this unmet need. |
| **Comparison cohort: solo SaaS developers or 1–5 engineer teams without maintained E2E tests** | May need the same outcome assurance, but first-time browser-test setup, auth and fixture work may dominate their effort. | **HYPOTHESIS, low confidence.** Evaluate separately so generic Playwright onboarding is not mistaken for UserX differentiation. [Research benchmark](research.md#fair-benchmark-protocol--proposed-not-run) |
| **Technical product lead / reviewer** | Needs to understand whether a reported regression reflects a violated business expectation, a weak observation, or test infrastructure trouble. | **Proposed stakeholder, not validated user need.** [PRD §2](../../../docs/product/prd.md) |
| **Project maintainer** | Decides whether evidence warrants further specification, implementation, or a smaller contribution to the Playwright ecosystem. | **Governance role.** [Draft constitution](../../memory/constitution.md) and [PRD §16](../../../docs/product/prd.md) require review; no market GO has been given. |

**Why this provisional segment:** Existing Playwright users are the hardest fair test of UserX's proposed incremental promise. If the same outcome check is just as quick to write, diagnose, and rerun with Playwright, a new product form is not justified by this problem definition. That is a **reasoning choice, not validated demand**. [Research: evidence against](research.md#evidence-against-the-idea)

## Current Work and Baseline

- **Documented alternative:** Engineers can author Playwright tests with isolated fixtures, web-first browser assertions, API postcondition reads, traces, UI Mode and reporters. Cypress offers analogous browser/API checks and reporting. This is a **verified capability**, not evidence that every small team uses those features well. [Research: prior art](research.md#prior-art-and-competitor-comparison)
- **Observed failure examples:** Public issue reporters describe unsaved edits, stale API state, duplicate records after retry, and other outcome mismatches. These are firsthand reports of failure modes, not a representative sample of the proposed customer or proof that a new test tool would have prevented them. [Research: users and demand](research.md#users--demand)
- **Current practice in the proposed segment:** Whether developers rely on manual checks, UI-only smoke tests, Playwright UI-plus-API tests, or other tools is **unknown**. Interviews and actual test examples are required. [Research: gaps](research.md#gaps--open-questions)
- **Cost of inaction:** A team can continue with Playwright/Cypress and improve its tests directly. Some outcome defects may remain undetected if its assertions are weak. The frequency and economic cost of those misses in the target segment are **unknown**; UserX's absence itself is not a measured harm. [Research: market and context](research.md#market--context)

## Jobs to Be Done

These are **proposed jobs**, derived from the [PRD §4](../../../docs/product/prd.md), not interview findings.

1. **Before release:** “Show me that a new user can still complete the important journey after my code changes.”
2. **When a check fails:** “Show which declared outcome failed, what was actually observed, how trustworthy that observation is, and where to start fixing it.”
3. **After a fix:** “Let me rerun the same expectation with fresh, safe state and compare the new result.”
4. **When choosing a test approach:** “Let me achieve those jobs with less total effort or clearer evidence than a competent Playwright test.”

## Goals and Product Value Proposition to Test

The **proposed value** is that a developer can express one important user goal and expected business outcome, obtain a check whose claim is limited to its actual UI or authorized API evidence, understand a mismatch, and reuse the check after a fix. The possible incremental benefit is **less total authoring and diagnosis work or fewer misleading green results** than a well-engineered Playwright baseline. This is a **HYPOTHESIS, low confidence**. [Intake: product promise](intake.md#exact-product-promise-to-test); [research: differentiation](research.md#differentiation-hypotheses-to-test)

Outcomes that would make solving the problem worthwhile:

- A target developer can state a precise, testable business expectation for the first-project journey without researcher-authored business rules. **HYPOTHESIS.**
- The resulting check makes the distinction between browser-visible evidence and an authorized backend read clear to the developer. **HYPOTHESIS.**
- A seeded bad outcome produces an accurate, actionable explanation, while missing required evidence produces no false PASS. **Testable requirement**, not an achieved result. [Draft constitution, principles I and IV](../../memory/constitution.md)
- The same expectation is rerun after an actual code change with fresh fixtures and gives a trustworthy regression result. **HYPOTHESIS.**
- Any incremental value survives a fair comparison that includes Playwright fixtures, API requests, traces, reports and UI Mode. **HYPOTHESIS.** [Research benchmark](research.md#fair-benchmark-protocol--proposed-not-run)

## First MVP Experiment Boundary — Proposed, Not Approved

This section defines **evaluation conditions**, not an implementation specification or a choice of architecture. The current [PRD §5](../../../docs/product/prd.md) names this first-value journey; the older AfterSave scenario is separate.

| Aspect | Boundary for the experiment |
| --- | --- |
| **Journey** | Sign in → create project → add task → refresh → verify the declared result → inspect evidence. |
| **Inputs and prerequisites** | Authorized local/staging target; synthetic test account and isolated workspace; browser steps; developer-written expectation; fresh run marker; safe setup/cleanup; optional authorized read-only test API and its expected fields. Both comparator arms receive the same inputs and access. |
| **Expected outcome** | The task remains visible under the intended project after refresh. If an independent read is configured and required, exactly one correct task has the declared owner/workspace and content. The developer, not the tool, states these business rules. |
| **Good case** | A correct target app satisfies the declared checks with valid fixtures and required observations. A PASS is limited to those checked claims. |
| **Deliberately broken cases** | At minimum, a task disappears on refresh. API-backed comparison may also seed wrong owner/project or duplicate saved task. These cases test whether the stated outcome is detected, not whether browser driving works. |
| **Evidence strength** | Refreshed UI supports a browser-visible claim. An authorized, trustworthy read API can support a stronger saved-state claim. Neither a success toast nor HTTP 200 alone establishes persistence. [PRD §5](../../../docs/product/prd.md) |
| **Verdict semantics** | **PASS:** all required valid observations satisfy the expectation. **FAIL:** a valid observation definitively contradicts it. **INCONCLUSIVE:** invalid fixture, failed execution, or unavailable/malformed required observation prevents a sound conclusion. **UNTESTED:** the case was not attempted. A required probe that never ran cannot yield PASS. [Draft constitution, principle IV](../../memory/constitution.md) |
| **Repeatability and safety** | Fresh synthetic fixture and marker for each independent run; authorized origins only; no customer data, real payments, or secret-bearing shared artifacts. Rerun after a fix uses the same declared expectation and a fresh fixture. [Draft constitution, principles IV–V](../../memory/constitution.md) |

## Testable Hypotheses

| ID | Hypothesis | What would challenge or falsify it |
| --- | --- | --- |
| H1 | Target developers repeatedly need to verify a critical journey's **business outcome**, not only its UI steps. | Interviews and existing test examples show this is rare, low consequence, or already well covered. |
| H2 | Developers can configure a valid expected outcome and, when required, a trustworthy observer without the research team doing the integration. | Most qualified participants cannot complete it or require substantial maintainer-written fixtures/read adapters. |
| H3 | A UserX-shaped approach improves total setup plus diagnosis effort or correctness over **competently authored Playwright** on the same journey. | Equivalent Playwright recipe is as fast, clear and accurate, or UserX adds config/maintenance burden. |
| H4 | Evidence-source and verdict labeling prevents mistaken confidence without making ordinary failure analysis slower. | Participants misread UI-only results as durable persistence, or invalid/missing observations appear green. |
| H5 | The check is worth rerunning after an actual code change. | Participants use it only for the guided demo or choose a copied recipe for subsequent work. |
| H6 | A standalone interface adds value beyond Playwright UI Mode and standard reports. | Participants find no additional job accomplished or prefer a fixture/reporter or recipe. |

All six are **hypotheses with low demand/differentiation confidence**. The research artifact documents prior art and plausible failure modes; it contains no UserX benchmark or user behavior data. [Research summary](research.md#method-and-evidence-labels)

## Success Metrics and Measurable Acceptance Criteria

Compare the same journey, target app, fixtures, observer access, seeded defects and developer information against a **strong Playwright implementation**. Record participant experience and counterbalance order. The measures below are **proposed**, with current baseline **unknown**; they are not achieved acceptance results. [Research benchmark protocol](research.md#fair-benchmark-protocol--proposed-not-run)

| Measure | Operational definition and comparison | Proposed interpretation, not a measured threshold |
| --- | --- | --- |
| **Time to first valid test** | Minutes from a clean, documented starting point through prerequisites, fixture/auth setup, outcome assertion and first verified good/bad run. Report each arm separately. | Candidate PRD demo target of ≤5 minutes applies only to a self-contained demo, **not** onboarding a real app. Real-app baseline unknown. [PRD §12](../../../docs/product/prd.md) |
| **Total configuration effort** | Count elapsed setup time, files/config touched, fixture/read-adapter work, manual steps and researcher assistance for each arm. | Candidate PRD pilot target: ≥4 of 6 qualified developers configure a valid check with limited assistance. This is an unvalidated hypothesis. |
| **Defect detection correctness** | Predeclare expected outcomes for known-good, task-loss, wrong-owner/project, duplicate, invalid fixture and missing-observer cases; record detected misses and mistaken failures separately. | No numeric detection result exists. A useful approach must identify the seeded business mismatch and name its evidence source. |
| **False PASS rate** | Number of invalid, missing-required-observation or known-bad cases marked PASS divided by all such cases exercised; report both numerator and denominator. | Proposed safety requirement: **zero false PASS** in the curated matrix. An unfired required condition is not success. This is not proof of zero risk outside the matrix. [Draft constitution, principle IV](../../memory/constitution.md) |
| **Time to diagnose** | Minutes from seeing a failure artifact to unaided correct identification of the violated expectation, observed value and evidence source. Record incorrect diagnoses. | Candidate PRD differentiation target is roughly **50% median reduction in combined setup plus diagnosis time**, or stronger correctness/evidence without added burden. This is a proposed gate, not a result. [PRD §12](../../../docs/product/prd.md) |
| **Time and effort to rerun after fix** | Minutes and actions from receipt of a genuinely fixed app revision to a valid result with a fresh fixture; note whether steps or assertions were reauthored. | Baseline unknown. A rerun that silently reuses stale state does not count. |
| **Willingness and actual reuse** | Record stated install/keep/copy preference, then observe whether the developer reruns after a meaningful later change. Separate statements from behavior. | Candidate PRD target: ≥3 of 6 pilots rerun after a real change. This is unvalidated. [PRD §12](../../../docs/product/prd.md) |
| **Reliability and report comprehension** | Repeat known-good/bad cases in a pinned environment; record verdict consistency, unexplained flakes, missing artifacts, and whether participants can explain the evidence without maintainer coaching. | Baseline unknown; report both tools' failures and limitations. |

## Possible Product Forms and Falsification Criteria

No form is selected at DEFINE. The table sets **evidence needed** for later shaping; it does not revise the PRD or architecture.

| Form | Evidence that could justify it | Evidence against it |
| --- | --- | --- |
| **A. Standalone CLI + local dashboard** | Developers repeatedly need a cohesive run/history workflow across journeys, and the combined interface measurably improves real-app setup, diagnosis or reuse beyond Playwright UI Mode and reports. They use dashboard-specific capabilities in unaided work and accept the installation/security overhead. | Same outcome is reached as easily with Playwright; dashboard use is confined to a demo; local API and packaging add burden without improving correctness or repeat use. **HYPOTHESIS**, [research prior art](research.md#prior-art-and-competitor-comparison). |
| **B. Playwright extension or reporter** | The valuable part is consistent outcome/evidence semantics or a reusable fixture while teams prefer to keep their existing runner, config, CI and UI Mode. A thin integration demonstrably reduces work or misinterpretation. | A small helper adds no measurable benefit over ordinary assertions and reporters, or cannot express the needed business expectations without app-specific code. **HYPOTHESIS**. |
| **C. Reusable Playwright recipe/template** | Participants succeed with a clear example plus ordinary Playwright, can adapt it unaided, diagnose failures, and rerun after fixes without installing a new dependency. | Repeated app integrations show a shared gap that a recipe cannot address and a thin package materially improves outcomes. **HYPOTHESIS**. |

The current [PRD](../../../docs/product/prd.md) and [architecture](../../../docs/architecture.md) describe form A as a proposed direction. Research has **not** validated that packaging. The alternatives remain open under the project's discovery gate.

## Non-Goals

- Generic autonomous browser agents, site-wide crawling, synthetic customer populations, or conversion/purchasing predictions.
- Cloud testing farms, remote worker orchestration, mandatory accounts or paid AI/model APIs.
- Broad fault injection, including the AfterSave lost-response/retry pack, in this first-project experiment.
- A new browser engine, full no-code journey editor, or AI-generated PASS/FAIL verdict.
- Unauthorized production testing, live payments, real customer data, or unsafe external side effects.
- A claim that the check proves the entire application correct or that UI-only observation proves durable backend state.

These boundaries follow the [PRD §6](../../../docs/product/prd.md), [intake](intake.md#initial-mvp-boundaries-proposed-not-approved) and [draft constitution](../../memory/constitution.md). A release scope remains subject to evidence and human approval.

## Risks, Document Discrepancies, and Evidence Gaps

- **Unproven customer demand:** Public incidents establish plausible failure modes but not frequency, cost, or willingness to adopt among 1–5 engineer teams. **Low confidence.** [Research](research.md#users--demand)
- **High overlap with established tools:** Playwright and Cypress already support browser/API assertions and evidence. **High confidence for capability; low confidence for incremental UserX value.** [Research](research.md#prior-art-and-competitor-comparison)
- **Observer burden:** An independent read needs app authorization, correct scope, fixture correlation and consistency semantics. Whether the chosen segment can configure it unaided is **unknown**. [Research](research.md#technical-feasibility-data--constraints)
- **Dashboard value:** The PRD's P0 local dashboard may repeat Playwright UI Mode/report functions and add control-surface risk. Incremental value is **unproven**. [PRD §6](../../../docs/product/prd.md); [research](research.md#evidence-against-the-idea)
- **False confidence:** A success toast, HTTP 200, stale fixture or missing required probe can produce a misleading green result if the verdict is too broad. The proposed experiment must distinguish observation strength and inconclusive cases. [Draft constitution](../../memory/constitution.md); [research](research.md#technical-feasibility-data--constraints)
- **Scope discrepancy requiring maintainer review:** The [draft constitution's discovery gate](../../memory/constitution.md) still calls **AfterSave** the initial concept, and the [older decision record](../../../docs/product/decision.md) proposes create-proposal response loss and retry as the first test. The [current PRD](../../../docs/product/prd.md) names the first-project journey as the first MVP and places AfterSave later. This artifact follows the user-requested journey for assessment; it does **not** amend or ratify either governance document. Resolve the canonical first experiment through the normal review process before any feature specification.

## Open Questions

1. [NEEDS CLARIFICATION: Which actual small SaaS developers report this outcome-check problem, how frequently, and with what cost?]
2. [NEEDS CLARIFICATION: Among Playwright-using teams, which existing journey tests and API reads are already maintained, and what remains painful?]
3. [NEEDS CLARIFICATION: Do developers without maintained E2E tests face the same problem, or mainly a different onboarding problem?]
4. [NEEDS CLARIFICATION: Can participants provide safe fixtures and a trustworthy authorized read observer without maintainer-written integration?]
5. [NEEDS CLARIFICATION: Is refreshed UI evidence sufficient for meaningful first-value regression, or does adoption require API-backed saved-state evidence?]
6. [NEEDS CLARIFICATION: Does any UserX-shaped approach improve total effort, correctness or diagnosis against a well-engineered Playwright baseline on the same journey?]
7. [NEEDS CLARIFICATION: Which product form—standalone CLI/dashboard, Playwright extension/reporter, or recipe—do participants actually choose and reuse after a real change?]
8. [NEEDS CLARIFICATION: What minimum privacy and artifact-retention rules make local evidence safe for target teams?]
9. [NEEDS CLARIFICATION: Will the maintainer reconcile the AfterSave-first constitution/decision language with the current first-project assessment scope before feature planning?]

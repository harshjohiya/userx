# UserX roadmap — learn first, then build only what earns its place

**Status:** historical proposed plan, retained for provenance. No validated GO decision or implemented UserX product. See [canonical research benchmark scope proposal](product/first-use-case-scope.md) before using old steps below.

## End goal, in human terms

A developer can install a free tool, run one important user action against a safe local/staging SaaS app, see whether the **actual result** matches an explicit expectation, and reproduce the same failure after a fix.

**Start here:** [PRD](product/prd.md) · [What UserX does](product/overview.md) · [Architecture](architecture.md) · [Tech stack](tech-stack.md).

## Stage 0: Historical 14-day validation proposal (not a current schedule)

| Days | Work | Evidence required |
| --- | --- | --- |
| **1–3** | Interview ~8 early-stage SaaS developers about real save/retry incidents, alternatives, and frequency | Firsthand descriptions and existing test examples; include disconfirming accounts |
| **4–5** | Implement the **best plain Playwright recipe** and relevant existing fault-tool baseline on one tiny demo | Commands, actual setup effort, known-good and known-bad behavior |
| **6–9** | Build only a disposable **authoring/report prototype** and observe ~6 users attempting same task | Screen/session notes, independent setup time, valid contract rates |
| **10–12** | Ask testers to return after a genuine change | Repeat behavior, what did/didn't help, debugging effort |
| **13–14** | Compare findings, capture misses/false positives and write Spec Kit assessment verdict | GO / NEEDS CLARIFICATION / KILL with rationale and source links |

The benchmark must include a fault that never fired, a bad observer, a missing record, a duplicated record, and a correct outcome. **No unobserved test may be called PASS.**

Go thresholds: see [product decision record](product/decision.md). These are evaluation goals—not results already achieved.

## Stage 1: Historical six-week build proposal — ONLY if assessment + maintainer GO

| Week | What the user will get | Engineering work | Acceptance checkpoint |
| --- | --- | --- | --- |
| **1** | Local demo proving the normal create action | Approved Spec Kit spec/plan/tasks; TypeScript test harness; tiny ProposalPad demo | Valid baseline; known-good test passes, seeded broken one fails |
| **2** | Test a blocked request and a lost response | Precise Playwright routing, app-owned recovery, explicit fault-hit evidence | Each condition is distinguishable; unmatched fault never passes |
| **3** | Test an authorized real pilot application | Guided scenario configuration, safe fixtures, independent read adapter, CLI output | Pilot can configure and inspect without project developer doing entire integration |
| **4** | See exactly what went wrong | JSON manifest, readable HTML evidence report, trace links | Users can identify failed outcome versus invalid test |
| **5** | Use it reliably on ordinary machines | Cross-platform smoke checks, cancellation, cleanup, credential/privacy handling | Real test evidence on supported Windows/macOS/Linux environments; AI not required |
| **6** | Install and contribute | npm packaging, README, demo video, examples, issue templates, CI, license audit | Reproducible install + demo, actionable feedback from pilot users |

**Rescope the six-week plan if real setup/observer work takes longer**. A tight promise is more important than a fixed release date.

## Historical AfterSave feature proposal (not an approved first implementation)

**"Create one proposal safely under a lost response and retry."**

Acceptance:
1. A developer can define the action and expected result.
2. A local demo with a correct backend passes in a valid environment.
3. A seeded duplicate-creation backend fails reliably.
4. Fault was applied and observation was trustworthy, otherwise result is INCONCLUSIVE.
5. The command produces a readable local report without cloud accounts or AI.

Don't build a full dashboard or agent system before this works.

## Proposed PR sequence

1. `docs/spec-kit-foundation` — clear vision, demo, architecture, validation, governing principles.
2. `chore/install-spec-kit-codex` — preserve locally generated **official Spec Kit** scaffold, reconcile constitution and review for sensitive files.
3. `research/validate-outcome-retry` — Spec Kit assessment and measured comparison.
4. **After GO:** `feat/001-outcome-contract` — baseline, observer and verdict.
5. `feat/002-network-retry` — safe controlled interruption and recovery.
6. `feat/003-evidence` — report output and demonstration polish.

Each PR targets `main` and is merged after review and relevant checks. The branch/PR number is a proposal, not a claim they already exist.

## Explicit exclusions in the initial release

No autonomous website-wide testing, no synthetic customer conversion metrics, no production payment tests, no cloud worker service, no obligatory AI, no complex dashboard platform, no general-purpose test recorder, no native mobile support.

## Team allocation suggestion

- **Core/testing engineer:** contract, runner, fault injection, verification.
- **Developer-experience engineer:** CLI, installation, docs, pilot integrations.
- **Full-stack engineer:** demo app, evidence output, optional viewer after need shown.
- **Product/research lead:** interviews, benchmark, decisions, limitations, launch story.

**Decision gate:** If the same use case is just as simple with plain Playwright, the correct result may be a published recipe rather than a new product.

## 2026-11-14 product architecture refinement

The proposed **first engineering slice** is a first-value journey (sign in, create project, add task, refresh, verify outcome). The proposal-retry/AfterSave experiment becomes an optional future specialized scenario pack rather than the entire product. The [PRD](product/prd.md) supersedes any earlier feature-order assumptions in this roadmap; before implementation, reconcile the Spec Kit assessment with this updated scope and benchmark it against a strong existing Playwright test. The six-week schedule remains conditional rather than a committed delivery date.

## 2026-11-16 research-scope alignment proposal

The canonical **next research** example is sign in → create project → add uniquely marked task → refresh → verify UI and authorized read, as specified in the [first-use-case scope proposal](product/first-use-case-scope.md). The merged [native C baseline](validation/playwright-baseline-protocol.md) and [B/C result](validation/outcome-helper-vs-native-results.md) cover this synthetic journey. The older proposal-retry/AfterSave plan above is retained as history, **not a requirement for the first research benchmark or a six-week delivery commitment**.

Prioritize an authorized **real-app C/B adaptation** and observations of target-user work; a response-loss/retry spike is optional and separately scoped. Neither the PRD's broad CLI/dashboard scope nor any product form is authorized until an explicit evidence-based maintainer GO and feature/architecture review. **NEEDS CLARIFICATION** continues.

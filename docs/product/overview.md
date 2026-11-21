> **Historical document, retained in place for provenance and existing links.** Superseded for current direction by [product](../product.md) and the canonical documents linked from README. Commands, architecture commitments and mandatory Spec Kit phases below are historical proposals, not current instructions.

# UserX — What are we building?

> **Status: product vision and one unvalidated MVP candidate. There is no working UserX application yet.**
> Read this document first. It explains the problem, the product experience, the current hypothesis, and what remains undecided.

## 1. The simplest explanation

**UserX aims to help early-stage SaaS developers check whether important actions in their products actually work, and show them evidence when those actions fail.**

A developer wants three answers:
1. **Can a user complete the intended task?** Example: sign up, create a proposal, import contacts.
2. **Did the correct outcome occur?** Example: exactly one proposal exists, with the correct data.
3. **Can we reproduce and verify a fix?** Example: a retry no longer creates two proposals.

We are exploring a free/open-source, local-first CLI and simple local report. AI may eventually suggest tests, but must not invent pass/fail evidence. This product does not predict demand, retention, or purchasing behavior.

### Vision versus first experiment

| Layer | Meaning | Status |
|---|---|---|
| **UserX vision** | Evidence-based testing of product workflows, potentially blending user-task and engineering views | Broad direction |
| **Candidate product** | CLI, scenarios, trustworthy outcomes, local evidence; optional AI and report viewer | Proposed |
| **First-value journey** | Sign in, create first project, add task, refresh, verify outcome | **Proposed initial MVP** |
| **Current repository** | Planning docs and Spec Kit integration guidance | **No product code** |

The first working product slice is a meaningful first-value journey. AfterSave remains an optional later fault/retry scenario rather than the foundation of all future UserX features. If a direct Playwright recipe solves it just as well, change the approach.

## 2. One concrete example (later fault-injection scenario)

Imagine Maya built a SaaS app where customers create sales proposals.

- Maya clicks **Create Proposal** and the browser shows **Created!**
- A slow connection interrupts the response.
- She clicks **Retry**.
- The browser now shows one proposal, but the server has actually stored **two proposals**.

A typical UI test checking for **Created!** can miss this defect. A test asserting exactly one saved record would catch it.

**Proposed UserX experience:** Maya selects her important workflow; UserX drives the test app, triggers one controlled network problem, and independently checks the saved data. It produces the exact mismatch and evidence.

This is a fictional instructional example, not a claim that UserX has found a real customer bug.

## 3. What the developer gives UserX

For the first proposed scenario, Maya provides:
- Local or permitted staging URL and **synthetic test account**.
- The steps for creating a proposal (reuse existing Playwright steps).
- The exact API request associated with saving (e.g. POST /api/proposals).
- A unique marker for this run.
- A **test-only read endpoint or database observer** for the saved records.
- An expectation: **exactly one saved proposal** with the correct owner, title, and content.
- A real recovery action available in her application, such as a **Retry** button.

**Why an observer?** Clicking a button, seeing a toast, or getting HTTP 200 does not establish that the intended saved record exists.

**What UserX cannot guess:** her business rule, database authority, authentication details, or what a successful proposal should mean. Those require developer input.

## 4. The proposed run

| Test case | What happens | Expected outcome |
|---|---|---|
| Normal | Form submission succeeds | Exactly one correct record |
| Request never reaches server | Selected request blocked; app-owned Retry is used | Exactly one correct record after retry |
| Response lost after upstream operation | App sees an error; app-owned Retry is used | Still exactly one correct record |

No clearing test data **between** the first attempt and its retry; that would hide the bug. Each independent case begins with a fresh fixture and marker.

## 5. What appears on the screen

Illustrative CLI, **not implemented**:

~~~text
> userx demo
Scenario: Create proposal safely
Case: Lost response, then retry
Expected: 1 saved proposal with marker UX-DEMO-043
Observed: 2 matching saved proposals
Result: FAIL
Evidence: .userx/runs/example/report.html
~~~

The local report would explain the original action, injected condition, whether it fired, application response, independently observed data, actual versus expected results, and reproduction steps.

If the browser cannot contact the observer, the result is **INCONCLUSIVE**, not a green success.

See [worked demo](../demo-walkthrough.md).

## 6. How is UserX different from Playwright?

**Playwright already operates browsers, asserts results, and captures traces.** We will use it rather than build a new browser engine. Other tools already inject failures.

The proposed distinguishing value is **making outcome-based checks easier to configure, understand, reuse, and trust for a small class of critical actions**.

That is a **hypothesis to benchmark**, not an established technical gap. If a plain Playwright example is equally quick to write and diagnose, we should contribute that example upstream instead of building another framework.

## 7. Who the first experiment is for

Early-stage browser SaaS developers with a valuable create-record action and a controllable test environment. Best initial participants: solo developers and teams of roughly 1–5 engineers who can supply test fixtures and an independent read.

Not for testing unknown production sites, real payments, native-only mobile apps, founders without technical access, or replacing actual human usability studies.

## 8. What five minutes realistically means

With suitable Node/browser prerequisites, developers should be able to **run our own self-contained broken demo and see useful evidence** in approximately five minutes. Configuring a real application requires credentials, selectors, fixtures, and an observer; its actual setup time must be measured, not promised.

## 9. Unanswered questions

- Is this problem frequent and important enough for repeated use?
- Can users configure a trustworthy read without our team doing all the work?
- Does the wrapper offer meaningful improvement over competent Playwright?
- Is the stronger first niche actually onboarding, imports, access control, or another type of failure?
- Should the solution be a standalone CLI, small package, recipe, or an existing project contribution?

We will decide with user interviews and hands-on comparison. **No GO decision yet.**

**Next:** [Demo walkthrough](../demo-walkthrough.md) · [Architecture](../architecture.md) · [Decision record](decision.md) · [Validation roadmap](../roadmap.md).

## Current architecture and MVP decision (2026-11-14)

The preferred architectural direction is a **single local TypeScript testing engine** shared by a CLI and a small local React dashboard. The first proposed MVP journey is **sign in → create first project → add task → refresh → verify UI and optional API outcome → report**. The create-proposal retry scenario above illustrates a *possible later fault-injection pack*, not the mandatory first use case. See [PRD](prd.md), [architecture](../architecture.md), and [tech stack](../tech-stack.md). Both differentiation and product-market fit remain unvalidated.

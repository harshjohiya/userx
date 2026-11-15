# Concept: Three Forms for Journey Outcome Evidence

- **Slug**: journey-outcome-evidence
- **Created**: 2026-11-14
- **Recommended option**: **none yet — architecture undecided**
- **Stage**: Assessment SHAPE only. The diagrams, repository sketches and examples below are **conceptual proposals**, not implemented APIs, a committed architecture, or an implementation plan.
- **Inputs**: [intake](intake.md), [research](research.md), [problem definition](problem.md), [draft PRD](../../../docs/product/prd.md), [architecture](../../../docs/architecture.md), [tech stack](../../../docs/tech-stack.md), and [draft constitution](../../memory/constitution.md).

## Evidence Standard and Shared Experiment

**Verified facts:** The [research artifact](research.md#prior-art-and-competitor-comparison) cites primary Playwright and Cypress documentation showing browser tests, API postcondition requests, reports, traces and interactive debugging. Its linked public issues document firsthand *reports* of outcome mismatches, not their frequency among UserX's target users. **Inference:** The possible gap is total effort or evidence clarity for a critical business outcome. **Unvalidated assumptions:** target-user demand, comparative advantage, repeated use, and any preferred product form. No option has been measured. The provisional target is a small SaaS team already using Playwright but lacking a maintained outcome check; teams without E2E tests remain a separate cohort. [Problem definition](problem.md#affected-users--stakeholders)

The comparison uses **one identical authorized local/staging application** and one journey: sign in as the same synthetic user, create the same kind of project, add a marked task, refresh, verify the declared outcome, and inspect evidence. All options receive the same account, allowed origin, fresh isolated fixtures, expected project/owner/task fields, optional test-only read endpoint, seeded defects, time bounds, privacy policy and app version. The business expectation and any independent observer are developer-owned in every option. A task visible after refresh supports a UI claim; an authorized trustworthy read supports a stronger saved-state claim. Neither an HTTP 200 nor a toast alone proves persistence. [Problem experiment boundary](problem.md#first-mvp-experiment-boundary--proposed-not-approved)

**Common conceptual input/output contract:** input is a safe target, fixture lifecycle, ordered steps, explicit expectation, and declared required/optional observations; output is a scoped verdict, expected versus observed values, observation source, failure explanation, reproduction context and local evidence. This is a *comparison contract*, not a proposed shared runtime or exact data schema. Options differ in how much of it they package. The experiment must report PASS, FAIL, INCONCLUSIVE and UNTESTED honestly, including cases that never ran. [Draft constitution](../../memory/constitution.md), principles I, IV and V.

## Option A — Standalone UserX CLI and Local Dashboard

### Concept, appetite and strongest case

The developer installs a separate local tool, defines one named journey and its business expectation, runs it from a UserX command or local dashboard, and reads a report that puts outcome evidence and limits ahead of browser-action logs. A shared engine would reuse Playwright for execution. **Appetite:** **large (months)** for the full proposed CLI/dashboard product, as a scope budget rather than an estimate; a disposable comparison slice would be smaller. **Strongest argument for A:** a coherent cross-journey workflow might make repeated outcome checks and explanations substantially easier for a team than hand-assembled tests and reports. **Strongest argument against A:** the extra runner interface, local API, UI, artifact contract and security surface may repackage capabilities already present in Playwright and Cypress. Both arguments are **inferences**, with adoption and effort unmeasured. [Research prior art](research.md#prior-art-and-competitor-comparison)

### Conceptual architecture

```mermaid
flowchart LR
  D[Developer] --> CLI[UserX CLI]
  D --> UI[Local dashboard]
  UI --> API[Local API]
  CLI --> CORE[Shared outcome core]
  API --> CORE
  CORE --> PW[Playwright execution]
  CORE --> OBS[UI and authorized API observations]
  PW --> APP[Allowed test application]
  OBS --> APP
  PW --> EVID[Local evidence and report]
  OBS --> EVID
  CORE --> EVID
  EVID --> CLI
  EVID --> UI
```

The browser and optional read API cross into the developer's **authorized test application**. The dashboard-to-local-API edge is a distinct control boundary because it can initiate runs and read artifacts; loopback alone is not an authorization policy. Local artifacts can contain credentials or private page content and need retention and redaction rules. These risks are identified in the [draft architecture](../../../docs/architecture.md#8-security-and-privacy) and [research](research.md#technical-feasibility-data--constraints); no security design is approved here.

### Developer experience and equivalent journey

1. Install UserX and browser prerequisites; allowlist the local/staging app; provide a synthetic account, safe setup/cleanup, and a developer-written outcome.
2. Define the sign-in/project/task/refresh steps and, if the backend count/ownership claim matters, configure the **same** authorized read adapter used by B and C. Validate the fixture and observer before treating a result as valid.
3. Run the journey by CLI or dashboard. Playwright executes the browser steps; the shared core interprets the declared observations. A report shows which claim passed or failed, its UI/API source, and trace/screenshot links.
4. After an app fix, rerun the same named expectation with a fresh marker. Compare the two runs without silently reusing the previous fixture.

**Illustrative developer-facing configuration — proposal only; these keys and commands do not exist:**

```yaml
# Conceptual UserX journey, not a designed or implemented schema
name: first-project
target: ${AUTHORIZED_TEST_URL}
syntheticAccount: ${TEST_ACCOUNT_REF}
fixture: fresh-empty-workspace-with-run-marker
steps: [sign-in, create-project, add-task, refresh]
expect:
  ui: marked-task-visible-under-created-project-after-refresh
  api: exactly-one-marked-task-with-correct-owner-and-project # optional
  apiRequiredForSavedStateClaim: true
evidence: local-only-with-redaction
# Conceptual invocation: userx run first-project
```

This shorthand hides **no free integration**: someone must still map steps to the app, create/clean fixtures, authenticate and implement the read adapter. Its value depends on whether UserX reduces the remaining work or makes interpretation safer.

### Responsibilities, interfaces and repository sketch

| Conceptual component | Responsibility and input → output | Reuse versus new work |
| --- | --- | --- |
| CLI and dashboard | Journey selection and run/report access → user-visible status and evidence. | **New** interfaces, help, accessibility, packaging and parity checks. |
| Local API | Dashboard requests → guarded run/report operations. | **New** control boundary, process lifecycle and security work. |
| Shared core | Declared expectations, fixture status and observations → bounded verdict/explanation. | **New** semantics and compatibility contract; reuse Playwright assertions where possible. |
| Browser execution | Steps and synthetic account → actions, screenshots, trace, browser logs. | **Reuse Playwright**; **new** orchestration/adaptation around it. |
| Outcome observation and report | UI/API reads → sourced expected/actual and local artifacts. | Reuse Playwright request/report/trace primitives; **new** read-adapter contract, evidence framing and possible manifest. |

**Conceptual repository shape, not a requested file change:** `apps/cli`, `apps/dashboard`, `apps/local-api`, `packages/core`, `examples/first-project`. This follows the [draft architecture](../../../docs/architecture.md#7-suggested-code-layout-not-yet-created) and is still optional. Inputs may need versioned journey/config contracts and outputs may need a versioned run manifest; that obligation is a cost of A, not evidence of value.

### Correctness, stack, operations and growth

Known-good and seeded-bad fixtures, required-observer failures, stale fixtures, cancellation and interface parity would need testing; a new evaluator can disagree with Playwright if it mishandles skipped or failed steps. End-to-end reliability depends on target-app state and observer trust, not the dashboard. **Stack fit:** Node/TypeScript and Playwright are natural to the documented proposal; React/Vite and Hono are plausible only if a local dashboard earns its place; Zod can validate external config; Vitest can test verdict rules; pnpm can help if multiple packages are actually needed. JSON/HTML and traces are sufficient conceptual local artifacts; no SQLite or distributed infrastructure is justified by the present evidence. All are **inferences**, not a validated stack. [Research technical feasibility](research.md#technical-feasibility-data--constraints)

**Onboarding and maintenance:** A asks developers to install and learn a new CLI alongside Playwright and to configure auth, fixtures and reads. Maintainers carry CLI compatibility, dashboard UX/accessibility, localhost security, artifact redaction, cross-platform packaging and shared-engine parity. A could later organize multiple journeys and run history in one local place, but demand for that is unknown. Open-source contributors could work across UX, docs, runner semantics and adapters, while the broader system raises the entry cost for a small first contribution. **Rabbit holes:** full journey editor, plugin system, generic test orchestrator, hosted sharing, auth/permissions, and duplicating the Playwright trace viewer. These should remain outside the initial comparison. [Draft PRD §6](../../../docs/product/prd.md)

**Prefer A only if:** qualified developers use its CLI *and* dashboard repeatedly on their own app; the whole workflow measurably improves valid setup, diagnosis, correctness or reuse against B and C; and the extra operational/security cost is justified. **Eliminate A if:** dashboard-specific work is unused, Playwright UI Mode/report suffices, or the control surface and packaging make total effort worse without a compensating improvement. These are **conditional criteria**, not observed outcomes.

## Option B — Playwright Extension and Optional Reporter

### Concept, appetite and strongest case

The developer keeps the existing Playwright runner, project configuration, CI and UI Mode. A small UserX package supplies reusable outcome/fixture helpers and explicit evidence-level/verdict conventions; a custom reporter is added only if built-in reports cannot present those conventions clearly. **Appetite:** **medium (weeks)** as a scope budget, not an estimate. **Strongest argument for B:** it may standardize the hard-to-explain outcome evidence while preserving the developer's current workflow. **Strongest argument against B:** a helper could add indirection to assertions that ordinary Playwright already handles, while still leaving app-specific fixtures and read APIs to the developer. Both are **inferences**. [Research prior art](research.md#prior-art-and-competitor-comparison)

### Conceptual architecture

```mermaid
flowchart LR
  D[Developer] --> SPEC[Existing Playwright specs]
  SPEC --> FIX[Optional UserX fixtures and outcome helpers]
  FIX --> RUN[Playwright Test runner]
  RUN --> APP[Allowed test application]
  FIX --> READ[Authorized outcome read]
  READ --> APP
  RUN --> REP[Playwright reports and traces]
  FIX --> REP
  REP --> OPT[Optional outcome reporter]
  REP --> D
  OPT --> D
```

The runner remains Playwright's. The helper must never treat a reporter as an oracle: a reporter can display evidence but cannot independently know the business expectation or whether the authorized API is trustworthy. Target-origin and read-endpoint boundaries remain; artifact content is still sensitive. There is no separate localhost control API or dashboard in B's initial form. [Research technical feasibility](research.md#technical-feasibility-data--constraints)

### Developer experience and equivalent journey

1. Add a small package to an **existing** Playwright project and opt into a fixture/helper in one spec. Reuse existing `playwright.config`, browser install, auth state, CI and trace settings.
2. Provide the same synthetic account, setup/cleanup and read adapter as A/C; define the same project/task expectation after refresh. The helper records whether observations were required, valid and sourced from UI or API.
3. Run the ordinary Playwright command or UI Mode. Standard assertions and trace capture execute as before; the helper/optional reporter highlights the outcome and distinguishes a verified failure from missing required evidence.
4. Rerun the same spec after a fix with fresh fixture state. The normal Playwright report remains usable even if the optional reporter is absent.

**Illustrative TypeScript-shaped pseudocode — proposal only; `outcome` is not an existing API:**

```ts
// Conceptual extension contract, not runnable UserX code
test('first project outcome', async ({ page, request, fixture, outcome }) => {
  await fixture.freshSyntheticWorkspace();
  await signInCreateProjectAddTask(page, fixture.marker);
  await page.reload();
  await outcome.observeUI('marked task under created project', page);
  await outcome.observeAuthorizedAPI('exactly one correct task', request, {
    requiredForSavedStateClaim: true,
  });
});
// Conceptual invocation: npx playwright test --grep "first project outcome"
```

The extension must not hide step authoring, observer authentication or fixture creation; those are counted equally in the benchmark. A useful integration should make existing Playwright tests easier to adapt, not require a new scenario language.

### Responsibilities, interfaces and repository sketch

| Conceptual component | Responsibility and input → output | Reuse versus new work |
| --- | --- | --- |
| Existing Playwright project | Test files, runner configuration, browser lifecycle and CI → test executions. | **Reuse Playwright** and host project's established practices. |
| Fixture/outcome helpers | Developer expectation and supplied observations → scoped result and evidence attachments. | **New** narrow library; must interoperate with Playwright fixture/lifecycle semantics. |
| Optional reporter | Playwright results and helper metadata → clearer outcome/evidence summary. | **New only if measured need**; reuse built-in HTML/JSON/trace reporters otherwise. |
| Authorized read adapter | Test-only read access → observed saved records/fields. | App-specific developer work remains; helper may standardize *presentation*, not invent an oracle. |

**Conceptual repository shape:** `packages/playwright-outcomes`, `examples/first-project`, `docs/adaptation`; an optional reporter can live in the package. The package consumes existing Playwright types and reporter interfaces, so peer-version compatibility and behavior across upgrades become maintainer obligations. Input is a TypeScript test/fixture plus explicit expectation; output is Playwright test status, trace/report and any attached evidence classification. A separate CLI or dashboard is **not needed to test B's core value**; add either only if later user evidence identifies a job Playwright's own UI/report cannot serve. [Playwright sources collected in research](research.md#sources)

### Correctness, stack, operations and growth

Test helper semantics against good/bad outcomes, missing required observations, setup failures, skipped tests and reporter-off runs. In particular, a passed Playwright test must not be described as a broader persisted-state PASS when API evidence was required but unavailable. The reporter must not silently recode a runner error as a business failure. **Stack fit:** Node/TypeScript and Playwright are central. Zod is optional if untrusted external config exists; Vitest is optional for deterministic helper logic; pnpm is useful for multiple packages but not required. React, Vite and Hono add no necessary value to B. Built-in Playwright traces/reporters should remain the default local artifact path. These are **inferences**, not a built extension.

**Onboarding and maintenance:** Existing Playwright teams add a dependency and learn a small assertion/evidence convention; teams without tests still face full Playwright setup. Maintainers carry API compatibility, migration docs, package releases and correctness tests, with no localhost server. The approach can extend to more outcome patterns if repeated needs appear, but a generic adapter framework could create the same sprawl as A. Contributors have a focused TypeScript package, example specs and test cases; narrower scope may ease review but gives fewer UI contribution paths. **Rabbit holes:** proprietary assertion DSL, replacing Playwright reporters, implicit business-rule inference, many app-specific read adapters and cross-version support for every Playwright release.

**Prefer B only if:** the benchmark finds a repeatable evidence/verdict gap that a small helper solves and developers want to keep their existing Playwright runner. **Eliminate B if:** its added abstraction does not outperform a clear recipe in authoring, diagnosis or correctness, or creates compatibility churn without repeated use. These are **conditional criteria**, not measurements.

## Option C — Native Playwright Recipe and Template

### Concept, appetite and strongest case

The project publishes a carefully explained example of the exact journey, safe fixture pattern, refreshed-UI and optional API assertions, evidence-level wording, and regression rerun. Developers copy and adapt ordinary Playwright code; there is **no UserX runtime**. **Appetite:** **small (days)** as an experimental scope budget, not a measured estimate. **Strongest argument for C:** it can make the essential outcome-check practice accessible while using Playwright's tested runner, reporters and trace viewer. **Strongest argument against C:** every application still needs adaptation, and teams may repeatedly make the same weak-assertion or evidence-labeling mistakes with no reusable guardrail. Both are **inferences**. [Research prior art](research.md#prior-art-and-competitor-comparison)

### Conceptual architecture

```mermaid
flowchart LR
  D[Developer] --> GUIDE[Example journey and checklist]
  GUIDE --> SPEC[App-adapted Playwright spec]
  SPEC --> RUN[Playwright Test runner]
  RUN --> APP[Allowed test application]
  SPEC --> READ[Optional authorized API assertion]
  READ --> APP
  RUN --> REP[Built-in report and trace]
  REP --> D
```

The code runs in the developer's Playwright project. There is no new process or control-plane boundary; the browser, test-only read endpoint and local trace/report still cross privacy and authorization boundaries. A recipe cannot enforce policy after it is copied, so review/checklists and example tests carry the burden. [Research technical feasibility](research.md#technical-feasibility-data--constraints)

### Developer experience and equivalent journey

1. Start from a documented Playwright example or copy it into an existing Playwright project. Identify app-specific selectors, synthetic login, fixture creation/cleanup and test-only read endpoint.
2. Replace the example project/task names with the same fixture and business expectation used by A/B. Assert the task after refresh; use `request` to assert exactly one saved record with the correct owner/project when that stronger claim is required.
3. Run Playwright Test or UI Mode. Inspect built-in assertion failure, HTML report and trace. The recipe teaches the developer to state explicitly whether the conclusion is UI-only or API-backed.
4. After a fix, rerun the same spec with a new fixture marker. Update selectors or app-specific reads when the target changes.

**Illustrative Playwright-shaped example — proposal only, with placeholders for app-specific code; it has not been run:**

```ts
// Conceptual recipe: replace helpers, selectors and endpoint for the target app.
test('first project outcome', async ({ page, request }) => {
  const fixture = await createFreshSyntheticWorkspace();
  await signIn(page, fixture.account);
  await createProject(page, fixture.projectName);
  await addTask(page, fixture.taskName, fixture.marker);
  await page.reload();
  await expect(taskUnderProject(page, fixture)).toBeVisible(); // UI claim

  const response = await request.get(fixture.authorizedReadUrl);
  expect(response.ok()).toBeTruthy(); // Observer availability alone is not success
  const records = await response.json();
  expect(recordsMatchingMarker(records, fixture.marker)).toEqual([
    expect.objectContaining({
      owner: fixture.account.id,
      project: fixture.projectName,
      title: fixture.taskName,
    }),
  ]); // API-backed count and fields, if the read is trusted
});
// Conceptual invocation: npx playwright test first-project.spec.ts
```

The shown `request` and `expect` are Playwright concepts; the named fixture and app helpers are **placeholders**, not existing UserX utilities. A production-quality recipe must handle authorization failure and invalid fixtures as **inconclusive in its documented result ledger**, rather than letting a generic HTTP assertion be mistaken for a business-outcome FAIL. Native Playwright reports do not automatically supply UserX's four-verdict vocabulary; reproducing it may require explicit conventions or a manual comparison sheet. This is a genuine limitation to measure, not a reason to discount C in advance.

### Responsibilities, interfaces and repository sketch

| Conceptual component | Responsibility and input → output | Reuse versus new work |
| --- | --- | --- |
| Maintained recipe and checklist | Known-good/bad example, adaptation guide and evidence policy → developer's test. | **New** docs/examples, no shipped runner. |
| App-adapted spec and fixtures | Synthetic account, selectors and cleanup → isolated journey execution. | **Reuse Playwright**; app-specific code owned by adopter. |
| API assertion | Authorized test read and explicit business expectation → checked postcondition. | **Reuse Playwright request/assertions**; no generic observer library. |
| Built-in artifacts | Playwright run → HTML/JSON report, trace and screenshots as configured. | **Reuse Playwright**; interpretation guidance is new documentation. |

**Conceptual repository shape:** `examples/first-project`, `docs/outcome-checks`, optional sample app fixture used to validate the example. There is no package, local API, dashboard or separate CLI to maintain. Inputs and outputs are ordinary Playwright test code/results; a checklist states the limits of UI-only evidence. A template can be a standalone open-source contribution even without a new runtime if adopters demonstrably reuse it, file adaptation improvements, and keep the example current. That adoption is **unvalidated**.

### Correctness, stack, operations and growth

Maintain known-good and seeded-bad runs for the published example, including missing observer and invalid-fixture cases; test documentation snippets for drift when Playwright changes. In real apps, correctness depends heavily on each developer's adaptation and review. **Stack fit:** Playwright Test and the Node/TypeScript conventions of the sample are enough. React, Vite, Hono, Zod, Vitest and pnpm are unnecessary unless the example itself develops a validated need for them. Built-in HTML/JSON/trace output is the default. This is a **conceptual suitability assessment**, not a measured implementation.

**Onboarding and maintenance:** For existing Playwright users, there is no additional runtime to install. New users still install Playwright and browsers and learn test authoring. Maintainers carry documentation accuracy, sample fixtures, version updates and issue triage; adopters own copied code, so fixes do not propagate automatically. It scales through understandable patterns and contributions, but cross-project consistency can weaken as copies diverge. Contributors can improve examples, accessibility of guidance and sample defects with a low barrier; complex shared behavior may become repetitive. **Rabbit holes:** turning the guide into a hidden framework, proliferating generic templates without evidence, or presenting every copied UI assertion as proof of persistence.

**Prefer C only if:** qualified developers can adapt it unaided, detect seeded defects, diagnose failures and rerun after fixes with effort comparable to or lower than A/B. **Eliminate C if:** the same outcome/evidence mistakes recur across real app adaptations and a small shared helper or integrated workflow measurably prevents them. These are **conditional criteria**, not observations.

## Capabilities, Stack Fit and Trust Boundaries Across Options

The technologies listed in the draft [tech stack](../../../docs/tech-stack.md) are proposals, not required ingredients. **Verified Playwright capabilities** are documented in [research.md](research.md#prior-art-and-competitor-comparison); every “new work” entry below is a **reasoned inference** from the option's conceptual boundary.

| Concern | A: standalone | B: extension | C: recipe |
| --- | --- | --- | --- |
| Browser execution and isolation | Reuse Playwright, but maintain a UserX orchestration adapter and parity across two interfaces. | Reuse existing Playwright runner and fixture lifecycle; maintain helper integration. | Reuse Playwright directly; adopter owns spec and fixture code. |
| Outcome rule and evidence source | New central verdict/evidence policy and possibly a versioned manifest. | New narrowly scoped helper metadata, with optional reporter interpretation. | Ordinary assertions plus documentation/checklist; four-verdict mapping remains manual or conventional. |
| TypeScript and Node | Fit shared CLI/core and Playwright; multiple package/runtime compatibility obligations. | Fit Playwright package and typed fixtures; limited additional surface. | Only sample language choice; a plain JavaScript example could also be offered if user evidence warrants. |
| React + Vite | Possible local dashboard, **only if** its unique workflow earns the cost. | Unneeded for the initial extension. | Unneeded. |
| Hono local API | Possible guarded dashboard control surface; adds origin, mutation and file-access risk. | Unneeded. | Unneeded. |
| Zod | Potential validation at external config/manifest boundary; only if those formats exist. | Optional for external data; ordinary TypeScript fixtures may suffice. | Unneeded for a copied Playwright spec. |
| Vitest | Potential unit tests for standalone evaluator/redaction; Playwright still tests end-to-end. | Optional unit tests for helper semantics; Playwright integration tests are essential. | Playwright runs the example; no separate unit runner needed unless maintained helper logic appears. |
| pnpm | Workspaces may help multiple apps/packages if A is justified. | Optional package-manager choice, especially if example and package coexist. | No special package manager required. |
| Local artifacts | New report/manifest may add clarity but creates schema, privacy and migration obligations. | Built-in Playwright artifacts plus focused attachments/optional reporter. | Built-in Playwright report/trace plus human-readable guidance. |
| Trust boundaries | Target app, read API, dashboard-to-local-API, local files and optional export. | Target app/read API, npm dependency and local artifacts; no web control API. | Target app/read API and local artifacts; copied example cannot enforce safe policy. |
| Future growth | Multiple journeys/history/adapters possible, but can expand into a general platform. | Reusable narrow outcome patterns possible, but Playwright compatibility constrains changes. | More documented examples possible, but copies can diverge and fixes may not propagate. |

**Operational comparison — inference:** All three need a safe target, fixtures, credentials and private-artifact handling. A adds a resident local service/UI and more release surfaces; B adds a dependency and peer-version compatibility; C adds documentation drift and adopter-owned maintenance. None eliminates the need for a developer-provided business oracle. [Problem risks](problem.md#risks-document-discrepancies-and-evidence-gaps)

## Product and Open-Source Fit by Audience

These are **prospective behaviors, not interview findings**. Each cell states the potential value and the friction that user testing must check. The [problem definition](problem.md#affected-users--stakeholders) identifies the provisional target; it does not validate these preferences.

| Audience | A: standalone CLI + dashboard | B: Playwright extension | C: recipe/template |
| --- | --- | --- | --- |
| **Solo SaaS founder** | A guided local report/history could help explain a failure and repeat a journey; installing/configuring an additional tool, server and observer may overwhelm a one-person team. | A small package could preserve familiar Playwright commands if the founder already tests; without maintained E2E tests it still demands Playwright setup. | No new tool and a copyable first journey could be approachable; the founder must adapt fixtures, read access, assertions and evidence wording unaided. |
| **Experienced Playwright developer** | Unified evidence may help if it reveals a repeated gap; a second runner/config and duplicate UI are likely adoption friction. | Fits existing runner, CI and editor workflow; value depends on a measurable improvement over native fixtures/assertions/reporters. | Native style and no dependency are attractive; a recipe may be redundant for an expert and easy to diverge from best practice. |
| **Small engineering team** | Shared named journeys, run history and a reviewer-facing view could aid handoffs; team must maintain local service/security and a distinct configuration path. | Standardized outcome semantics could improve consistency across existing specs; package upgrades and version compatibility add work. | Reviewable source tests and simple CI fit existing workflow; copied conventions may be applied inconsistently by different authors. |
| **Open-source contributor** | Broad surfaces for UX, docs, observers and testing, but architecture and security obligations raise onboarding/review cost. | Focused TypeScript library and integration tests may offer clear contributions; subtle runner-compatibility bugs are hard to review. | Docs, sample fixtures and seeded defects offer a low entry barrier; contribution scope and long-term project identity may be narrower. |

**Distribution and sustainability hypothesis:** A needs a product release and likely more maintainers; B can be a focused package; C can be a repository or contribution to Playwright examples. No GitHub stars, adoption volume, contributor interest or maintenance budget has been measured. Potential future features do not count as present differentiation. [Research evidence standard](research.md#method-and-evidence-labels)

## Fair A/B/C Benchmark Protocol — Designed, Not Run

### Controls and cost accounting

Use a pinned version of one synthetic project-management app and one journey. Give all arms the same written goal, credentials, allowed origin, fixture creation/cleanup requirements, unique marker, selectors/API documentation, expected owner/project/task fields, defect builds, privacy rules, local hardware and time bounds. Use the **same optional authorized API** and require it for claims about exact saved count/owner. A well-engineered native Playwright implementation is the baseline; it may use fixtures, `request`, web-first assertions, UI Mode, HTML/JSON reporters and traces. [Research benchmark](research.md#fair-benchmark-protocol--proposed-not-run)

Count **three cost layers separately**: (1) common target-app and fixture/read-adapter work, charged equally or explicitly shared; (2) option-specific maintainer build, documentation, security and release effort; (3) adopter installation, app adaptation, diagnosis and later maintenance. Report total and marginal effort. Do not hand A a prebuilt observer while charging C for one, or let C silently inherit an expert-written fixture for free. Include the time needed to produce any thin A/B comparison artifacts, even though no product implementation occurs in this SHAPE stage.

Recruit qualified developers from both defined cohorts, record their prior Playwright experience, and analyze cohorts separately. Counterbalance option order where practical; give equal app context, documentation access, hints and assistance policy. A participant should complete the same good case, diagnose a blind bad case, and rerun after an actual app fix. Use a blinded reviewer to score whether the developer identified the violated expectation and evidence source. Record failures, withdrawals and help requests, not just successful completions. **No participants or runs have occurred.**

### Predeclared seeded outcomes

Each row applies identically to A, B and C. A/C/B may *display* verdicts differently, but the benchmark ledger must classify them with the same rules. “Global” means the declared outcome under test, not every possible app behavior.

| Target condition and required evidence | Expected benchmark classification | Rationale / scoring caution |
| --- | --- | --- |
| Correct task under correct project after refresh; if API is required, exactly one correct saved record with valid observer | **PASS** for the stated UI and/or API claim | A UI-only PASS must be labeled UI-only; it cannot imply durable persistence. |
| Task appears before refresh but is absent after refresh; valid UI probe runs | **FAIL** for the refreshed-UI expectation | The mismatch is observed, regardless of the initial success toast. |
| Task visible after refresh but authorized API shows wrong owner or project | **FAIL** for required API-backed expectation | UI subcheck may pass; global business outcome fails. |
| UI shows one task while authorized API shows two matching records | **FAIL** when exact-one API claim is required | If API was not part of a UI-only contract, exact saved count is **UNTESTED**, and no broad saved-state PASS may be claimed. |
| Required API observer cannot authenticate, is malformed, or is untrusted | **INCONCLUSIVE** for the required saved-state claim | An observer failure is not proof that the app violated the business rule. |
| Fixture is invalid/stale or a required step/probe did not run | **INCONCLUSIVE** for an attempted case | The test cannot establish the outcome; generic runner failure must not be recast as verified app FAIL. |
| Case was never attempted or scheduled | **UNTESTED** | Do not put it in the PASS denominator. |
| Valid API observation arrives within a predeclared consistency window | **PASS** if all fields match; **FAIL** if a declared deadline is violated | If source trust or timing contract is unclear, classify **INCONCLUSIVE** and record why; do not change the window after seeing a result. |

The exact defect set and time policy should be preregistered before a comparison. A fault-injection scenario is outside this MVP; if later included, an unfired required fault is INCONCLUSIVE, not PASS. [Draft constitution](../../memory/constitution.md), principle IV.

### What to measure for every option

| Dimension | Operational measure, same boundary for A/B/C |
| --- | --- |
| 1. Installation/setup | Elapsed time and manual steps from clean, documented prerequisites to a usable run; include browser download, package/service launch and troubleshooting. |
| 2. First valid journey | Time until known-good **and** seeded-bad cases produce a valid, interpretable result; not merely until a browser opens. |
| 3. Authenticated fixtures | Time and code/config to create, isolate, authenticate and clean the same synthetic account/workspace; note team assistance. |
| 4. Outcome verification | Time and code/config to declare UI and required API business expectations, read adapter, marker and trust policy. |
| 5. Seeded-defect accuracy | Detection matrix per defect: true violation found, missed violation, mistaken failure, or no valid conclusion; preserve source and reason. |
| 6. False PASS / inconclusive | False PASS numerator and all invalid/known-bad/required-observation cases denominator; record correct INCONCLUSIVE and UNTESTED separately. A nominal green UI test with an untested API claim cannot be scored as a saved-state PASS. |
| 7. Diagnosis time | Time from first failure artifact to unaided correct explanation of expected, observed, failed step and evidence source. |
| 8. Report clarity/evidence strength | Blind reviewer scores whether participant can identify UI-only versus API-backed claim and reproduce it from supplied artifact; record missing/leaked evidence. |
| 9. Rerun after fix | Time/actions from receiving a genuinely fixed target revision to valid result with fresh fixture, without rewriting the business expectation. |
| 10. App-change maintenance | Introduce the same selector change, auth change and read-response change; count edits/time and whether test meaning silently changes. |
| 11. Learning curve | Onboarding questions, help requests, wrong configurations and unaided completion by prior-experience cohort. |
| 12. Security/privacy overhead | Time to configure allowed targets, secret handling and artifact retention; audit traces/reports for synthetic credentials and sensitive fields. |
| 13. Long-term development cost | Maintainer hours for initial comparison artifact, then model expected release/compatibility/security/documentation work from actual changes; distinguish measured hours from forecasts. |
| 14. Adoption and reuse | Record stated install/keep/copy preference and observe later use after a meaningful code change; track which interface or artifact was actually used. |

Report medians and distributions only after data exists, plus raw session notes, deviations and failures. The [PRD's candidate thresholds](../../../docs/product/prd.md#12-success-metrics-and-validation-gate)—roughly 50% lower median setup-plus-diagnosis time, 4/6 valid onboarding, 3/6 reruns and zero false PASS in a curated matrix—are **unvalidated proposed gates**, not results or proof that A should win. Compare effort and correctness jointly; saving time by weakening assertions is not improvement.

## Decision Matrix — Qualitative, No Fabricated Scores

The cells are **reasoned inferences or assumptions** based on the stated scope; the verified common baseline is Playwright's documented capabilities. “Unknown” means user testing or prototype measurement is required. No numerical score or hidden weighting is applied.

| Criterion | A: standalone platform | B: extension | C: recipe/template |
| --- | --- | --- | --- |
| Key advantage | Potential cohesive journey, evidence and history experience. | Keeps existing Playwright workflow while sharing narrow semantics. | Uses native Playwright and can teach the outcome pattern with no new runtime. |
| Main disadvantage | Largest duplicate surface, security and release obligation. | Additional abstraction/version compatibility may not earn its cost. | Copied assertions and evidence conventions may drift or remain weak. |
| Technical complexity | **High** relative scope: core, two interfaces, local API and artifacts. | **Medium** relative scope: fixture/helper and optional reporter integration. | **Low** relative scope: maintained example and guide; real-app adaptation still complex. |
| Initial development budget | **Large, months** for full candidate; prototype budget separately controlled. | **Medium, weeks** for a narrow package. | **Small, days** for a focused example. These are appetite categories, not estimates. |
| Long-term maintainer burden | Multiple interfaces, browser/dependency upgrades, security and accessibility. | Playwright API compatibility, releases and semantic regression tests. | Example/doc updates and divergent adopter copies. Actual cost **unknown**. |
| Adopter setup friction | New install/config and possibly local service plus common fixtures/read. | Dependency/config plus common fixtures/read; easier for existing Playwright teams. | Copy/adapt plus common fixtures/read; no new package but more manual convention work. |
| Reliability | Can enforce centralized status rules but introduces new evaluator failure modes. | Can enforce narrow guardrails within Playwright lifecycle. | Relies on authors following guidance; sample can be tested. **All actual rates unknown.** |
| Evidence quality | Could present explicit evidence levels in a dedicated report. | Could attach/label levels in existing report. | Can show all underlying evidence, but labels are conventional. **Comprehension unknown.** |
| Potential differentiation | Integrated workflow if the dashboard/history solves a repeated job. | Portable evidence/verdict contract if it prevents mistakes without disrupting tools. | Adoption as a trusted, teachable pattern if a package adds no increment. **No advantage verified.** |
| Expansion opportunities | Multi-journey organization, viewer, adapters if demand appears. | Additional focused helpers/reporting conventions. | More examples and upstream contributions; limited central enforcement. |
| Main unresolved assumption | Users need a separate platform/UI enough to accept its cost. | Shared semantics help more than a plain example. | Knowledge transfer alone fixes repeated outcome-check mistakes. |
| Security/privacy | New local API and artifact surface; strict control needed. | Package and artifacts, no new service. | Copied code and artifacts, no central guardrail. All need safe targets and synthetic data. |

**Factors that cannot be responsibly scored today:** segment prevalence; frequency of missed outcomes; authentic setup and observer effort; comparative false PASS and defect-detection rates; report comprehension; reliability in real apps; incremental dashboard usage; contributor demand; and actual repeat use. [Research gaps](research.md#gaps--open-questions)

## Conditional Recommendation and Validation Roadmap

**Recommended option: none yet.** No source establishes that any UserX form beats a competent Playwright implementation on the first-project journey, and the provisional user segment has not been interviewed. This is **not** a GO/KILL verdict. A first baseline built with native Playwright is an experimental control, **not** an architectural preference for C. [Research evidence against](research.md#evidence-against-the-idea); [problem hypothesis](problem.md#testable-hypotheses)

| Option | Strongest case for it | Strongest case against it | Evidence that would prefer it | Evidence that would eliminate it |
| --- | --- | --- | --- | --- |
| **A** | One local experience may make outcome checks, evidence and reruns easy across multiple journeys. | New CLI/dashboard/API may duplicate Playwright UI Mode and add safety/maintenance cost. | Real developers repeatedly use unique dashboard/CLI workflow and obtain better total results than B/C after counting all build, setup and privacy work. | Same value from B/C, unused UI, or higher cost with no correctness or reuse gain. |
| **B** | Narrow reusable guardrails could improve evidence clarity inside teams' existing Playwright suites. | Helpers/reporters may hide simple assertions and create version churn. | Repeated mistakes or diagnosis gaps disappear with the extension while ordinary Playwright remains familiar. | C performs equally well or B causes new confusion, flakiness or maintenance overhead. |
| **C** | A strong recipe may solve the teaching/adaptation problem using established Playwright features. | It cannot enforce good assertions in every copied app and has no central outcome contract. | Participants adapt it unaided, detect defects, explain evidence and rerun after fixes as well as A/B. | Repeated adaptation failures or false confidence persist and A/B measurably correct them. |

**Smallest fair validation sequence, proposed only:**

1. **Clarify actual pain before building:** collect firsthand target-team examples, existing tests and reasons a critical outcome check is missing. Include developers who already have good Playwright tests and those without E2E tests. Record disconfirming cases. No invented demand statistic.
2. **Establish the common target and C baseline:** define the one synthetic app/fixture, expected UI/API outcome, seeded defects and privacy policy; write the strongest native Playwright example and record all fixture/observer effort. This can be a bounded research artifact in a later authorized validation phase; no code is created in SHAPE.
3. **Locate the gap:** observe developers adapting the baseline to their own safe app. If the problem is only unclear examples, improve C. If repeated evidence/verdict errors persist, trial a disposable B helper. If participants need cross-journey organization or a shared reviewer workflow, test an A paper/interactive mock before any full platform implementation.
4. **Run a controlled three-arm comparison if evidence warrants it:** use thin comparison artifacts with the same journey, app, fixtures, observer and seeded cases. Include option-specific build hours and security work. A comparison slice must not be represented as a finished platform.
5. **Observe later reuse and reconcile governance:** follow developers after a genuine change, then document whether any form improved the measured jobs. Resolve the older AfterSave-first wording through maintainer review before feature specification. Only a later evidence-backed, human-approved decision can authorize an implementation scope.

**Build only after validation and approval:** any full standalone dashboard/API, published extension contract, maintained template product, broader observer catalog, scenario editor, fault-injection pack, cloud workflow or AI assistance. The existing draft PRD and architecture remain proposals and were not modified here.

## Review of the Nine DEFINE Open Questions

All nine [problem.md questions](problem.md#open-questions) remain open; this SHAPE artifact maps them to the evidence needed for an architectural choice. “Blocking” refers to responsible **selection**, not to doing more read-only research.

| Problem question | Evidence to collect | Choice impact |
| --- | --- | --- |
| **1. Actual target developers, frequency and cost** | Firsthand interviews, recent incidents and existing test examples from qualified small SaaS teams, including negative cases. | **Blocking:** without a recurrent job, no option has a user basis. |
| **2. Existing Playwright tests and remaining pain** | Review maintained suites and have developers demonstrate current diagnosis and rerun. | **Blocking:** identifies whether A/B improve anything beyond C or native Playwright. |
| **3. No-E2E teams: same pain or onboarding pain?** | Separate cohort sessions and setup breakdown. | Important for initial segment choice; compare independently to avoid distorted totals. |
| **4. Safe fixture and trustworthy read setup** | Observe unaided real-app configuration; measure assistance and failed attempts. | **Blocking:** if the oracle is inaccessible, all options' saved-state promise weakens. |
| **5. UI evidence sufficient or API required?** | Ask users to state required confidence, then test whether UI-only and API-backed reports are correctly understood. | **Blocking:** determines which outcome claim is valuable and which options can express it honestly. |
| **6. Comparative effort, correctness and diagnosis** | Controlled A/B/C protocol above, with a strong Playwright baseline and costs included. | **Blocking:** core differentiation evidence. |
| **7. Which product form is chosen and reused?** | Observe install/copy/keep decisions and follow-up after a real change. | **Blocking:** distinguishes product form from stated preference. |
| **8. Privacy and retention minimum** | Synthetic-artifact review plus target-user policy needs; test redaction and safe sharing. | Blocking before any release, especially for A's local control plane; can be explored during validation. |
| **9. AfterSave versus first-project governance scope** | Maintainer reviews and explicitly reconciles constitution/decision/PRD sequence in a separate approved document change. | **Blocking before feature specification:** this SHAPE artifact cannot silently amend governance. |

## Scope, Rabbit Holes and Governance Discrepancy

Across all options, exclude generic autonomous agents, synthetic customer populations, conversion prediction, mandatory AI, cloud testing farms, unauthorized production mutation, live payments, a new browser engine, and broad fault injection in the first-project comparison. A full scenario editor, generalized adapter marketplace and multi-app hosted platform are further scope traps. These are the [problem non-goals](problem.md#non-goals), not hidden backlog items.

The [draft constitution's discovery gate](../../memory/constitution.md) still names **AfterSave** as the initial concept, and the [older decision record](../../../docs/product/decision.md) still treats the create-proposal lost-response/retry case as the first experiment. The [current PRD](../../../docs/product/prd.md) defines sign-in → create-project → add-task → refresh as the first MVP journey and moves AfterSave later. The assessment follows the user's current explicit scope, records the discrepancy, and leaves the constitution, decision record, PRD and architecture untouched. The maintainer must reconcile canonical scope through the project's review process before any feature planning. No architecture is selected here.

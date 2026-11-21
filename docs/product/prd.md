> **Historical document, retained in place for provenance and existing links.** Superseded for current direction by [product](../product.md) and the canonical documents linked from README. Commands, architecture commitments and mandatory Spec Kit phases below are historical proposals, not current instructions.

# UserX — Product Requirements Document (PRD)

**Version:** 0.2 (review draft)  
**Date:** 2026-11-14  
**Owner:** UserX maintainers  
**Product stage:** Pre-MVP / discovery  
**Decision state:** Proposed product direction; implementation requires a documented validation/GO decision  
**Repository:** https://github.com/harshjohiya/userx

> **One sentence:** UserX is a free, local-first developer tool that turns an important web-app user journey into a repeatable test of the intended outcome and a reproducible evidence report.
>
> **Important distinction:** This PRD is a product specification, not a claim that any feature is already implemented, benchmarked, or validated. The repository is private and has no finalized open-source license at the time of writing. Open source is our release goal.

## 1. Executive summary

A founder with a small SaaS team often ships fast and has no dedicated QA engineer. They need confidence that critical journeys still work: sign in, create a project, add a task, invite a colleague, save a proposal, or import a record. Merely seeing a button click succeed or a toast appear is not the same as knowing that the user achieved the intended outcome.

UserX proposes to make those **goal → execution → observation → verification → evidence** checks easier to define and reuse.

**What the product is:** a local CLI plus a local web interface, powered by one TypeScript test engine that reuses Playwright. It runs explicit authorized test journeys, checks developer-defined outcomes using browser and optional test API observations, and produces portable evidence and a runnable regression check.

**What the product is not:** an AI replacement for real users, a human-behavior simulator, a claim of conversion prediction, another browser engine, or a hosted testing cloud. Optional AI-supported exploration is a later research area.

**First MVP journey:** sign in with a synthetic seeded account → create a project → add a task → refresh → check the task is still visible and, if configured, is present in a read-only test API.

**AfterSave:** a separate candidate for a later fault/retry scenario. We are not making record-retry testing the whole product architecture.

## 2. Problem and target customer

### Problem statement

Small SaaS teams often have automated tests that verify interactions but may not clearly connect test failures to the user's actual goal or persistently verified business outcome. Creating a well-explained journey check may require hand-writing browser scripts, fixtures, outcome queries, and a report format.

**Open product hypothesis:** a thin user-goal-oriented workflow layer could reduce this end-to-end setup and diagnosis effort sufficiently to justify installing UserX over simply writing Playwright tests.

### Primary user

**Solo developer/founder or engineer in a 1–5-person product team** maintaining a web SaaS with:
- A local or authorized staging application.
- A realistic synthetic test account and safe fixtures.
- One or more critical first-value journeys.
- Enough technical access to write or adapt an example test.

### Secondary user

A small engineering team's technical product lead who reviews test evidence and regressions via local dashboard or CI artifacts.

### Explicit non-target for v1

Nontechnical market researchers; founders seeking N synthetic people to predict demand; teams testing unauthorized production sites or live payments; native-only applications; enterprise cloud-scale test orchestration.

## 3. Product promise and differentiation

**Intended promise:** "Tell me whether the user's important goal really happened, show me trustworthy evidence, and let me rerun the same check after a fix."

The differentiating hypothesis is **user-goal-centered outcome checks + clear evidence + reusable regression**, not browser driving, screenshots, or a dashboard alone. Playwright already provides all three as foundational capabilities.

### Product principles

1. **Journey is the unit of work:** test a meaningful user outcome, not an arbitrary isolated click.
2. **Truth over confidence:** explicit assertions determine pass/fail, not AI opinions.
3. **Evidence level is visible:** distinguish browser/UI evidence from independently verified API or persisted state.
4. **Runs are repeatable:** stable fixtures, isolation, controllable environment, and consistent reports.
5. **No paid dependency:** core CLI and reports must work offline/local without accounts or model APIs after package/browser installation.
6. **Low configuration burden:** reuse existing Playwright tests and templates; do not invent a complicated proprietary language.
7. **Open ecosystem:** plan for a permissive license after dependency/security review.

## 4. Jobs to be done

- **Before release:** "I want to know whether a new user can complete my core workflow after the code changes."
- **When a test fails:** "I want to see what step and outcome failed and evidence sufficient to fix it."
- **After fixing a bug:** "I want one command that reruns the same journey and shows it is now behaving correctly."
- **When onboarding a tool:** "I want to run a believable demo quickly, without giving a third party credentials or deploying anything."

## 5. Example end-to-end journey: first project created

**Application under test:** a synthetic local project-management SaaS, not UserX itself.

**Goal:** A new user can create their first task and still see it after refreshing the page.

**Given:** a seeded test account, an empty test workspace, and an allowed application origin.

**When:** the test signs in, creates project "Marketing Campaign", adds task "Publish launch notes", refreshes, and reads the resulting page.

**Then:** the task is visible under the expected project; if configured, the test-only API confirms that exactly one correct task exists with the correct owner/workspace.

**Failed example:** the UI initially displays a task that disappears on refresh. UserX records the attempted steps, observed UI state, any network/console errors, expectation mismatch, and available trace.

**Evidence semantics:** a refreshed UI proves visible application behavior; without a trustworthy read-only backend observer, UserX must not overstate this as a guaranteed durable database commit.

## 6. MVP scope: explicit boundaries

### P0 — required for first public developer preview

- **CLI:** initialize sample config, run bundled demo, run a named journey, inspect/report a run, and discover prerequisites.
- **Journey definition:** a small TypeScript-first format using existing Playwright steps, fixtures, expected outcomes, and optional observer callbacks.
- **Execution:** isolated Playwright Chromium browser context; deterministic step sequence; configurable bounded waits and timeouts; safe test account.
- **Observation:** DOM/UI assertions, refreshed UI observation, and one optional read-only test HTTP API observer.
- **Evaluation:** PASS / FAIL / INCONCLUSIVE / UNTESTED with machine-readable reason, scope, evidence source, and policy around missing checks.
- **Evidence:** readable summary, JSON manifest, screenshots on failure, console/network error summaries, links to Playwright trace.
- **Local web interface:** view project, available journeys, previous run summaries, evidence; trigger a manual run through the same engine (single-user localhost only).
- **Replay and regression:** rerun the same journey with fresh isolated fixtures and compare results.
- **Developer ergonomics:** realistic bundled demo with one known-correct and one deliberately broken app fixture.
- **CI:** non-interactive command and documented exit codes; GitHub Actions example and smoke tests on supported machines.

**P0 non-requirement:** the dashboard does not need a full no-code journey editor. A typed scenario template is sufficient if it produces better outcomes than competitors in user trials.

### P1 — after evidence of developer use

Guided scenario editor, richer report filters/history, import from existing Playwright tests, browser matrix beyond Chromium, reusable journey templates, more API observer adapters, URL-safe GitHub issue/PR exports, optional scenario packs such as request loss and retry.

### P2 — future research

AI-assisted journey suggestion, approved exploratory agents, conversion of verified findings to regression tests, integration with real-human testing notes. Model-generated conjectures may never be silently presented as verified results.

### Out of scope

Synthetic user populations, likelihood-of-purchase predictions, unattended production mutation, arbitrary crawling, app-specific business-rule inference without user input, cloud workers, paid subscriptions, generic attack/scanning tools, broad multi-agent orchestration, and own browser engine.

## 7. Functional requirements and acceptance criteria

| ID | Priority | Requirement | Acceptance |
| --- | --- | --- | --- |
| FR-01 | P0 | Developer can run a self-contained demo after installing dependencies | One documented CLI command runs known-good and seeded-broken cases on localhost without account, key, or external service |
| FR-02 | P0 | Developer defines a named journey and expected outcomes | Schema validation rejects missing target, steps, expectation, or invalid allowed origin with actionable error |
| FR-03 | P0 | Runner executes one named journey with isolated synthetic fixtures | Steps run in order, with fresh identifiers and no cross-run state leakage |
| FR-04 | P0 | Browser-level outcome assertions | Detects missing expected task after refresh, records actual locator/evidence |
| FR-05 | P0 | Optional read-only outcome observer | Developer-supplied test API read reports source and expected vs observed fields; unavailable observer is INCONCLUSIVE when required |
| FR-06 | P0 | Honest deterministic run verdict | Valid failing assertion is FAIL; invalid fixture, unmatched required condition, or missing required evidence cannot yield PASS |
| FR-07 | P0 | Diagnostic evidence | Failed run includes step, reason, screenshot/trace reference and scoped observation; raw secrets excluded from default report |
| FR-08 | P0 | Local CLI result and machine output | Human summary + versioned JSON; consistent documented exit status for success, failure and execution/inconclusive errors |
| FR-09 | P0 | Local web results viewer | Developer can view past runs, inspect failures and start a run via shared core while bound to localhost |
| FR-10 | P0 | Repeat and verify fix | After altering deliberately broken demo app, rerun returns valid PASS using newly isolated fixtures |
| FR-11 | P0 | Safety preflight | Reject non-allowlisted targets, unsafe/missing credentials, and invalid cleanup definition before execution |
| FR-12 | P0 | Cross-platform project smoke tests | Install/run documented on Windows 11, Linux and macOS CI; any untested platforms identified |
| FR-13 | P1 | Import existing Playwright journeys | Developer can adapt a current Playwright test without rewriting business logic |
| FR-14 | P1 | Guided scenario setup | Dashboard helps define required journey/observer fields and previews what evidence will be collected |
| FR-15 | P1 | Specialized fault scenario pack | A fault can only be declared exercised if the expected injection was proven applied |
| FR-16 | P2 | Optional AI-assisted discovery | AI hypotheses are labeled and require explicit review before converting to deterministic tests |

### Acceptance scenarios

**AS-01 — Happy path:** Given isolated fixtures and a correct app, when the first-value journey runs, then the user sees PASS with linked steps and evidence.

**AS-02 — Known defect:** Given a deliberately buggy app that loses its task on refresh, when the journey runs, then the verifier returns FAIL with exactly which expectation was violated.

**AS-03 — Observer unavailable:** Given a required API observer that cannot authenticate or return valid data, when the run executes, then the result is INCONCLUSIVE and not reported as PASS.

**AS-04 — Bad configuration:** Given an invalid target/fixture/expectation, when a run starts, then the CLI aborts before destructive actions and reports how to repair the configuration.

**AS-05 — Replay:** Given a fixed app and fresh fixtures, when the same named journey reruns, then the valid outcome is recorded as PASS without reauthoring steps.

**AS-06 — Interface parity:** Given the same scenario and environment, when a user runs via CLI or dashboard, then both invoke the same core contract and produce the same verdict semantics.

**AS-07 — Unauthorized target:** Given an unapproved domain or production destination, when a user attempts to run, then UserX refuses execution by default and explains allowlisting.

## 8. User experience and information architecture

### CLI (proposed commands; not implemented)

~~~text
userx doctor
userx demo
userx init
userx run first-project
userx report <run-id>
userx ui
~~~

### Local dashboard (first preview)

1. **Home / Project:** target origin, safe environment, test journeys and most recent outcome.
2. **Journeys:** names, user goals, most recent result, command to run.
3. **Run detail:** ordered steps, expected/actual values, verifier/evidence level, browser errors, screenshot and trace.
4. **History:** recent runs and comparison of before/after fixing a defect.
5. **Settings / Safety:** allowed origins, redaction, local artifact paths, explicitly enabled test-only observers.

**Core UI principle:** clearly distinguish a verified FAIL from an environment error, unsupported case, missing observation, or AI hypothesis. Avoid implying that a clean dashboard means the app is bug-free.

### First-run flow

Install → run demo → view genuine seeded FAIL and valid PASS → adapt a single TypeScript journey to own local app → configure allowed origin and synthetic account → choose expected outcome → run → read failure → fix → rerun.

## 9. Proposed core architecture

**Architecture:** local-first **modular monolith**; one shared TypeScript engine, two interfaces.

~~~mermaid
flowchart TB
  CLI["CLI"] --> CORE["UserX Core"]
  WEB["React + Vite local dashboard"] --> API["Local loopback API"]
  API --> CORE
  CORE --> JOURNEY["Journey definitions + fixtures"]
  CORE --> RUNNER["Playwright browser runner"]
  CORE --> OBS["UI / optional test API observers"]
  CORE --> EVAL["Deterministic evaluator"]
  RUNNER --> APP["Authorized local / staging SaaS app"]
  APP --> OBS
  RUNNER --> ART["Local run artifacts"]
  EVAL --> ART
  ART --> CLI
  ART --> WEB
~~~

- The **CLI** imports the core engine directly.
- The **dashboard** uses a minimal loopback-only API (one local process) to start a run and read files; it does not duplicate runner logic.
- **Core** owns scenario validation, execution lifecycle, observation, result semantics and evidence assembly.
- **The target SaaS app is external**; UserX does not own its backend/data.
- The **optional AI module** must be a separate opt-in adapter, excluded from evaluation decisions.

See [architecture](../architecture.md) and [technology decisions](../tech-stack.md).

## 10. Data contracts (conceptual)

- **Project:** id, name, targetUrl, allowedOrigins, secretRef (not raw credential), configured journeys.
- **Journey:** id, human goal, setup/cleanup, actions, assertions, observer refs, timeouts, test tags.
- **Run:** id, journeyId, environment, tool/browser/app revision, start/end timestamps, status, fixture marker and artifact refs.
- **Step:** ordered action, start/end, result, context, screenshot/trace references.
- **Observation:** type (UI/API), source, expected, actual, observedAt, error/trust status.
- **Finding:** failed assertion, severity (manually assigned or heuristic-labeled), reproducibility evidence and follow-up state.

The first persistence mechanism is a **versioned JSON run manifest plus locally stored artifacts**. Do not store test credentials or cookies in manifests. Add SQLite only if actual run-history query requirements make it worthwhile.

Proposed exit-code policy: 0 = all required checks passed; 1 = verified test failures; 2 = inconclusive or runner/infrastructure error; 3 = invalid configuration; cancellation uses an explicit documented code. This is a proposed API to finalize during Spec Kit planning.

## 11. Non-functional requirements

| ID | Area | Requirement |
| --- | --- | --- |
| NFR-01 | Local-first | No hosted service, paid API, cloud account or mandatory model to run P0 scenarios |
| NFR-02 | Security | Local API binds to loopback; protects run endpoints with origin checks and per-session authorization; allowlist target origins; no production mutation by default |
| NFR-03 | Privacy | Traces may contain auth state and private data; minimal collection, default redaction and local retention; no automatic telemetry/uploads |
| NFR-04 | Reliability | Seeded good and bad fixtures give repeatable verdicts; missing required observation never becomes PASS |
| NFR-05 | Compatibility | Node 24/26 LTS support goal; Windows 11, macOS and Linux smoke tests; Chromium first |
| NFR-06 | Developer experience | Clear setup diagnosis, type-safe scenario authoring, useful errors, documented run cancellation |
| NFR-07 | Extensibility | Stable versioned schemas and small observer/run interfaces; no requirement to implement plugin framework in v1 |
| NFR-08 | Accessibility | Keyboard-accessible dashboard, readable status not color alone, WCAG 2.2 AA target for owned UI |
| NFR-09 | Documentation | Runnable local demo, architecture diagram, limitation notes, contributor guide and license review |
| NFR-10 | Performance | Default sequential local MVP; user can cancel; memory and artifact caps defined during measured baseline, not invented here |

## 12. Success metrics and validation gate

**These are proposed thresholds, not measured results.**

| Goal | Candidate measure |
| --- | --- |
| Fast introduction | A developer with prerequisites completes demo in **5 minutes or less** |
| Real onboarding | At least **4 of 6** qualified pilot developers configure a useful check with limited assistance |
| Differentiation | About **50% median reduction** in setup + diagnosis time versus a good Playwright-only equivalent, or demonstrably stronger evidence/correctness without extra burden |
| Repeat value | At least **3 of 6** pilots rerun after a real change |
| Truthfulness | **Zero false PASS** across curated missing-observer, invalid-fixture and missing-required-condition cases |
| Reliability | Known-good and seeded-bad demo cases show consistent intended verdicts over repeated local/CI runs |
| Useful reports | Pilot users can state what failed and which evidence supports it without a maintainer verbally interpreting the report |

Comparison is against **competently authored Playwright**, not a deliberately weak baseline. Record setup time, environment limitations, and any contradictory feedback. If the product offers no meaningful improvement, do not proceed with a large dashboard or AI feature set.

## 13. Roadmap and release gates

**Discovery/validation (approximately 14 days):** interviews, Playwright baseline, thin proof, comparative sessions, evidence-backed GO / NEEDS CLARIFICATION / KILL.

**Conditional implementation, in order:**
1. Spec Kit constitution check, feature specification and acceptance tests.
2. Bundled first-value journey, seeded correct and broken target app.
3. Core execution/observer/verdict, CLI and JSON manifest.
4. Minimal local dashboard backed by the same core.
5. Privacy, error handling, cross-platform smoke tests, and report clarity.
6. Packaging, docs, contribution setup, external pilots, and validated release gates.

**Post-preview:** richer journey configuration and scenario packs, optional AI research. Avoid commitments to cloud or autonomous testing until there is repeated user need.

## 14. Main risks and mitigations

| Risk | Why it matters | Mitigation |
| --- | --- | --- |
| Commodity Playwright wrapper | No reason to adopt another tool | Compare against existing UI mode, traces, reporters and an excellent recipe |
| Outcome observer setup too hard | Developers abandon onboarding | Browser-only value first; one optional HTTP read; reuse existing tests |
| False confidence | Developers may ship real bugs | Evidence-level display; deterministic verdicts; strong INCONCLUSIVE handling |
| Browser flakiness | Users stop trusting reports | Isolation, web-first assertions, bounded waits, repeatability runs |
| Local API exposure | A local dashboard with run permissions is sensitive | Bind 127.0.0.1, authorize mutations, check origins, no remote access by default |
| Sensitive traces | Screenshots/network data can expose credentials | Redaction, local-only artifacts, retention policy, explicit export |
| Open-source licensing | Can't promise license compatibility blindly | Dependency audit before Apache-2.0 LICENSE/public release |
| Too broad a roadmap | Delayed usable tool | One independently testable first-value journey; defer dashboard complexity |
| Inconclusive market evidence | Wrong niche chosen | Keep formal GO / NEEDS CLARIFICATION / KILL decision before scale-up |

## 15. Open decisions

- Is the first niche first-value onboarding, saved-state integrity, import reconciliation, or something else developers already complain about repeatedly?
- Is the best form a standalone CLI, Playwright reporter/fixture extension, reusable recipe, or combination?
- How much configuration effort can the target developer tolerate?
- Which test-only read adapter is easiest to validate across real apps?
- Is a minimal dashboard useful beyond Playwright's UI mode/report?
- Should a full journey editor wait until after CLI adoption? (Proposed: yes.)
- Which exact Node/Playwright versions and package security baselines will be pinned at implementation time?

## 16. Governance and delivery definition

Every feature must be traceable to a reviewed user story and acceptance scenario, have a Spec Kit spec/plan/tasks, and be implemented on its own branch with tests and a PR targeting main. The project owner reviews all product-scope changes; no autonomous merges.

**PRD approval is not the same as market GO.** After approval, use a Spec Kit *assessment* to decide whether to build this candidate. Then pass its approved outcome to feature specification and implementation.

**Related:** [Product overview](overview.md) · [Architecture](../architecture.md) · [Tech stack](../tech-stack.md) · [Development workflow](../development-workflow.md) · [Roadmap](../roadmap.md).

**Technical source references:** [Node.js release schedule](https://nodejs.org/en/about/previous-releases), [Playwright docs](https://playwright.dev/docs/intro), [Playwright reporters](https://playwright.dev/docs/test-reporters), [pnpm workspaces](https://pnpm.io/workspaces/), [Hono Node adapter](https://hono.dev/docs/getting-started/nodejs), [Vitest](https://vitest.dev/guide/), [Vite](https://vite.dev/guide/).

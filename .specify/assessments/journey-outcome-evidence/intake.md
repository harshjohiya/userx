# Idea Intake: Journey Outcome Evidence

- **Slug**: journey-outcome-evidence
- **Created**: 2026-11-14
- **Source**: User-provided proposal in this conversation, informed by `docs/product/prd.md`, `docs/architecture.md`, `docs/tech-stack.md`, `docs/product/overview.md`, and `.specify/memory/constitution.md`; additional project context in `README.md`, `docs/demo-walkthrough.md`, `docs/product/decision.md`, `docs/roadmap.md`, and `docs/development-workflow.md`.
- **Type**: new-capability
- **Status**: Assessment intake only. No product approval, implementation, user interviews, or comparative benchmark is recorded here.

## Idea (as captured)

> We are building UserX, a free, open-source, local-first developer testing tool.
>
> Our first proposed MVP: A developer defines an important SaaS user journey, UserX executes it using Playwright, verifies the expected UI or authorized API outcome, and produces reproducible failure evidence.
>
> Example: Sign in -> Create project -> Add task -> Refresh -> Verify saved result -> Generate report.
>
> Assess whether this product offers meaningful value beyond existing Playwright capabilities.

The project documents describe this as a proposal. No UserX application has been implemented. The create-proposal duplicate-after-retry story in the walkthrough illustrates a possible later specialized scenario, not the required first journey.

## Restated

Explore a local developer tool that reuses Playwright to run a developer-defined SaaS journey, compares observed UI and optional authorized read-API results with explicit expectations, and records evidence suitable for diagnosis and rerunning after a fix. Determine in later assessment stages whether this packaging provides meaningful value beyond competent Playwright use.

## Origin & Context

- **Raised by**: User in this conversation; project documentation attributes the broader proposal to UserX maintainers.
- **When**: 2026-11-14.
- **Trigger**: [NEEDS CLARIFICATION: Which firsthand developer incident or repeated workflow prompted this particular first-journey proposal?] The documents present illustrative failures and a planned comparison, not validated demand.
- **Project state**: Pre-MVP discovery. The PRD and architecture are review drafts; no human-approved GO or validated architecture is documented.

## Target Users and Their Real Problems to Validate

- **Proposed primary users**: Solo developer/founder or engineer in a roughly 1–5-person team maintaining a browser SaaS, with access to a safe local or staging environment and synthetic fixtures.
- **Proposed secondary users**: Technical leads who review regression evidence in local or CI artifacts.
- **Problem hypothesis**: Developers may spend substantial effort assembling browser steps, fixtures, outcome assertions, authorized read access, and diagnostic reports for critical journeys. A click, success message, or unrefreshed UI state may not establish the intended saved outcome.
- **Unknown**: Whether these users encounter this problem often enough, and find existing tools insufficient enough, to adopt and rerun another tool. No interview finding is claimed.

## Exact Product Promise to Test

> A developer can define one important user goal and its expected outcome, run it against an authorized test application with Playwright, see precisely which UI or optional read-API observation supports the result, and rerun the same check after a fix with reproducible local evidence.

This is an intended promise, not a demonstrated capability. The developer supplies the business expectation and any authorized independent read; UserX does not infer either. A refreshed UI observation establishes visible behavior, while a trustworthy read API may support a stronger saved-state claim. Missing required evidence cannot be called PASS; PASS, FAIL, INCONCLUSIVE, and UNTESTED remain distinct.

## Existing Alternatives to Compare

- A well-authored Playwright Test using fixtures, browser assertions, API requests or test-only reads, traces, screenshots, reporters, and UI mode.
- A reusable Playwright fixture, reporter, template, or documented recipe contributed to the existing ecosystem instead of a standalone UserX product.
- Manual reproduction with a test query or authorized API read, followed by a conventional regression test.
- Existing browser testing and fault-injection tools where a later retry/failure scenario is evaluated.

These are comparison candidates named or implied in the project documents. Their effectiveness for this exact journey has not been measured here.

## Key Unvalidated Assumptions

- A journey-and-outcome wrapper reduces **total** authoring, fixture, read-adapter, and diagnosis effort compared with strong Playwright-only practice.
- Developers can state a precise business outcome and configure trustworthy observations with limited assistance.
- The initial sign-in/project/task/refresh journey is the right narrow entry point and reveals failures users care about.
- Local evidence and verdict semantics materially improve understanding or correctness beyond existing Playwright reports.
- The check is repeatable across meaningful code changes and valuable enough to rerun.
- A separate CLI and local viewer, as proposed in the PRD, offer enough incremental value to justify their setup and maintenance.
- The proposed architecture and technical stack are appropriate; neither has been validated by user comparison.

## Initial MVP Boundaries (Proposed, Not Approved)

- **First journey**: Sign in with a synthetic account, create a project, add a task, refresh, verify the declared UI outcome, optionally check an authorized read-only test API, and produce a local evidence report.
- **Core behavior under consideration**: Reuse Playwright; require explicit expectations and safe fixtures; distinguish observation source and verdict; support rerunning the same journey after a change.
- **Operating boundary**: Free, open-source goal; local-first core without a mandatory hosted account or paid model; authorized local/staging targets only, with synthetic data and protected traces.
- **Outside this first journey**: Generic synthetic-user simulation, autonomous site-wide testing, production payments or unauthorized targets, conversion prediction, mandatory AI, a new browser engine, and cloud-scale orchestration. The create-proposal lost-response/retry scenario remains a separate possible later experiment.
- **Packaging still open**: Standalone CLI, small Playwright extension, reusable recipe, and any dashboard scope must be decided from evidence rather than treated as validated requirements.

## Evidence Required to Proceed

- Firsthand accounts from relevant developers of actual journey/outcome failures, their frequency and cost, current tests, and reasons existing Playwright work is or is not sufficient; include disconfirming accounts.
- A strong Playwright-only baseline for the *same* journey, including fixtures, any read adapter, assertions, traces/reporting, and total setup plus diagnosis time.
- A narrowly scoped UserX prototype or equivalent comparison artifact, only in the later validation stage, assessed against that baseline on the same task and environment.
- Observed pilot attempts on developers' authorized test applications: configuration effort and assistance, ability to state the expected outcome, report comprehension, and willingness to rerun after a real change.
- Correctness evidence across known-good and seeded-bad outcomes, missing or invalid required observers, bad fixtures, and unattempted cases, checking that none produces a false PASS.
- A documented comparison of standalone tool, Playwright extension, and recipe options, followed by a human-reviewed GO / NEEDS CLARIFICATION / KILL decision before feature planning or application implementation.

## First-Glance Unknowns

- [NEEDS CLARIFICATION: Which specific real-user incidents make this journey a priority over other workflows?]
- [NEEDS CLARIFICATION: What outcome and evidence level do developers require for their own applications?]
- [NEEDS CLARIFICATION: How much fixture and authorized read-adapter setup can target users complete themselves?]
- [NEEDS CLARIFICATION: Does UserX reduce total effort or improve diagnosis/correctness compared with competent Playwright?]
- [NEEDS CLARIFICATION: Which packaging, if any, earns installation and repeated use?]

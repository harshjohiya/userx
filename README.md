# UserX

**Test the outcome, not just the click.**

UserX is a local-first, AI-assisted testing project for SaaS founders and software developers. It helps teams discover important user journeys, turn them into reviewable tests, execute them in a real browser, and verify whether the application actually delivered the expected outcome.

The goal is to find broken workflows and silent failures before they reach real users, without requiring a dedicated QA team or a mandatory paid AI API.

> **Status:** Private experimental preview. The core, CLI and local dashboard are implemented on `main`. Broader AI-agent onboarding is under development. Independent developer validation, product approval and public release are still pending.

[Quick start](#quick-start) · [Architecture](#architecture) · [Evidence](#validation-and-evidence) · [Roadmap](#roadmap)

## Why UserX?

A successful browser action does not necessarily mean a successful user outcome.

Imagine a customer creates a task. The application displays a success message, but the record is missing, duplicated, assigned to the wrong project or saved with incorrect data. A test that only checks the success message may miss that problem.

UserX combines browser execution with explicitly declared expectations and separately authorized evidence sources. Instead of asking only **“Did the button work?”**, it asks **“Did the user achieve the intended result, and what evidence supports that conclusion?”**

Native Playwright can already implement these checks. UserX builds on it rather than replacing it; the hypothesis is that reusable outcome classification, assisted authoring and comparable evidence can reduce repetitive testing and diagnosis work. That productivity advantage has not yet been established by independent studies.

## What UserX does

| Capability | How it helps |
| --- | --- |
| Assisted journey authoring | Discover allowed pages and controls in registered applications, draft structured actions from a testing objective and review them before execution. |
| Real browser execution | Exercise approved workflows using Playwright and Chromium rather than relying on an AI prediction of application behavior. |
| Outcome verification | Compare declared expectations with refreshed UI observations and separately authorized saved-state reads. |
| Multi-source evidence | Identify which required observations match, contradict the contract or remain unknown. |
| Local workspace | Manage registered projects, save and reopen journeys, and retain project-scoped redacted reports across restarts. |
| Regression comparison | Compare compatible baseline, failure and recovery reports to inspect changes in outcomes. |
| Optional AI | Use deterministic drafting without a paid AI API, or opt into the reviewed Anthropic planner. |
| Developer integration | Run registered workflows from the CLI or use the reusable outcome-core package in existing Playwright tests. |

The current preview is designed for authorized local or staging environments with synthetic test data and trusted application integrations. Arbitrary URLs, fully autonomous testing and large-scale simulated users are not established capabilities of the main branch.

## How it works

1. **Connect an application.** Select a registered project and define the allowed application scope.
2. **Describe a goal.** For example, “Create a task and verify that it is saved in the correct project.”
3. **Discover and draft.** Inspect permitted pages and controls; generate a structured candidate journey.
4. **Review and approve.** Check browser actions, synthetic inputs, permitted requests, expected outcomes and required observers. Approve the exact reviewed run.
5. **Execute and observe.** Playwright performs the journey. Developer-owned observers collect refreshed UI and independent saved-state evidence.
6. **Diagnose and rerun.** Inspect the verdict, identify mismatched or unavailable sources, fix the issue and repeat with fresh fixtures.

### Example: creating a task

| Required observation | Expected | Observed in a hypothetical faulty run |
| --- | --- | --- |
| Refreshed UI | One task titled “Publish launch notes” | MATCH |
| Authorized saved-state read | One task with the correct title and project | MISMATCH — duplicate record |

**Result: FAIL.** The user-visible workflow appeared successful, but the independent evidence contradicted the expected outcome.

### Understanding verdicts

| Verdict | Meaning |
| --- | --- |
| **PASS** | All required, valid observations support the declared outcome. |
| **FAIL** | Valid evidence establishes a contradiction under the classifier's precedence rules. |
| **INCONCLUSIVE** | Required evidence is unavailable, invalid or insufficient to establish the outcome. |

**UNTESTED** is a separate journey state, not a fourth business verdict. An execution error is not automatically a product defect. A PASS is limited to the declared checks, not proof that the entire application works.

## Architecture

UserX separates planning, approval, execution, evidence collection and deterministic classification. The following diagram represents the unified local experiment on `main`.

```mermaid
flowchart TD
    F["Founder / developer"] --> D["Local dashboard"]
    F --> C["CLI / existing Playwright tests"]
    D --> L["Loopback Node service"]
    L --> W["Local project registry and workspace"]
    L --> A["Assisted journey authoring"]
    A --> M["Read-only browser discovery"]
    M --> P["Deterministic or optional AI planner"]
    P --> R["Structured draft and human approval"]
    R --> E["Approved workflow execution"]
    E --> S["runWorkflow SDK"]
    C --> S
    S --> B["Caller-owned Playwright actions"]
    B --> T["Authorized test application"]
    S --> O["Required evidence observers"]
    O --> U["Refreshed UI evidence"]
    O --> V["Authorized saved-state evidence"]
    U --> K["Outcome core: classifyEvidence"]
    V --> K
    K --> J["Redacted report: verdict and source checks"]
    J --> D
    J --> C
```

### Components

| Component | Responsibility |
| --- | --- |
| [Local dashboard](apps/local-dashboard/) | React, TypeScript and Vite interface for project settings, authoring, approval, results and comparison. |
| [Local product service](packages/local-product/) | Loopback Node.js service for trusted project registration, workspace state, discovery and reviewed execution. |
| [Assisted journey](packages/assisted-journey/) | Bounded discovery, structured candidate plans, planner adapters and validation. |
| [Outcome core](packages/outcome-core/) | Framework-independent deterministic classification, multi-source evidence handling and the asynchronous `runWorkflow` interface. |
| [CLI](packages/cli/) | Registry discovery, workflow execution and redacted JSON reporting with stable exit codes. |
| [Example integrations](examples/) | Synthetic fixtures and application-specific adapters; trusted code supplies authentication, allowed actions and observations. |
| [Tests](tests/) and [experiments](experiments/) | Native Playwright controls, classifier comparisons and real-application research. |

**Technology:** Node.js 24+, TypeScript, JavaScript (ES modules), React, Vite, Playwright, Chromium, npm and GitHub Actions. The default deterministic path does not depend on a hosted service or paid model API.

The AI planner does not decide PASS or FAIL. It proposes actions; reviewed contracts and the outcome core determine verdicts from actual observations. See the [architecture reference](docs/architecture.md) and [package API](packages/outcome-core/README.package.md).

### Trust and privacy

- Use only applications and accounts you are authorized to test, with synthetic fixtures and narrowly scoped permissions.
- Discovery is bounded and read-only; execution requires explicit approval of actions and evidence. Current integrations restrict writes rather than allowing unrestricted autonomous activity.
- App-specific observers must establish authorization, scope, freshness and completeness. Caller attestations alone do not prove those properties or universal storage durability.
- Local reports redact raw record values; inspect any traces or exports before sharing. Imported reports are not independently verified.
- If the optional external planner is enabled, review the exact sanitized input before sending it to the provider. Its own data handling and usage charges may apply.

## Quick start

### Requirements

- Access to this private repository
- Node.js 24 or newer and npm
- Chromium installed through Playwright

```bash
git clone https://github.com/harshjohiya/userx.git
cd userx
npm ci
npx playwright install chromium
```

On Linux, browser dependencies may require `npx playwright install --with-deps chromium`.

### Explore the dashboard

```bash
npm --prefix apps/local-dashboard ci
npm --prefix apps/local-dashboard run dev
```

Open [http://127.0.0.1:4179](http://127.0.0.1:4179). To inspect the included examples, load `apps/local-dashboard/examples/trace-labels.json` and import the six reports in `apps/local-dashboard/examples/reports/`.

This starts the report viewer. For the integrated authoring and execution experience, first configure a supported synthetic application fixture and follow the [unified local product and general application onboarding guide](apps/local-dashboard/README.md#unified-local-product). With an authorized running fixture and the appropriate integration configuration:

```bash
npm run userx:local
```

### Run the research baseline

```bash
npm run typecheck
npm run test:helper-unit
npm run test:outcome-core
npm run compare:outcome
npm run test:checker
```

Keep port 4178 free for the baseline fixture. Negative native tests intentionally fail; the comparison checks the expected defect and supporting evidence. Passing research tests do not mean every tested application outcome is healthy.

For your own existing Playwright workflow, consult the [CLI guide](packages/cli/README.md), [developer preview](examples/developer-preview/README.md) and [outcome-core package documentation](packages/outcome-core/README.package.md). An authorized alpha.1 tarball can be installed locally with `npm install --ignore-scripts ./userx-outcome-core-0.1.0-alpha.1.tgz`; the alpha.2 candidate adds multi-source evidence. There is no public package installation at present.

## Validation and evidence

The repository contains controlled experiments on a synthetic SaaS fixture and real local Trace and Vikunja applications.

| Experiment | Clean baseline | Controlled fault | Recovery | Observer unavailable |
| --- | --- | --- | --- | --- |
| Trace meeting workflow | PASS | FAIL — incorrect saved summary | PASS | INCONCLUSIVE |
| Vikunja task creation | PASS | FAIL — incorrect saved title | PASS | INCONCLUSIVE |

These are recorded results from bounded founder/engineering evaluations, not new benchmark results or discovered upstream bugs. The faults were deliberately introduced. Trace used deterministic substitutes for AI processing; semantic AI quality was not tested.

- [Trace authoring and founder results](apps/local-dashboard/README.md#trace-founder-results) and [multi-source deletion evaluation](docs/development.md#trace-founder-evaluation).
- [Vikunja registered application evaluation (PR #38)](https://github.com/harshjohiya/userx/pull/38) and [completion-control fix (PR #39)](https://github.com/harshjohiya/userx/pull/39).
- [Native Playwright comparison](docs/validation/outcome-helper-vs-native-results.md), [controlled faults](docs/validation/vikunja-controlled-faults-results.md) and [independent developer study kit](docs/validation/vikunja-asynchronous-study-kit.md).

Independent usability, total developer effort, broad application coverage and recurring customer demand remain unvalidated. UserX does not replace human usability research, security testing or comprehensive QA.

## Roadmap

The long-term vision is to make outcome-driven testing accessible to founders from the earliest product iteration through release. The roadmap below distinguishes implemented capabilities, open development work and conditional ambitions.

| Stage | Direction | Status |
| --- | --- | --- |
| Foundation | Deterministic outcome core, independent evidence, CLI and native Playwright comparison | Implemented |
| Local experience | Registered applications, assisted authoring, review, execution, saved journeys and comparison | Implemented experimental preview |
| URL-based onboarding | Bounded application mapping and candidate generation with trusted integration handoff | In review — [PR #40](https://github.com/harshjohiya/userx/pull/40) |
| First-time testing agents | Persona-guided read-only exploration, external agent/MCP connection, observed friction and candidate journeys | Draft — [PR #41](https://github.com/harshjohiya/userx/pull/41) |
| Developer pilot | Guided setup, permissions, Codex connection, findings and sanitized exports | Draft — [PR #42](https://github.com/harshjohiya/userx/pull/42) |
| General availability | Improve onboarding, validate usefulness independently, review security and packaging, and pursue an open-source release | Conditional |
| Continuous testing | Reusable journey libraries, release regression checks and CI integration for consumer applications | Proposed |
| Scaled AI testing | Explore diverse synthetic user personas and an ambitious simulation of up to 1,000 software-engineer-style testing agents, subject to reliability, permissions and resource constraints | Long-term research idea |

The scaled-agent concept is not an existing feature, a promise of 1,000 real engineers, or a substitute for real customer research. Hosting, collaboration, greater autonomy and wider release require separate validation and approval. See the [canonical roadmap](docs/roadmap.md), [product gates](docs/product.md) and [task tracker](docs/task.md).

## Development and contribution

Read [AGENTS.md](AGENTS.md) and the [development guide](docs/development.md) before making changes. Use focused branches and pull requests, preserve native comparison controls, and document exact test results and limitations. Do not commit credentials, production data or unredacted traces.

Additional references: [developer workflow](docs/user-workflows.md) · [research evidence index](docs/research/evidence-index.md).

## License and availability

UserX is currently a private experimental repository with an open-source release ambition. The [MIT license](packages/outcome-core/LICENSE) covers the outcome-core implementation and approved package materials; it is not a blanket public-release authorization for the entire repository.

---

**Build with confidence in what your users can actually accomplish.**

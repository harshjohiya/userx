# UserX architecture v1 — Journey → Outcome → Evidence

**Status:** Proposed, pending PRD and market validation. No product implemented.  
**Architecture:** Local-first TypeScript modular monolith.  
**Start:** [PRD](product/prd.md) · [Tech stack](tech-stack.md) · [Product overview](product/overview.md)

## 1. What does UserX actually do?

Suppose a founder has a small SaaS. A first-time customer should be able to sign in, create a project, add a task, refresh, and still find the task. UserX runs that **whole user journey**, checks developer-supplied expectations using the available evidence, and creates a report the engineer can use to fix and regress-test the problem.

It does not claim to simulate human intent, automatically know business rules, or predict conversion.

## 2. One shared testing engine, two interfaces

~~~mermaid
flowchart TB
  DEV["Developer"] --> CLI["CLI"]
  DEV --> UI["Local React/Vite dashboard"]
  CLI --> CORE["Shared TypeScript Core Engine"]
  UI --> API["Local Hono API"]
  API --> CORE
  CORE --> JOURNEY["Journey Manager + fixtures"]
  JOURNEY --> ORCH["Test Orchestrator"]
  ORCH --> PW["Playwright Browser Runner"]
  ORCH --> EVT["Event Collector"]
  ORCH --> OBS["Outcome Observers"]
  PW --> APP["Authorized app under test"]
  OBS --> APP
  PW --> EVAL["Result Evaluator"]
  OBS --> EVAL
  EVT --> EVAL
  EVAL --> REPORT["Evidence + Reporting"]
  REPORT --> DISK[("Local JSON / HTML / screenshots / trace")]
  DISK --> CLI
  DISK --> UI
~~~

**The important design rule:** CLI calls the core directly; dashboard calls a very small localhost API that invokes the **same core**. There are not two separate test-runner implementations.

## 3. Component responsibilities

| Component | What it owns | Why it exists |
|---|---|---|
| **CLI** | Commands, arguments, statuses, CI exit codes | Run automated tests without an interactive web interface |
| **Dashboard** | View/configure journeys, start runs, inspect reports | Founder-friendly local interface |
| **Journey Manager** | User goal, steps, fixtures, expected outcomes | Organizes tests around a meaningful user task |
| **Orchestrator** | Isolated setup, execution, observation, cancellation, cleanup | Coordinates a repeatable test |
| **Browser Runner** | Actual clicks, typing, navigation, refresh, browser assertions | Reuse Playwright instead of reinventing a browser |
| **Event Collector** | Console/network errors, screenshots and trace references | Diagnostic evidence |
| **Outcome Observers** | Refreshed UI; optional read-only test API | Compare actual result with expectations |
| **Evaluator** | Deterministic PASS/FAIL/INCONCLUSIVE/UNTESTED | Avoid false confidence and subjective model verdicts |
| **Evidence Engine** | JSON manifest, HTML summary, trace links | Make failures actionable and reproducible |
| **Local storage** | Scenario metadata, run history, artifact files | No required hosted account, database or cloud |

## 4. One complete developer journey

1. **Define:** Developer sets test URL, allowed origin, synthetic account, steps, and expected outcome.
2. **Prepare:** UserX validates configuration and creates isolated fixture data.
3. **Run:** Playwright performs the signup/project/task steps and refreshes.
4. **Observe:** UI observer checks visible state; optional read-only test API independently checks persisted state.
5. **Evaluate:** Rule-based comparison records whether the declared outcome held. The report distinguishes UI-only evidence from API evidence.
6. **Explain:** JSON/HTML report shows the failed step, expectations, observations, screenshots, network/console clues and trace.
7. **Rerun:** After fixing the app, developer reruns the **same journey** using fresh fixtures and compares the result.

### Example

Expected: a new task named "Publish launch notes" still exists after refresh. Observed: the task disappeared. Outcome: **FAIL for a UI-visible task assertion**. Without a trustworthy backend observer, UserX does not claim definitive durable-database failure.

## 5. Honest results

| Condition | Meaning |
|---|---|
| PASS | All required, valid assertions passed in this execution |
| FAIL | At least one valid, required assertion definitively mismatched |
| INCONCLUSIVE | Environment, execution or required observation cannot establish outcome |
| UNTESTED | Run was not attempted |

Never report PASS when a required observer or fault did not execute. Keep reasons and evidence-level annotations in the run manifest.

## 6. Main technology choices

| Area | Recommendation |
|---|---|
| Runtime | Node.js 26 LTS; Node 24 compatibility target |
| Language | Strict TypeScript |
| Monorepo | pnpm workspaces |
| CLI | Commander.js |
| Dashboard | React + Vite; Tailwind + selected shadcn/ui |
| Local API | Hono, loopback-only, guarded mutations |
| Browser | Playwright Test, Chromium first |
| Scenario validation | Zod |
| Unit tests | Vitest |
| Storage | Local JSON/HTML and Playwright traces; SQLite deferred |
| CI | GitHub Actions |

Details, trade-offs and alternatives are in [tech-stack.md](tech-stack.md).

## 7. Suggested code layout (not yet created)

~~~text
apps/
  cli/
  dashboard/
  local-api/
packages/
  core/
    journeys/
    orchestration/
    runner/
    observers/
    evaluation/
    evidence/
examples/
  sample-saas/
tests/
docs/
specs/
.specify/
~~~

These are logical boundaries within a **single monolith**; not separate deployed services. Avoid additional packages until actual code warrants them.

## 8. Security and privacy

Allow localhost targets by default and specifically approved staging targets when needed. Deny arbitrary target URLs and unapproved observer access. Use synthetic credentials and fixtures. Avoid live payments and customer data. Keep traces local (they may contain secrets). Bind the dashboard API to 127.0.0.1 by default and protect mutating endpoints with a per-session capability plus origin/host validation; no wildcard CORS or Internet exposure.

## 9. MVP scope and future options

**MVP:** CLI, journey definition, Playwright browser execution, UI checks, one optional API observer, transparent verdicts, screenshot/trace evidence, local HTML viewer, and a seeded correct/broken demonstration application.

**After MVP:** dashboard authoring improvements; additional observer adapters; fault-injection scenario packs such as AfterSave; optional AI-suggested exploration. AI can propose tests but not certify outcomes.

**Not in MVP:** synthetic personas predicting customer decisions, complex agent orchestration, remote test farms, cloud accounts, microservices, persistent server database, and arbitrary website testing.

## 10. The unresolved product risk

Playwright already supports tests, screenshots, traces and reporting. The justification for UserX must be **measurably easier, clearer, and more repeatable outcome-driven testing**. Validate against a competent Playwright baseline before investing in a full feature set.

See [PRD](product/prd.md) for requirements, acceptance scenarios and success metrics. See [roadmap](roadmap.md) for go/no-go decisions.

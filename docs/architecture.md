# UserX architecture — from the user journey to the system

> **Status: proposed architecture for one unvalidated MVP experiment. No app is implemented.**  
> Read [What are we building?](product/overview.md) and [the worked demo](demo-walkthrough.md) first.

## 1. The problem the architecture must solve

A SaaS developer clicks **Create Proposal**. The screen says **Created**, but the user's real goal is not to see a message: it is to have **exactly one correct proposal stored**.

When a network response disappears, the user might retry. The server could create the proposal twice. A browser-only assertion against the message can miss this.

**Our proposed solution:** automate the complete user action *and* independently inspect the actual saved result, with evidence of what happened when a controlled interruption was introduced.

## 2. What the developer gives us and what comes back

| Developer provides | Example | Why needed |
| --- | --- | --- |
| Authorized test application | `http://localhost:3000` | We do not test arbitrary live products |
| Browser steps | Fill a proposal form; click Create | Defines the user's action |
| Request matcher | `POST /api/proposals` | Targets one failure, not all network traffic |
| Application-owned recovery | Click the app's Retry button | We must test the real app, not silently repair it |
| Unique test marker | `UX-TEST-043` | Distinguishes this action from unrelated records |
| Independent result reader | Read-only test API or database query | A toast or HTTP status does not prove persistence |
| Expected outcome | One proposal, matching owner/title | The product cannot guess business correctness |

**Result:** A scoped PASS / FAIL / INCONCLUSIVE / UNTESTED, the actual observed values, and a local reproduction report.

## 3. The five components, in plain English

```mermaid
flowchart TD
  U["Developer chooses scenario"] --> C["1. UserX CLI / scenario"]
  C --> R["2. Playwright browser runner"]
  R --> A["SaaS app under test"]
  A --> D[("App's test database")]
  D --> O["3. Independent outcome reader"]
  O --> E["4. Deterministic evaluator"]
  R --> P["5. Local evidence report"]
  E --> P
  P --> U
```

**1 — CLI + Scenario:** Which user task should run? Which failure condition? What is the expected saved result?

**2 — Browser runner:** Use existing **Playwright** automation to fill and submit the form. Intercept only the selected request to emulate a blocked request or withheld response. Record whether the fault actually occurred. Do **not** write a new browser engine.

**3 — Outcome reader:** Query a *test-only* API or database after the action. The read must be independent of the browser's toast/cache and scoped to the unique marker.

**4 — Evaluator:** Compare count, required fields, tenant/owner, and observation deadline. Verdicts are rule-based, never guessed by an AI model.

**5 — Local report:** Present the user's action, actual request/fault, application recovery, observed data, and verdict. Store JSON and Playwright traces locally. A polished dashboard is later; a usable HTML report is enough initially.

**Important:** UserX runs on the developer's machine. The application and database belong to the developer. The CLI does not become a cloud backend for arbitrary customer products.

## 4. One test from start to finish

```mermaid
sequenceDiagram
  actor Dev as Developer
  participant X as UserX
  participant B as Browser
  participant App as Test application
  participant DB as Test state reader
  Dev->>X: Run create-proposal: lost-response case
  X->>DB: Check that new marker has zero records
  DB-->>X: 0 records
  X->>B: Open isolated session; fill and submit form
  B->>App: POST /api/proposals
  App-->>B: Response produced upstream
  Note over X,B: Controlled condition: browser never gets selected response
  B->>B: App shows error; uses its own Retry
  B->>App: POST /api/proposals again
  X->>DB: Read saved records by unique marker
  DB-->>X: 2 records (buggy app)
  X-->>Dev: FAIL: expected 1, observed 2 + evidence
```

This is conceptual behavior. An upstream response is **not** proof that a database transaction committed. The independent read is what checks actual state. Network interception mechanics must be experimentally verified before claiming the scenario is supported.

### Three proposed trial conditions

| Case | App action | Expected saved outcome |
| --- | --- | --- |
| **Baseline** | Normal create | Exactly 1 correct record |
| **Blocked request** | First request does not reach server; app Retry invoked | Exactly 1 correct record |
| **Lost response** | First request reaches server but browser does not receive response; app Retry invoked | Exactly 1 correct record |

Each case uses its own isolated fixture and unique marker. **Do not clear records between the original attempt and the retry** because that would conceal the very duplicate we are testing.

## 5. Proposed scenario structure (illustration, not runnable API)

```ts
// This is a concept sketch. Spec Kit will define the real interface after GO.
const proposalScenario = {
  id: "create-proposal",
  appUrl: "http://localhost:3000",
  testUser: "demo-user",
  action: "Fill proposal form and submit",
  request: { method: "POST", path: "/api/proposals" },
  recovery: "Click the app-owned Retry control",
  faultCases: ["none", "block-before-send", "withhold-response"],
  observe: "Read proposals from authorized test API by unique marker",
  expect: { count: 1, fields: ["title", "ownerId"] },
  deadlineMs: 10000
};
```

An actual scenario will use safe test fixture code, TypeScript functions for browser actions, and a defined observer interface. We must not imply arbitrary natural-language steps can be executed without a model or that setup requires no technical input.

## 6. How the result is trustworthy

Before claiming PASS/FAIL, check:

1. The app environment is authorized and isolated.
2. The marker is absent before running.
3. The baseline is valid, or baseline failure is reported separately.
4. The correct request was matched.
5. The chosen fault was truly applied.
6. The application performed the intended recovery action.
7. The independent reader returned suitable data within the defined consistency window.
8. The rule compared expected and actual record **count and content**.

| Observation | Verdict | Meaning |
| --- | --- | --- |
| Every required check occurred, one correct record exists | **PASS** | This contract passed in this run |
| Two records exist where one is required | **FAIL** | A verified mismatch to declared expectations |
| Required fault did not fire, or reader unavailable | **INCONCLUSIVE** | Cannot claim outcome |
| Trial intentionally not executed | **UNTESTED** | No evidence gathered |

Even PASS does **not** mean bug-free, secure, human-friendly, or commercially valuable.

## 7. Technology choices and why

| Technology | Used for | Why this instead of new infrastructure? |
| --- | --- | --- |
| **TypeScript / Node.js** | Contracts, CLI, evaluation, reporting | One development stack and npm distribution |
| **Playwright Test** | Browser actions, routing, screenshots and traces | Mature existing testing engine |
| **Schema validator (e.g. Zod)** | Reject bad scenario definitions | A bad test should not silently proceed |
| **Local JSON + HTML** | Human/machine-readable evidence | No cloud account, database, or server |
| **React/Vite (later, conditional)** | Rich local dashboard if users need it | Do not build dashboard before proving report usefulness |
| **Local model / BYOK (later)** | Draft scenarios or explain redacted results | Optional convenience; never judge truth |

Python Playwright is a legitimate alternative for Python-oriented teams, but introduces an extra runtime for the proposed TS-first package. Browser Use, Stagehand, and general multi-agent frameworks are unnecessary to the initial deterministic test.

**Provisional license:** Apache-2.0, subject to checking dependencies and their notices. No license is finalized yet.

## 8. Files and responsibilities after validation, not now

```text
userx/
  README.md
  AGENTS.md
  docs/                       product, architecture, evidence, workflow
  .specify/                   installed Spec Kit scripts and constitution
  specs/                      approved feature specifications / plans / tasks
  packages/
    core/                     scenario model, runner, observer, evaluation
    cli/                      user commands, help, exit codes
    report/                   local JSON and HTML reports
  examples/
    proposalpad/              intentionally broken and fixed demonstration
  tests/
    unit/                     schema and verdict logic
    integration/              request interruption + observer logic
    e2e/                      demo install, run, and evidence
```

This is a **suggested future layout**, not directories already created. Avoid splitting packages until there is real code to justify boundaries.

Proposed local run artifacts:

```text
.userx/runs/<run-id>/
  manifest.json       case info, versions, verdicts and probe status
  events.jsonl        ordered events and observations
  summary.html        readable report
  trace.zip           optional Playwright trace (may be sensitive)
```

## 9. Security model

Run against localhost by default; staging only through explicit allowlisting. Use synthetic fixtures and accounts. Avoid live payments, actual customer data, destructive actions, and production integrations. Browser routing does not isolate downstream backend side effects: the test app must use test-safe infrastructure. Keep credentials out of reports and Git. Share sanitized artifacts only after review.

## 10. What we build first and what waits

**First:** a manually authored, known-good Playwright recipe against ProposalPad demonstrating one real duplicate-record fault. It is our baseline and learning tool.

**After a positive validation decision:** a minimal CLI, scenario validation, one controlled fault, independent outcome read, rule-based verdict, and local evidence output.

**Later only if requested:** local dashboard, more adapters, model assistance, additional kinds of workflows. **Explicitly excluded:** a general agent simulator, user-behavior prediction, cloud testing farm, and new browser engine.

## 11. Architecture's unresolved questions

- Is configuring an independent observer easier with UserX than using Playwright directly?
- Can fault injection be accurate and repeatable without flakiness?
- Is retry behavior consistent enough for a reusable narrow abstraction?
- Would developers rerun this check after an ordinary code change?
- Is a standalone tool justified, or should we ship a Playwright recipe/contribution?
- Does a dashboard save diagnosis time compared with Playwright's built-in reporter?

Resolve these in the [validation plan](roadmap.md), and only then approve a Spec Kit feature spec.

## Further reading

[Start with the product story](product/overview.md) · [Walk through the demo](demo-walkthrough.md) · [Read the product decision](product/decision.md) · [Review the roadmap](roadmap.md)

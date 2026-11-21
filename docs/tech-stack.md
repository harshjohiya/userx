> **Historical document, retained in place for provenance and existing links.** Superseded for current direction by [product](product.md) and the canonical documents linked from README. Commands, architecture commitments and mandatory Spec Kit phases below are historical proposals, not current instructions.

# UserX technology stack & architecture decisions

**Status:** Proposed / ADR draft, 2026-11-14  
**Scope:** Local-first journey/outcome/evidence MVP with a CLI and a small local web dashboard.  
**Approach:** TypeScript modular monolith, one shared engine, no microservices or mandatory cloud.

> Stack selection is an engineering recommendation, **not evidence that this particular packaging is more valuable than a plain Playwright test**. Measure that before committing to a large implementation. Pin exact versions and run compatibility/security checks at implementation time.

## 1. Summary

| Concern | Recommendation | Why |
| --- | --- | --- |
| Runtime | **Node.js 26 LTS**, compatibility target Node 24 LTS | Maintained LTS release lines; use engine ranges supported by all pinned dependencies |
| Language | **TypeScript, strict mode** | Shared typed contracts from dashboard/CLI to engine |
| Package manager | **pnpm workspaces** | Single lockfile, build/test across packages |
| CLI | **Commander.js** | Simple flags, help, subcommands and error handling |
| Web interface | **React + Vite** | Lightweight local UI; no SSR, authentication platform, or deployment prerequisites |
| UI styling | **Tailwind CSS + shadcn/ui primitives** | Customizable accessible UI, but start with a minimal set of components |
| Local API | **Hono on Node.js** | Small, typed HTTP surface for dashboard-to-core communication |
| Browser engine | **Playwright Test** | Reuse browser automation, fixtures, web-first assertions, trace viewer/reporting |
| Contract validation | **Zod** | Parse and version user-supplied scenario/run JSON |
| Unit/integration tests | **Vitest + Playwright Test** | Vitest for deterministic logic, Playwright for browser/system tests |
| Artifacts | **JSON + HTML + Playwright traces on disk** | Local and auditable, no required database |
| CI | **GitHub Actions** | Lint, typecheck, unit, demo e2e and platform smoke |
| Documentation | **Markdown + GitHub Spec Kit** | Versioned specs/architecture decisions/PR reviews |
| Optional AI (later) | **Explicit adapter, BYOK/local model option** | Cannot be required for core testing; no model chooses pass/fail |

## 2. Why TypeScript end to end?

We need a CLI, browser automation, local HTTP interface, web UI and versioned run schemas. Keeping all of these in TypeScript reduces serialization friction and avoids running Python services just to execute browser tests. A small, typed core is straightforward for contributors already using Playwright.

**Trade-off:** Node and Playwright browser installation may be large. Python is an alternative if pilot developers strongly prefer it, but supporting both language SDKs in v1 would double upkeep.

**Version policy:** don't hardcode floating "latest" dependencies in reproducible CI. Pin/test the chosen Node line and dependency versions, commit pnpm-lock.yaml, and use a tested engines field. Keep a Node 24 compatibility smoke matrix if feasible.

## 3. Runtime architecture and trust boundaries

~~~mermaid
flowchart TB
  CLI["apps/cli (Commander)"] --> CORE["packages/core (TypeScript)"]
  WEB["apps/dashboard (React + Vite)"] --> API["apps/local-api (Hono: 127.0.0.1 only)"]
  API --> CORE
  CORE --> JOURNEY["Journey definition and fixture lifecycle"]
  CORE --> BROWSER["Playwright Test adapter"]
  BROWSER --> TARGET["Allowlisted local/staging SaaS"]
  CORE --> OBS["Outcome observers (UI + optional read-only API)"]
  OBS --> TARGET
  CORE --> EVAL["Deterministic evaluator"]
  CORE --> ART["Local artifact writer"]
  ART --> RUNS[("JSON + HTML + Playwright traces")]
  RUNS --> CLI
  API --> RUNS
~~~

- **Single engine:** CLI invokes core directly; local dashboard speaks to core via thin localhost API. No two independent implementations of run semantics.
- **Single-user local process:** no distributed queue, cloud control plane, server-side authentication SaaS, or remote worker fleet.
- **Browser is an adapter:** Playwright manages navigation and assertions; run/oracle rules belong to UserX's narrowly defined contract.
- **API is a sensitive control plane:** although loopback-only, enforce a locally generated capability token for mutation, Origin/Host checks, safe CORS defaults, no cross-site request execution, and no remote bind by default. Never assume "localhost" alone makes an API safe.
- **Target application is distinct:** UserX does not own or trust the target backend; read-only observer only where the developer provides authorized access.

## 4. Architecture's source of truth

- **Journey contract:** an author-written TypeScript object/function and a versioned small metadata schema; reuse ordinary Playwright test steps.
- **Lifecycle:** validate authorized environment and fixture → prepare isolated account/data → execute steps → gather UI/API observations → evaluate explicit expectations → produce evidence → scoped cleanup.
- **Evaluator:** PASS, FAIL, INCONCLUSIVE or UNTESTED. Differentiate verified assertion failures from runner errors, invalid fixtures and missing required observers.
- **Evidence:** never claim API/DB persistence from a UI toast, only document the observation available.
- **Reuse:** a test that fails can be re-run with new fixtures after code changes and in CI without a dashboard.

## 5. Developer experience and distribution

**Proposed commands (not implemented):**

~~~text
userx doctor
userx demo
userx init
userx run first-project
userx report <run-id>
userx ui
~~~

**Distribution plan:** npm package with a \`userx\` bin for the CLI; web assets bundled or served locally from the CLI with a lightweight Hono loopback endpoint. Avoid requiring a globally installed server, local PostgreSQL, Docker, or paid API.

**First-run deliverable:** run a known-good and deliberately broken sample project journey against a bundled local demo app; inspect expected versus observed and screenshot/trace evidence. A 5-minute demo is an unverified target, not a promise about setup on arbitrary user apps.

**No proprietary scenario DSL in v1:** prefer ordinary Playwright and a small wrapper with explicit outcome assertions, to preserve familiarity. Importing existing Playwright specs can follow after proof.

## 6. Monorepo layout — logical boundaries, not microservices

~~~text
userx/
  apps/
    cli/                  # command parsing and terminal UX
    dashboard/            # React/Vite local UI
    local-api/            # Hono loopback-only API for dashboard
  packages/
    core/
      journeys/           # scenario metadata and fixture lifecycle
      orchestration/      # run lifecycle, cancellation, retries only if specified
      runner/             # Playwright adapter
      observers/          # browser + optional test-only API read
      evaluation/         # deterministic result logic
      evidence/           # JSON/HTML manifest, screenshot/trace refs
    schema/               # shared versioned wire formats (split only if necessary)
  examples/
    sample-saas/          # deliberately broken and correct demo
  tests/
    unit/
    integration/
    e2e/
  docs/
    product/
    decisions/
  specs/                  # Spec Kit feature scope, plans, tasks
  .specify/               # official generated Specify project files
~~~

**Simplify further if the team is small:** keep everything in \`packages/core\`, and don't split \`schema\` into its own published package until CLI and dashboard really require versioned wire-contract deployment. Folder boundaries are for clarity, not a requirement for independent build/deploy.

## 7. Storage: JSON first; when to use SQLite

For early runs, local \`.userx/runs/<run-id>/manifest.json\` plus screenshot/trace references is adequate and makes debugging simple.

If pilots demonstrate frequent run-history filtering/comparison, introduce **SQLite via a maintained driver**, with a single schema/migration path. Keep binary traces as files, not BLOBs. Do not add a database merely to display a handful of local reports.

**Data retention:** locally configurable artifact cleanup, clear capture notices, never automatically upload. Browser traces and screenshots often contain credentials/session information.

## 8. Dashboard specifics

- **React + Vite** for project list, journeys, run history and a run-detail screen.
- **Tailwind + shadcn/ui** selectively; avoid a broad design-system rewrite before usability evidence.
- A **thin local API** starts/cancels runs, lists manifests and loads sanitized report metadata.
- **Run streaming:** start with polling and clear run status; add server-sent events only when necessary. WebSocket infrastructure is not necessary in v1.
- **Security:** bind to loopback, generate a per-session capability token and validate unsafe/mutating requests; avoid permissive CORS, file path traversal, and arbitrary shell execution.
- **Accessibility:** keyboard navigation, semantic components and statuses represented using text/icons, not color only.

## 9. Testing and reliability strategy

- **Vitest:** contract parser, evaluator, status transitions, timeouts, configuration and redaction.
- **Playwright Test:** browser steps, real demo app with known-good and seeded-bad behavior, artifact capture and rerun.
- **End-to-end smoke:** packaged CLI can launch the demo and produces a verifiable JSON status and report.
- **Security checks:** disallow unexpected outbound targets, untrusted observer addresses, unsafe local paths and leaked tokens. Local API tests check origin/token/Host logic.
- **CI:** Windows, Ubuntu and macOS for install/smoke where possible. Start with Chromium. Expand browser matrix only after pilot demand.
- **Deterministic correctness:** if required observation doesn't occur, status cannot be PASS. Every "FAIL" needs a real violated expectation; runtime/infrastructure failures are separate and actionable.

## 10. Explicitly rejected early infrastructure

| Technology | Why defer |
| --- | --- |
| Next.js | SSR, app router and deployment concerns are unnecessary for localhost report UI |
| NestJS | More server architecture than a small loopback controller needs |
| PostgreSQL | No shared distributed persistence or multi-user service to justify it |
| Redis / message queue | No distributed execution workers planned |
| Docker requirement | Increases contributor setup; use optional containers only for demo infrastructure if needed |
| Kubernetes / microservices | Operational overhead without scale requirements |
| Electron / Tauri | Desktop packaging adds native build/security complexity before CLI+browser demand is proved |
| General-purpose agent orchestrator | Non-deterministic and unnecessary for the P0 contract |
| Mandatory LLM | Prevents free offline operation and cannot serve as a reliable technical verdict |

## 11. Alternatives and change triggers

1. **Playwright-only fixture/reporter:** if pilot developers find a plain recipe as easy to use, reconsider whether UserX should be an extension rather than a standalone CLI.
2. **SQLite:** after real demand for complex run-history queries and comparisons.
3. **Full dashboard scenario editor:** only after most pilot users want UI authoring instead of TypeScript templates.
4. **AI exploration:** after core repeatability and report value are demonstrated.
5. **Cloud execution:** only after confirmed remote collaboration and infrastructure demand; preserve local mode.

## 12. Adoption sequence and ADRs

- **ADR-001 (proposed):** TypeScript + Node LTS and one modular monolith.
- **ADR-002 (proposed):** Playwright as browser execution engine; no own browser runtime.
- **ADR-003 (proposed):** CLI direct core; dashboard to core through localhost-only Hono.
- **ADR-004 (proposed):** versioned JSON artifacts; optional SQLite only after usage evidence.
- **ADR-005 (proposed):** deterministic outcome evaluation; AI suggestions separate.
- **ADR-006 (proposed):** non-cloud, no-account P0 with authorized test targets.

All ADRs remain provisional until the PRD and formal discovery/benchmark decision are accepted.

## 13. Official documentation

- Node.js releases: https://nodejs.org/en/about/previous-releases
- Playwright: https://playwright.dev/docs/intro
- Playwright Test reporters: https://playwright.dev/docs/test-reporters
- pnpm: https://pnpm.io/workspaces/
- Vite: https://vite.dev/guide/
- Hono: https://hono.dev/docs/getting-started/nodejs
- Zod: https://zod.dev/
- Vitest: https://vitest.dev/guide/
- shadcn/ui: https://ui.shadcn.com/

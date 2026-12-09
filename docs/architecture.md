# Architecture

## Current system

Main is a research harness using Node >=24, npm, TypeScript 5.9.3 and Playwright 1.65.1 (versions pinned in package.json/lockfile). Playwright runs application-specific journeys and collects UI and authorized read evidence. A pure task-specific function classifies that supplied evidence. Research scripts independently check the expected scenario matrix. There is no UserX server, database, CLI or dashboard.

```mermaid
flowchart LR
  D[Developer] --> P[Playwright tests and fixtures]
  P --> A[Authorized local or staging application]
  P --> O[Separately authenticated observer]
  O --> A
  P --> U[UserX research classifier]
  O --> U
  U --> R[Decision and evidence attachment]
  R --> D
```

## Implemented components and dependencies

```mermaid
flowchart TD
  S[Comparison and validation scripts] --> C[Native baseline tests]
  S --> B[Helper experiment tests]
  C --> F[Baseline SaaS fixture server]
  B --> F
  B --> H[experiments/outcome-helper/classify-outcome.ts]
  V[Real-app native and helper tests] --> W[experiments/real-app-vikunja/vikunja.ts]
  V --> X[experiments/real-app-vikunja/fault-fixtures.ts]
  V --> H
  W --> A[Local Vikunja]
  X --> A
```

`examples/baseline-saas/` is the controlled in-memory application, not UserX product code. `tests/baseline/` holds native assertions; `tests/helper-experiment/` compares classifier decisions. `experiments/real-app-vikunja/` owns app-specific setup, reads and controlled mutations. `scripts/` checks fresh reports, expected defects and parity; `playwright*.config.ts` configures execution. `studies/vikunja-cb/` contains deliberately unfinished participant tests, not a finished integration SDK.

### Multi-source experiment

The package entry re-exports the frozen `classifyOutcome` and the additive `classifyEvidence`. The latter joins independent declarations and observations by exact caller IDs, validates envelopes and trust flags, and delegates scalar and row validation to the existing classifier. The frozen study source stays at its original path and bytes. The new result retains all required assessments using declaration positions such as `source-7`. Tests own the local label mapping and collection of evidence. See the [package contract and precedence](../packages/outcome-core/README.package.md#multiple-required-sources).

`runWorkflow` is an additive async layer over `classifyEvidence`. It accepts caller-owned browser and observer callbacks, starts read deadlines after the journey completes, and preserves successful reads alongside failed ones. It keeps execution and collection statuses separate from the classifier verdict. Network requests, authorization and application-specific polling remain in the callbacks. [Workflow API](../packages/outcome-core/README.package.md#run-a-workflow-with-required-observers)

## Execution and rerun

```mermaid
sequenceDiagram
  participant D as Developer
  participant P as Playwright test
  participant A as Application
  participant O as Authorized observer
  participant U as Classifier
  D->>P: Declare expectation and fresh synthetic fixture
  P->>A: Sign in, create project, create task
  P->>A: Refresh and collect UI
  P->>O: Read scoped saved state with separate authentication
  O->>A: Authorized read
  O-->>P: Records or explicit unavailable result
  P->>U: Expected fields, UI and read evidence
  U-->>P: Verdict, reason, journey state
  P-->>D: Evidence attachment and runner result
  D->>D: Diagnose and fix app or test setup
  D->>P: Rerun same expectation with fresh fixture
```

## Current data contract and semantics

The task-specific `Evidence` contains `expected` strings (`marker`, `title`, `ownerId`, `projectId`), nullable UI (`count`, `matchingTitleCount`, `markers`), and `read` (`status`, nullable `tasks`, optional `error`). Each stored task has `id` plus the expected fields. `Decision` contains `verdict`, machine-readable `reason` and `journey`.

PASS requires valid UI/read shapes, HTTP 200, exactly one task, matching UI counts/marker and matching stored fields. Valid count/field mismatches yield FAIL. Invalid contract, missing/malformed UI or unavailable read yield INCONCLUSIVE. Current validation checks UI before read; missing UI can mask a saved mismatch as INCONCLUSIVE. `classifyRejectedFixture` returns INCONCLUSIVE with separate UNTESTED journey state. These are not four interchangeable verdicts.

Playwright owns browser execution, fixtures, assertions and reports. App-specific tests own expectations, authorization, scoped reads, freshness and cleanup. The classifier neither performs network calls nor proves the caller's evidence authentic. Execution exceptions remain runner errors; report gates reject them as substitutes for expected business failures.

## Failure and trust boundaries

Missing/duplicate saved tasks and wrong ownership/project fail when required evidence is valid. Unavailable observers and invalid fixtures must never pass. Fresh UUIDs and new fixtures reduce cross-run contamination; the classifier has no timestamp or freshness verification. Stale data requires caller detection and an inconclusive result, not blind classification. An unfired fault cannot establish the fault case passed.

Use only authorized local/staging environments. Restrict reads by synthetic account, tenant/project and marker, with separate authenticated request contexts. Validate the observer's actual access and completeness; caller trust flags do not establish authorization, independence or database durability. The toy server uses memory; Vikunja reads establish bounded API-visible state, not all future durability properties. The illustrative proposal retry case would need evidence of both the fault firing and app-owned retry, followed by an independent read; HTTP success alone is insufficient.

Never commit credentials, customer data or raw traces. Baseline traces can include synthetic cookies and observer headers; inspect/redact before sharing. Vikunja capture is disabled in its config. Keep fixture cleanup scoped to the run and containers local; never mutate production to reproduce defects.

## Experimental generic core

The private alpha merged in [PR #20](https://github.com/harshjohiya/userx/pull/20). Callers supply expected counts and scalar fields, actual refreshed UI records, and scoped saved records from a separate authorized read. A valid saved contradiction yields FAIL even with missing UI, and unknown saved evidence yields INCONCLUSIVE. Decisions expose predefined reasons and check statuses. The [core README](../packages/outcome-core/README.md) shows the source import and reproduction commands.

## Classifier boundaries

| Implementation | Consumers | Evidence scope |
| --- | --- | --- |
| [Task-specific research classifier](../experiments/outcome-helper/classify-outcome.ts) | Synthetic helper [journey](../tests/helper-experiment/journey.spec.ts) and [classifier unit tests](../experiments/outcome-helper/classify-outcome.test.mjs), plus the Vikunja [helper](../tests/real-app-vikunja/helper.spec.ts) and [controlled-fault helper](../tests/real-app-vikunja/fault-helper.spec.ts) specs. The shared [Vikunja adapter](../experiments/real-app-vikunja/vikunja.ts) imports its evidence types. | Historical researcher-run B arm. The [integration audit](../scripts/audit-vikunja-integration.mjs) inventories this source and its consumers. |
| [Selected generic-core study arm](validation/vikunja-asynchronous-study-kit.md) | The [exporter](../scripts/export-vikunja-study-kit.mjs) verifies and copies the exact M1 core revision into the participant kit. Both starters are unfinished. | Distribution approval is pending. The protocol records how to reproduce the historical task-shaped kit. |
| [Generic outcome core](../packages/outcome-core/src/index.ts) | The [core unit tests](../packages/outcome-core/src/index.test.mjs), the helper arm of the separate [browser comparison](../tests/outcome-core/compare.spec.ts), its [observer failure tests](../tests/outcome-core/observer.spec.ts), and the [independent Playwright preview](../examples/developer-preview/README.md). | Experimental count and scalar-field API. The preview imports the pinned source and keeps observer logic in the consumer. |

Native baseline, Vikunja native controls and the participant C starter use Playwright assertions independently of the classifiers. Keep the historical classifier, controls and study copy tied to their recorded results. Any migration to the generic core needs separate parity evidence. A study-arm change also requires an explicit protocol revision and a recorded implementation version.

## Tests and evolution

Use classifier unit tests, baseline checker tests, synthetic C/B parity, real Vikunja positive/unavailable controls and controlled missing/duplicate state tests. Preserve strong native assertions and count all fixture/observer work in the human study. See [development](development.md) for commands and [validation results](validation/outcome-helper-vs-native-results.md) for runner-versus-verdict interpretation.

A helper remains the smallest candidate. A CLI requires observed repetitive invocation/setup pain; a local viewer requires evidence that Playwright reports impede diagnosis; a dashboard requires recurring reviewer/authoring needs; hosting requires validated collaboration demand and a separate security design. No React, Hono, queues, database, agents or AI API is needed now. Controlled parity cannot prove demand, arbitrary-app correctness, user usability or total integration savings.

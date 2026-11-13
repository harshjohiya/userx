# UserX proposed architecture

**Status:** Proposed, not implemented. Architecture must be revisited after discovery, Spec Kit clarification, and a prototype benchmark.

## Architecture decisions
- **Primary language:** TypeScript on maintained Node.js LTS.
- **Browser/test runner:** Microsoft Playwright Test; reuse contexts, fixtures, routing, traces, assertions, reporting.
- **CLI:** Node package, no required account or API keys; human-readable and machine-readable results.
- **Local viewer:** minimal React/Vite static report reader; no separate always-on backend for MVP.
- **Persistence:** versioned JSON manifests and event traces stored locally; defer SQLite until query requirements justify it.
- **Optional AI:** a separate adapter layer for BYOK/local model prompting, never involved in deterministic test verdicts.
- **License:** propose Apache-2.0; review exact pinned dependencies before publishing.

## Execution path
1. CLI validates a versioned outcome contract.
2. Harness provisions fresh test fixtures, unique run marker, and authorization-approved browser context.
3. Execute baseline or a specific interruption, recording whether the intended request and fault really occurred.
4. Application executes its own recovery behavior; harness must not silently add retries/idempotency.
5. Observer independently queries a declared authoritative test state (API or DB adapter), preserving source, consistency assumptions, timestamps and actual observed values.
6. Deterministic evaluator checks count, owner/tenant, content, and declared deadline.
7. Recorder creates a local manifest and trace references; viewer displays conditions, observations, limits and reproduction command.
8. Cleanup is scoped to the run fixtures; do not erase state between an interrupted submit and recovery.

## Suggested future monorepo layout (DO NOT CREATE CODE DIRECTORIES UNTIL SPEC APPROVAL)
```text
packages/
  contracts/       # versioned types and validation
  cli/             # commands and exit codes
  playwright/      # harness, routing, fixtures, observer interface
  report/          # local evidence renderer + viewer
  ai/              # optional BYOK/local-model adapters
examples/
  proposalpad/     # broken and fixed test application
  integrations/
tests/
  contract/
  integration/
  e2e/
```

## Interfaces
- Contract: ID, fixture setup, authorized origin, submit action, request matcher, fault kind, app-owned recovery, observation adapter, expected cardinality/content, deadline, cleanup.
- Execution event: monotonically ordered record with condition, request identification, fault-hit evidence, timestamps and relevant local artifact references.
- Observation: source, consistency model, collected-at, correlation marker, projected fields, errors.
- Verdict: PASS | FAIL | INCONCLUSIVE | UNTESTED, with separate reproducibility/coverage status and reasons.

## Critical correctness rules
- A network request being sent is not proof of data persisted.
- A success toast/browser cache cannot be the sole observer.
- A 2xx response is not proof of durable commit; read a suitable independent source.
- For response-withheld tests, verify the intended upstream step occurred; report inconclusive if unknown.
- Missing predicate calibration or unreliable observation must not be interpreted as passing.
- Use unique test markers and isolate users, tenant and run environment.
- Count and content assertions must explicitly permit legitimate eventual-consistency windows.
- Treat trace/cookies/request bodies as private by default.
- Run only local or explicitly allowlisted environments with synthetic data. No production mutations.

## Key risk and unresolved questions
- Is the observer configuration easier than writing plain Playwright?
- Can a single JSON POST contract cover enough useful real workflows?
- Can we guarantee independent and well-scoped observation across target stacks?
- Does setup remain simple across Windows/macOS/Linux?
- Will a local viewer add repeated value over Playwright's current reports?
- Is the project better as a Playwright extension, standalone CLI, or upstream recipe?

## Source-of-truth hierarchy
Product intent: docs/product/decision.md; project guardrails: .specify/memory/constitution.md; canonical feature scope/acceptance: Spec Kit generated specs after approval; implementation: tested source. Resolve conflicting changes via PR rather than silently replacing previous rationale.

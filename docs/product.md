# Product direction

Help developers verify that important application journeys produce their declared business outcomes. The provisional audience is solo SaaS developers and small teams already using Playwright, with authorized local/staging access and synthetic fixtures.

A successful click or toast need not mean exactly one correctly owned record exists. Native Playwright can already check both UI and backend state. The hypothesis is that reusable evidence classification reduces total setup, authoring, observation, diagnosis and rerun effort without weakening correctness. This has not been demonstrated with independent developers.

## Initial investigation

Sign in -> create project -> create uniquely marked task -> refresh -> observe UI -> perform a separate authorized state read -> compare -> explain -> fix and rerun. The [scope decision](product/first-use-case-scope.md) preserves why this became the first benchmark. Proposal creation duplicated after response loss and app-owned retry remains an illustrative, separately scoped future control.

| Alternative | Decision condition |
| --- | --- |
| A: standalone UserX | Only if repeated independent orchestration/reviewer needs justify it |
| B: Playwright-integrated helper | Investigate against C; require measurable benefit including adapter costs |
| C: native Playwright | Strong baseline and preferred outcome if B ties or adds burden |

## Evidence and unknowns

The [synthetic comparison](validation/outcome-helper-vs-native-results.md) and [Vikunja controls](validation/vikunja-controlled-faults-results.md) demonstrate bounded technical parity. The [source audit](validation/vikunja-integration-burden-audit.md) measures code, not human time. The [public evidence ledger](validation/userx-public-research-brief.md) is secondary research, not interviews or demand validation. The participant kit is preparation; the measurement CSV remains an empty session ledger.

Unknown: recurring demand, independent integration success, trustworthy observer availability, diagnostic comprehension, total developer effort and repeat use. No MVP GO.

## Boundaries and gates

No generic synthetic-user simulation, mandatory AI, new browser engine, dashboard, hosted infrastructure or production testing. Preserve a local, deterministic path using mature Playwright facilities.

[Issue #12](https://github.com/harshjohiya/userx/issues/12) owns the product gate: review real participant evidence, compare all costs and correctness, then explicitly choose GO, further clarification, or pivot/stop. A human-approved bounded scope precedes product implementation. [Issue #19](https://github.com/harshjohiya/userx/issues/19) permits a limited private core experiment, not a launch. Publication requires separate license, security and visibility decisions. CLI, reporting, optional AI and hosting remain conditional on observed needs.

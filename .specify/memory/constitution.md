# UserX Constitution

**Status:** Proposed founding constitution; requires maintainer ratification through PR.  
**Version:** 0.1.1 (proposed draft amendment; not ratified)  
**Proposed:** 2026-11-13

## Core principles

### I. Evidence over spectacle
Every user-facing claim must be linked to verifiable observations. Distinguish confirmed technical failures, contract violations, real human observations, AI hypotheses, and inconclusive runs. Synthetic agents must not be presented as evidence of conversion, willingness to pay, or actual human behavior.

### II. Local-first, open-source, and useful without AI
The core must be usable without a hosted account, subscription, or paid API. Deterministic testing is first-class. Optional models may assist with drafts or explanations but must not decide the final test verdict. Default to local execution and local evidence.

### III. Narrow vertical slices
Begin with one meaningful application workflow and its observable outcome. Favor existing mature libraries over parallel browser engines, frameworks, recorders, or hosted infrastructure. New abstractions need measured user value.

### IV. Testability and honesty
Each approved feature has independently testable acceptance scenarios and explicit expected outcomes. Known-bad and known-good examples must be exercised. Missing observations, unfired faults, untrusted probes, or unsupported cases cannot be reported as pass. Record limits, environment and versions.

### V. Security and privacy by default
Run only authorized testing on local/staging/sandbox targets. Isolate fixture accounts and browser sessions. Avoid live payments or destructive external side effects. Treat screenshots, traces, tokens and real user data as sensitive; opt in to export or model processing.

### VI. Stable public contracts and cross-platform practicality
CLI commands, JSON schemas, and exit codes should be versioned and tested. Maintain Windows/macOS/Linux compatibility where practical and document prerequisites. Do not promise all platforms are validated until CI actually proves it.

### VII. Open contribution, disciplined changes
Main is the protected integration target. New work uses branches and PRs, with reviewed specs, tests, security notes and relevant docs. Do not merge automatically. Use a permissive license after dependency due diligence, provisionally Apache-2.0.

## Development gates
1. **Discovery gate:** Record competitor alternatives and real user evidence. The historical AfterSave candidate remains unapproved; the [current first-project/task research benchmark](../../docs/product/first-use-case-scope.md) is also **not** an approved MVP. The selected research benchmark is distinct from the human GO decision.
2. **Specification gate:** Feature spec captures stories, measurable acceptance criteria, failure states, and non-goals before implementation.
3. **Architecture gate:** Plan explains interfaces, trust boundaries, dependency and license choices, local mode, and test strategy.
4. **Implementation gate:** Tasks reference stories and evidence; changes include reproducible tests.
5. **Review gate:** CI checks, diff review, docs, and safe data practices precede merge to main.

## Governance
This constitution governs project documents and future changes. Any amendment must be reviewed via a PR with rationale, impact, and version change. A project maintainer ratifies it by approving the relevant PR; this draft is not yet ratified. Do not use a Spec Kit command to silently override its substance.

## Draft amendment note — 2026-11-16 (proposed, not ratified)

**Rationale:** the 2026-11-13 AfterSave-first draft and the newer first-project/task PRD could be misread as competing implementation mandates. This amendment **only clarifies the discovery-gate scope**: the first-project/task scenario is the initial research benchmark, AfterSave is a separate optional fault/retry study, and neither has a product GO. The seven core principles and remaining development gates are unchanged. **Impact:** no code/API/security policy is changed. **Governance:** version 0.1.1 is a *proposal*, not effective ratification; maintainer review and explicit approval are still required through this PR. See [scope proposal](../../docs/product/first-use-case-scope.md) and [Issue #12](https://github.com/harshjohiya/userx/issues/12).

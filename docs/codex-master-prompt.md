> **Historical document, retained in place for provenance and existing links.** Superseded for current direction by [product](product.md) and the canonical documents linked from README. Commands, architecture commitments and mandatory Spec Kit phases below are historical proposals, not current instructions.

# Codex handoff — understand UserX before writing code

**Important:** The user already initialized Spec Kit v1.4.0 locally, but the original folder was not a Git repository. Read docs/development-workflow.md and repair/preserve Git and generated skill files before running this prompt. Do not overwrite local files or reinitialize blindly.

## Read these files in order

1. README.md — project purpose.
2. docs/product/overview.md — what the proposed product does for the developer.
3. docs/demo-walkthrough.md — step-by-step example with a hidden duplicate-save bug.
4. docs/architecture.md — components, information flow, boundaries and failure semantics.
5. docs/product/decision.md — candidate rationale, alternatives and GO gate.
6. docs/roadmap.md — 14-day research and conditional six-week development.
7. docs/development-workflow.md, AGENTS.md, .specify/memory/constitution.md — team rules.

## Master prompt — paste into Codex

> Act as principal product engineer and skeptical cofounder for UserX. The repository is https://github.com/harshjohiya/userx and the intended local folder is H:\my_project\userx.
>
> **Before any implementation, explain in simple English what we are proposing to build.** Use this concrete example: a founder clicks 'Create Proposal'; the app says it worked; the network response disappears; the user retries; two proposals are saved when only one should exist. Describe the developer's inputs, what Playwright would execute, how a separate test read verifies the saved state, and what the report says. Explain why a UI success message alone is not enough.
>
> UserX's broader vision is a free, open-source, local-first tool for evidence-based testing of important user workflows. **AfterSave is only an unvalidated first candidate**, not an approved final architecture. Do not turn UserX into a generic AI browser agent, synthetic persona generator, cloud-only test service, or subscription product.
>
> 1. Inspect git status/branch/remotes, then confirm whether official Spec Kit Codex skills are installed and tracked. Existing local files must be preserved. If Git is not initialized, report safe corrective actions instead of making unrelated changes.
> 2. Read the repository documents in the order above. Mark every description as implemented, proposed, or unvalidated; never claim completed work not present in source.
> 3. Evaluate AfterSave against excellent ordinary Playwright and existing fault-injection solutions, including setup time, test-only observers, known-bad cases, and debugging evidence. Do not invent customer demand, test results, or time savings.
> 4. Use Spec Kit's assessment extension for slug outcome-retry-contract. Run intake, research, define, shape and decide as **separate installed skills**, with a human review between them. Preserve conflicting evidence and uncertainties.
> 5. Propose a 14-day comparison with real small SaaS developers, and decide GO, NEEDS CLARIFICATION or KILL. The maintainer has final approval.
> 6. Only after a documented, human-approved GO: use installed Spec Kit skills to define one vertical create-record outcome contract, architecture plan, testable tasks, implementation and convergence. Never run all stages as one opaque command.
> 7. The future tool must work without a paid account or model. An optional AI model may draft explanations but must never determine PASS/FAIL. A missing fault/observer must not be PASS. Use authorized local/staging fixtures and prevent leaking secrets/traces.
> 8. Work in a scoped Git branch, open a PR against main, record actual tests performed, and do not merge without review.
>
> **Immediate response only:** explain the product back to me and show current Git/Spec Kit status, the highest-risk assumptions, and the next single assessment step. Do not write the full application.

## Spec Kit assessment skill sequence (one invocation per Codex chat turn)

~~~text
$speckit-assess-intake Capture the AfterSave create-record/retry outcome-check hypothesis from docs/product/overview.md and docs/product/decision.md. slug=outcome-retry-contract
$speckit-assess-research slug=outcome-retry-contract
$speckit-assess-define slug=outcome-retry-contract
$speckit-assess-shape slug=outcome-retry-contract
$speckit-assess-decide slug=outcome-retry-contract
~~~

Once the maintainer approves GO, hand off decision.md to $speckit-specify and review each subsequent plan/task stage separately. These are **Codex chat skills** using the dollar sign, not PowerShell commands.
## Updated first-slice direction (2026-11-14)

Before planning implementation, read [PRD](product/prd.md), [updated architecture](architecture.md), and [technology decisions](tech-stack.md). These supersede the earlier assumption that AfterSave is the mandatory first MVP. The proposed initial journey is **sign in → create project → add task → refresh → verify outcome → report**. The longer-term core is reusable journey/outcome/evidence tooling. AfterSave can be assessed later as a specialized fault/retry scenario pack. Do not invent a validated product GO from this architecture selection.

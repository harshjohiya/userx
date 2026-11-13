# UserX agent instructions

Read README.md, .specify/memory/constitution.md, docs/product/decision.md, docs/architecture.md, docs/development-workflow.md before changing anything.

## Workflow
- Work on a scoped branch based on main; never push implementation directly to main.
- Use GitHub Spec Kit as the workflow engine. Initialize its generated skills with `specify init --here --force --integration codex --script ps` on Windows PowerShell, after reviewing the working tree and preserving authored documents. Do not claim this repo is initialized until the CLI has actually run.
- Invoke Codex skills using `$speckit-constitution`, `$speckit-specify`, `$speckit-clarify`, `$speckit-plan`, `$speckit-checklist`, `$speckit-tasks`, `$speckit-analyze`, `$speckit-implement`, `$speckit-converge`. Check locally installed names via `specify integration status`.
- Install the optional `assess` extension to evaluate the product hypothesis before implementation. Assessment is not a prerequisite to engineering automation but is a project gate.
- Do not automatically move from research to code. Treat AfterSave / outcome-and-retry testing as a PROPOSED hypothesis until a documented go decision.
- Keep implementation simple and deterministic; do not build an autonomous agent system without evidence.
- Unit/contract/integration tests must establish behavior before accepting a feature. Never present inconclusive fault injection as passing.
- Do not put secrets, real customer data, private traces, or auth state into git.
- Preserve developer documentation, source attribution, license checks, and realistic statements about product capabilities.
- Update relevant specs, architecture decisions, and changelog within the same PR. Open PRs into main; require human approval before merging.
- Notion documentation is scoped exclusively to the explicitly linked UserX Wiki if and when access is available; never write to another Notion workspace.

# Development workflow — GitHub + Spec Kit + Codex

## Repository policy
- **Repository:** https://github.com/harshjohiya/userx
- **Default branch:** main; all changes into main through pull requests.
- **Branches:** docs/<topic>, research/<topic>, feat/<feature>, fix/<issue>, test/<topic>, chore/<topic>.
- Avoid direct pushes to main after the one-time bootstrap; request reviews and pass checks.
- Suggested PR gates: formatting, typecheck, unit/contract tests, integration/e2e tests where applicable, secret scanning, license audit, docs/spec consistency, and at least one reviewed approval. Configure branch protection/ruleset in GitHub settings when code/CI exists.
- Commit one cohesive concern at a time; never merge a proposed research decision as established fact.

## Spec Kit initialization (LOCAL — REQUIRED)
This repository contains authored planning documents but **is not yet initialized by the Specify CLI**. Run the official Specify CLI locally on a scoped branch so its generated .specify scripts, agent skills and config are real, not hand-copied placeholders.

Windows PowerShell:
```powershell
git clone https://github.com/harshjohiya/userx.git
cd userx
git switch main
git pull
git switch -c chore/install-spec-kit-codex
uv tool install specify-cli
specify version
specify init --here --force --integration codex --script ps
git status
```
Review the diff before committing. The `--force` option can replace conflicting managed files, so inspect .specify/memory/constitution.md and restore intended project guardrails if needed. The current Spec Kit Codex integration installs skills under .agents/skills/speckit-*/SKILL.md. Invoke in Codex as `$speckit-constitution`, not as a shell command.

Optional idea assessment in terminal:
```powershell
specify extension add assess
```
Then in Codex (one skill per turn):
```text
$speckit-assess-intake
$speckit-assess-research
$speckit-assess-define
$speckit-assess-shape
$speckit-assess-decide
```
Use slug `outcome-retry-contract` throughout. If decision is needs-clarification, update research and plan instead of pretending it is GO.

## After explicit GO: one feature at a time
In Codex chat:
```text
$speckit-constitution
$speckit-specify
$speckit-clarify
$speckit-plan
$speckit-checklist
$speckit-tasks
$speckit-analyze
$speckit-implement
$speckit-converge
```
Review each output before proceeding. Generated specs/plan/tasks live under `specs/<feature>/`. Spec Kit's active feature is tracked in `.specify/feature.json`, not inferred from the git branch. Make sure it points to the intended feature before running commands.

## PR conventions
PR title: `docs:`, `research:`, `feat:`, `fix:` or `chore:` followed by scope.
PR description records hypothesis/requirement, files, tests, risks, evidence, screenshots when useful, and explicit remaining uncertainties.
Start with draft PR for exploration, mark ready when reviewed internally, merge only after checks and maintainer review. Prefer squash merges.
Use a new branch for each approved feature; never reuse an old feature branch for unrelated work.

## Notion
Only write within the specific UserX Wiki page subtree previously supplied by the user, after access is confirmed. Do not search other Notion destinations to choose a substitute. Git is the canonical source for versioned engineering specs; link them into that wiki once access is available.

## References
- https://github.github.io/spec-kit/quickstart.html
- https://github.github.io/spec-kit/how-to/existing-projects.html
- https://github.github.io/spec-kit/guides/assessment.html
- https://github.github.io/spec-kit/integrations/codex.html

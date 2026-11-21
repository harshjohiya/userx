> **Historical document, retained in place for provenance and existing links.** Superseded for current direction by [product](product.md) and the canonical documents linked from README. Commands, architecture commitments and mandatory Spec Kit phases below are historical proposals, not current instructions.

# UserX development workflow: Git + Spec Kit + Codex

**Read first:** [Product overview](product/overview.md), [demo](demo-walkthrough.md), [architecture](architecture.md).

## The simple workflow

Research a real user problem → Spec Kit assessment → maintainer decision (GO / NEEDS CLARIFICATION / KILL) → feature specification → architecture plan → small engineering tasks → code and tests on a separate branch → PR targeting main → review and merge.

**GitHub** controls changes and reviews. **Spec Kit** keeps decisions, specifications, plans, and tasks structured. **Codex** assists with each individual stage. Neither tool decides which product to build.

## Branches

- Repository: https://github.com/harshjohiya/userx. Default integration target: main.
- Use research/*, docs/*, chore/*, feat/* and fix/* branches for independent scopes.
- Do not directly push implementation to main. Each PR identifies the approved requirement, actual tests run, documentation changes, and limitations.
- Human review before merge; branch protection and required CI are intended future controls, not currently verified settings.

## Current local installation: preserve it

The owner already ran Spec Kit 1.4.0 successfully at H:\my_project\userx on Windows, installing Codex skills and PowerShell scripts. Git then returned 'not a git repository'. The generated Spec Kit files exist locally but are **not tracked in this GitHub repository**.

**Do not rerun the initializer on top of those files or delete the directory without a backup.** After this planning PR is reviewed and merged, preserve the existing directory and create a clean Git checkout:

~~~powershell
cd 'H:\my_project'
Get-ChildItem -Force '.\userx' | Select-Object Name
Test-Path '.\userx\.git'
# Only if .git is absent and the current folder is the existing Spec Kit installation:
Rename-Item 'userx' 'userx-speckit-backup'
git clone https://github.com/harshjohiya/userx.git
cd 'H:\my_project\userx'
git switch -c chore/install-spec-kit-codex
git status
~~~

On the new branch either (A) transfer only reviewed generated scaffold from the preserved backup, or (B) after backup run the official installer in the fresh Git checkout:

~~~powershell
specify version
specify init --here --force --integration codex --script ps
git status
~~~

The --force option may overwrite managed files, especially the custom constitution. Compare and restore the project-specific principles before staging. Never copy credentials, local sessions, tokens, traces or other agent-private data. Review the contents of .agents before committing selected installed skill files. The first installation PR should add **official generated files**, not fabricated substitutes.

## First task: product assessment (not application coding)

Once Git and Spec Kit are connected, install the optional extension in the terminal:

~~~powershell
specify extension add assess
codex
~~~

In Codex chat, invoke one installed skill per turn using the consistent slug outcome-retry-contract:

1. $speckit-assess-intake — capture the AfterSave hypothesis.
2. $speckit-assess-research — evidence for and against it, competitors and actual tests.
3. $speckit-assess-define — exact pain, target developer, success measures and boundaries.
4. $speckit-assess-shape — compare a plain Playwright recipe, existing fault tools, and the candidate.
5. $speckit-assess-decide — documented GO / NEEDS CLARIFICATION / KILL.

Review each generated artifact before proceeding. Do not treat an agent-generated GO as maintainer approval.

## After a human-approved GO

In Codex: $speckit-constitution (confirm principles), $speckit-specify, $speckit-clarify, $speckit-plan, $speckit-checklist, $speckit-tasks, $speckit-analyze, $speckit-implement, $speckit-converge. Use each step separately, reviewing its artifacts; clarify/checklist/analyze are optional quality gates.

Spec Kit tracks the selected feature in .specify/feature.json, **not merely the current Git branch**. Confirm both align before running a feature skill.

## Definition of done

A reviewed feature PR: addresses a bounded approved specification; exercises known-correct and known-bad behaviors; states what tests were actually run; handles inconclusive cases honestly; keeps customer data and secrets out; updates CLI/docs; and targets main without unrelated changes.

## Notion boundary

Only create/edit Notion pages inside the exact user-specified UserX Wiki if accessible. Do not select another Notion workspace as a substitute.

## Official references

- [Spec Kit quickstart](https://github.github.io/spec-kit/quickstart.html)
- [Existing projects](https://github.github.io/spec-kit/how-to/existing-projects.html)
- [Codex integration](https://github.github.io/spec-kit/integrations/codex.html)
- [Idea assessment](https://github.github.io/spec-kit/guides/assessment.html)
# UserX

**Status: product research and Spec Kit planning. No application has been built yet.**

UserX is a proposed **100% open-source, free-to-use, local-first developer tool** to help small SaaS teams verify important user-workflow outcomes.

The initial product hypothesis is **AfterSave**: use deterministic Playwright-based contracts to confirm a create-record flow produced the intended saved result, including under selected request interruption/retry conditions. This is a **hypothesis, not a validated product decision**. If ordinary Playwright or an existing fault-testing tool works just as well, we should contribute an upstream recipe rather than ship another framework.

## Start here

1. [Product hypothesis and decision gate](docs/product/decision.md)
2. [Proposed system architecture](docs/architecture.md)
3. [Official Spec Kit adoption and GitHub workflow](docs/development-workflow.md)
4. [Validation and conditional six-week roadmap](docs/roadmap.md)
5. [Codex master prompt](docs/codex-master-prompt.md)
6. [Research/evidence source index](docs/research/evidence-index.md)
7. [UserX draft constitution](.specify/memory/constitution.md)
8. [Agent working rules](AGENTS.md)

## Branch strategy

`main` is the integration target. New documentation, research, code, and test work belongs in scoped branches (`docs/*`, `research/*`, `feat/*`, `fix/*`, `test/*`, `chore/*`) and enters through pull requests after review and checks. Do not merge an unvalidated feature specification as an approved product decision.

## Set up GitHub Spec Kit + Codex locally

This repository contains **authored planning documents only**. It has **not yet been initialized using the Specify CLI**. After merging this foundation PR, on a fresh scoped branch, run:

```powershell
git clone https://github.com/harshjohiya/userx.git
cd userx
git switch -c chore/install-spec-kit-codex
uv tool install specify-cli
specify version
specify init --here --force --integration codex --script ps
git status
```

Review the generated diff, especially any changes to the existing constitution, before committing or opening a PR. Spec Kit's current Codex integration installs `.agents/skills/speckit-*/SKILL.md` and invokes skills from Codex with a **`$` prefix**, such as `$speckit-assess-intake` or `$speckit-specify`.

For assessment before development, install the optional extension:

```powershell
specify extension add assess
```

Then run one assessment skill at a time in Codex with a consistent slug of `outcome-retry-contract` and review the final GO / NEEDS CLARIFICATION / KILL verdict. Only start the feature spec and implementation after a human-approved GO.

**Official references:** [Spec Kit quickstart](https://github.github.io/spec-kit/quickstart.html), [existing project adoption](https://github.github.io/spec-kit/how-to/existing-projects.html), [Codex integration](https://github.github.io/spec-kit/integrations/codex.html), [idea assessment](https://github.github.io/spec-kit/guides/assessment.html).

## Open source and privacy

Apache-2.0 is proposed, pending dependency/licensing review. No license is declared yet. Product requirements: local and deterministic core, no mandatory cloud account or paid API, optional AI only, authorized tests against safe environments, and evidence kept private unless explicitly exported.

## Project documentation policy

Engineering sources of truth live in this repository. Notion content, once reachable, should be linked only within the specific **UserX Wiki** page subtree provided by the project owner; do not create another Notion workspace or use an unrelated wiki.

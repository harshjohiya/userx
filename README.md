# UserX

**A proposed open-source tool for finding important failures in real SaaS workflows.**  
**Current status: research and planning — no working UserX application has been released.**

## What is UserX?

When a SaaS application says **"Your proposal was created"**, did the correct proposal actually get saved? If the user retries after a network error, does the app create a duplicate?

UserX aims to help small engineering teams run important user tasks and **verify the outcome with inspectable evidence**. We intend to start with a free, local-first CLI and no mandatory cloud account or AI API.

### A concrete example

A developer tests a **Create Proposal** form. UserX (proposed) runs the flow, withholds a selected network response, lets the **application's own Retry** run, and checks a test-only read API.

**Expected: 1 proposal. Observed: 2. Result: FAIL.**

This is an **illustrative design**, not a result produced by an existing UserX implementation.

**Start here: [What are we building?](docs/product/overview.md)** (plain language, beginner-friendly)  
**Next: [Illustrated walkthrough](docs/demo-walkthrough.md)** → [Architecture explained](docs/architecture.md)

## What is approved versus proposed?

- **Vision:** free, open-source, useful testing with honest evidence, not synthetic conversion predictions.
- **Initial MVP scenario:** a synthetic user signs in, creates a project, adds a task, refreshes and verifies the outcome. AfterSave is a possible later specialized scenario.
- **Product differentiation:** **not validated**. We must show a meaningful improvement over existing Playwright recipes before building a standalone product.
- **Reality:** only docs and GitHub workflow guidance exist in this branch. No app, CLI or dashboard has been implemented.

## Documentation map

| Start in this order | What you'll learn |
| --- | --- |
| [1. Product overview](docs/product/overview.md) | What problem, who uses it, and what happens |
| [2. Worked demo](docs/demo-walkthrough.md) | The exact duplicate-proposal scenario |
| [3. Architecture](docs/architecture.md) | Shared engine, interfaces, components and trust boundaries |
| [3a. Product Requirements Document](docs/product/prd.md) | MVP priorities, user stories, acceptance criteria, risks and metrics |
| [3b. Technology stack](docs/tech-stack.md) | Tech choices and trade-offs |
| [4. Decision record](docs/product/decision.md) | Why this candidate, alternatives, and what could disprove it |
| [5. Roadmap](docs/roadmap.md) | 14-day validation then conditional six-week implementation |
| [6. Research index](docs/research/evidence-index.md) | Original incidents and existing tools |
| [7. Spec Kit / Git workflow](docs/development-workflow.md) | Branches, PRs, and agent steps |
| [8. Codex handoff](docs/codex-master-prompt.md) | What Codex should do first |
| [9. Constitution](.specify/memory/constitution.md) | Proposed quality, security, openness and governance rules |

## Repository development

GitHub: https://github.com/harshjohiya/userx  
Local development path on the owner's Windows machine: `H:\my_project\userx`.

`main` is the review/merge target. Use small scoped branches (`research/*`, `docs/*`, `feat/*`, `fix/*`, `chore/*`), then PRs into `main`. Do not treat a draft planning decision as permission to implement an entire platform.

### Spec Kit + Codex

The repository documentation is committed separately from the official Spec Kit-generated integration. The user has **already successfully run Spec Kit v1.4.0 locally**, but the local folder at that time **was not a Git repository**. Its generated files are therefore not yet tracked in this GitHub repository. **Do not run `specify init` again inside the same folder before resolving Git and checking for overwrites.**

See [safe existing-folder setup](docs/development-workflow.md) before copying or committing generated files. After official scaffold is integrated, use the `$speckit-*` skills inside Codex. Begin with the assessment extension and review its GO / NEEDS CLARIFICATION / KILL verdict.

Official guidance: [Spec Kit existing projects](https://github.github.io/spec-kit/how-to/existing-projects.html) · [Codex integration](https://github.github.io/spec-kit/integrations/codex.html)

## Open-source and safety principles

Provisional license target: **Apache-2.0**, pending pinned dependency review. No license is finalized. The intended core is local, deterministic, free to run without paid APIs, and authorized-test-only. Never commit credentials, real customer records, session tokens, or raw traces.

**Notion:** engineering specifications live in GitHub; any Notion copies must stay within the explicitly named UserX Wiki, once access is available. No alternate Notion workspace should be used.

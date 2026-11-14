# UserX agent instructions

**Read in order:** README.md, docs/product/overview.md, docs/demo-walkthrough.md, docs/architecture.md, docs/product/decision.md, docs/roadmap.md, docs/development-workflow.md, .specify/memory/constitution.md.

## Understand product first

UserX's broad vision is evidence-based testing for important SaaS workflows, with a free, local-first core. The proposed first experiment is a Playwright-based outcome-and-retry check for one create-record action. **This is not an approved product and no UserX application has been implemented.** Use the create-proposal duplicate-after-retry story when explaining architecture.

## Engineering rules

- No full app implementation until real-user and existing-tool comparison produces a human-approved GO.
- Do not build a generic synthetic-user simulation, autonomous test platform or mandatory paid-model dependency.
- A developer specifies business expectations; an independent test-only observation provides actual result evidence.
- PASS, FAIL, INCONCLUSIVE and UNTESTED must be distinguished; unfired faults or missing probes must not be counted as pass.
- Prefer Playwright over new browser infrastructure; benchmark the full developer effort, including test fixtures and read adapter.
- Use authorized local/staging environments and synthetic fixtures; never commit secrets, customer data, tokens or private traces.
- Source references and research counts are qualitative motivation, not evidence of widespread demand.

## Spec Kit and Git

The owner already initialized Spec Kit v1.4.0 locally at H:\my_project\userx but Git reported no .git directory. Preserve locally generated files and follow docs/development-workflow.md before making Git changes. Use separate branches and PRs targeting main. Only use genuine installed Codex skills ($speckit-*); never invent the generated files or silently replace the constitution. Assessment first, feature planning after GO, code only after reviewed scope.

## Documentation destinations

GitHub is the canonical versioned engineering source. Notion work is limited to the specifically named UserX Wiki subtree, when accessible. Do not write into another workspace.
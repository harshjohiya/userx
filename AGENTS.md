# UserX agent instructions

Read README.md, docs/product.md, docs/architecture.md, docs/user-workflows.md, docs/roadmap.md and docs/development.md.

- Main contains research experiments, not a released product. Generic outcome core is draft PR #20; verify its status before claiming availability.
- Product assessment remains NEEDS CLARIFICATION. No full application until human-approved GO; bounded experiments require reviewed scope.
- Prefer TypeScript and existing Playwright execution/fixtures. No mandatory cloud, AI, dashboard or new browser infrastructure.
- Developer expectations and separately authorized observations are distinct. Caller attestations do not prove authorization, freshness or durability.
- Preserve PASS, FAIL, INCONCLUSIVE and separate UNTESTED journey state. Missing probes or unfired faults cannot pass.
- Test applicable changes using npm scripts documented in docs/development.md. Preserve strong native controls and research verdict gates; green negative-case tests are not business success.
- Use synthetic isolated fixtures on authorized local/staging apps. Never commit credentials, customer data or private traces. Preserve research measurements; never invent participants or timings.
- Use issues, small branches and PRs to main, with human review. Preserve unrelated local changes. Spec Kit is optional; retain genuine installed tooling and do not silently replace the draft constitution.
- Done means scoped changes, accurate docs, relevant checks with exact results and blockers, safe artifacts, reviewed diff and a PR. No automatic merge.
- GitHub is canonical. Notion writes are limited to the named UserX Wiki.

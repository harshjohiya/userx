# Development

Use Node >=24 and npm; CI pins Node 24.12.0 on Ubuntu 24.04. Install with `npm ci` and `npx playwright install chromium` (Linux system dependencies may require `--with-deps`). Run from repository root with port 4178 free.

| Command | Purpose |
| --- | --- |
| `npm run typecheck` | Native baseline TypeScript |
| `npm run typecheck:helper` | Helper TypeScript |
| `npm run typecheck:vikunja` | Real-app adapter TypeScript |
| `npm run typecheck:outcome-core` | Generic core and comparison TypeScript |
| `npm run test:outcome-core` | Generic core verdict, input and privacy tests |
| `npm run example:outcome-core` | Exact UI evidence comparison and local observer controls |
| `npm run pack:private-alpha` | Compile, pack and verify the local private ESM artifact |
| `npm run test:checker` | Research report checker unit tests; run validate:baseline first |
| `npm run test:helper-unit` | Classifier unit tests |
| `npm run validate:baseline` | Fresh native six-case report and evidence gate |
| `npm run compare:outcome` | Native/helper scenario parity |
| `npm run audit:vikunja:integration` | Static source inventory, not human timing |
| `npm run validate:vikunja` | Real-app positive/unavailable controls |
| `npm run validate:vikunja:faults` | Controlled missing/duplicate real-app cases |

Vikunja commands require the service described in the [pilot](validation/real-app-vikunja-pilot.md). `node scripts/export-vikunja-study-kit.mjs` validates/exports the private participant kit; it does not recruit or run a study. Reports, traces and exported artifacts stay ignored. Inspect secrets before sharing. Research gates interpret intentionally failed/skipped native tests; a plain runner exit is not the business verdict.

The [developer preview](../examples/developer-preview/README.md) installs and runs from its own package and lockfile. CI stages it outside the checkout, imports the pinned core source and installs Chromium in a fresh browser directory.

The [private tarball experiment](../packages/outcome-core/README.md#install-the-private-tarball) stages the same fixtures and checks with direct package imports in a separate directory.

## Preliminary release review

- [PR #29](https://github.com/harshjohiya/userx/pull/29) accepted the private artifact build. Git attributes the distributed core to the two author spellings `Harsh` and `harshjohiya`. Confirm the copyright holder, authority to license, and provenance of any reused material before distribution. Commit attribution alone cannot establish those rights.
- MIT is the preliminary recommendation for the dependency-free helper. It has a short attribution requirement. Apache-2.0 adds an express patent grant and termination terms, with license, modification and applicable NOTICE obligations. The package remains `UNLICENSED` pending the maintainer decision. [MIT text](https://opensource.org/license/mit) · [Apache-2.0 text](https://www.apache.org/licenses/LICENSE-2.0)
- The tarball contains the manifest, compiled UserX ESM and declarations. TypeScript 5.9.3 is build-only and Apache-2.0. The Playwright 1.65.1 development packages use Apache-2.0. `@types/node` 24.10.1 and `undici-types` 7.16.0 use MIT. Review upstream LICENSE, NOTICE and third-party notices if shipping any of those packages or redistributing browser binaries. Playwright downloads Chromium separately for tests. [Playwright browser installation](https://playwright.dev/docs/browsers)
- The PR workflow compares two offline packs, checks the exact archive, and installs the result in an isolated Playwright project. It retains diagnostic files only on the runner and exposes aggregate check results. A public artifact requires an approved license and user-facing package README added to the reviewed allowlist, with a fresh inventory and verification of that exact artifact.

## Execution workflow

Problem -> Roadmap -> Task -> Small Code Change -> Tests -> Pull Request -> Review -> Merge -> Feedback.

Read AGENTS.md, [roadmap](roadmap.md), [task tracker / CURRENT FOCUS](task.md) and relevant source. Group related ready tasks in a focused PR linked to the relevant issue. Add appropriate tests, run verification, and review the diff for correctness and privacy. Keep status In Progress while awaiting human review. Mark Done only with accepted evidence and merge or decision links. Update milestone progress when its exit criteria are met.

GitHub is the source of truth. Roadmap owns direction; task.md owns IDs/progress; Issues own significant task details. Fetch latest main, preserve unrelated changes, use small branches and PRs, and never auto-merge. Product GO and publication require human decisions; CI is not user validation. Codex assists engineering, never fabricates evidence.

## Historical Spec Kit

Spec Kit is discontinued as the active methodology. Do not invoke its commands or create feature artifacts for normal execution. Retain `.specify/` and `.agents/skills/` unchanged as historical research/tooling context, including the draft constitution. Their old mandatory phases are superseded by the workflow above, without silently rewriting historical decisions. No new planning tool is required.

GitHub remains canonical. Notion writes are limited to the explicitly named UserX Wiki.

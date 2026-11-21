# Development

Use Node >=24 and npm; CI pins Node 24.12.0 on Ubuntu 24.04. Install with `npm ci` and `npx playwright install chromium` (Linux system dependencies may require `--with-deps`). Run from repository root with port 4178 free.

| Command | Purpose |
| --- | --- |
| `npm run typecheck` | Native baseline TypeScript |
| `npm run typecheck:helper` | Helper TypeScript |
| `npm run typecheck:vikunja` | Real-app adapter TypeScript |
| `npm run test:checker` | Research report checker unit tests; run validate:baseline first |
| `npm run test:helper-unit` | Classifier unit tests |
| `npm run validate:baseline` | Fresh native six-case report and evidence gate |
| `npm run compare:outcome` | Native/helper scenario parity |
| `npm run audit:vikunja:integration` | Static source inventory, not human timing |
| `npm run validate:vikunja` | Real-app positive/unavailable controls |
| `npm run validate:vikunja:faults` | Controlled missing/duplicate real-app cases |

Vikunja commands require the service described in the [pilot](validation/real-app-vikunja-pilot.md). `node scripts/export-vikunja-study-kit.mjs` validates/exports the private participant kit; it does not recruit or run a study. Reports, traces and exported artifacts stay ignored. Inspect secrets before sharing. Research gates interpret intentionally failed/skipped native tests; a plain runner exit is not the business verdict.

## Small changes, human review

User problem -> GitHub issue with acceptance criteria -> short implementation plan when necessary -> small branch -> tests and review -> PR to main -> human review/merge -> developer validation.

Fetch latest main first. Preserve unrelated changes; use a separate checkout if needed. Do not push directly to main or auto-merge. State exact checks, failures, limits and evidence in the PR. Codex/ChatGPT assist implementation and review; they cannot fabricate research or approve product GO. Bounded experiments are allowed under reviewed scope; full product work requires the [product gate](product.md).

## Optional Spec Kit

Retain `.agents/skills/` and `.specify/` intact for optional use. Scripts, templates, manifests and workflow scaffolding are reproducible tooling, not required steps for ordinary work. Assessments are historical research worth preserving. The draft constitution contains useful principles but its older mandatory phase sequence is superseded by this workflow; it is not silently rewritten or ratified here. Invoke only genuinely installed skills when explicitly useful. Do not reinitialize over local files.

Historical overview/PRD/stack/handoff documents remain at their original paths with notices, preserving issue links and decision provenance. Current navigation is the five documents linked from README. GitHub is canonical; Notion edits belong only in the explicitly named UserX Wiki.

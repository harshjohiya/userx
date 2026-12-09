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

## Trace founder evaluation

Internal founder evidence on Trace `8ecb1ca2db422a28502f25072fd72403976896d4`. The original alpha.1 run and the alpha.2 rerun used a loopback React/FastAPI stack, Trace JWT verification with a dedicated local signing fixture, FFmpeg, SQLite and ChromaDB. Transcription, extraction generation and embeddings were deterministic substitutes. These runs do not measure semantic AI quality or developer productivity. RiskLens `ef5fd76504e8c4ae1a4a9cebf3a29134cbe02a32` remains untested because its backend gitlink has no accessible checkout.

| Rerun case | Native Playwright | Alpha.1 | Alpha.2 |
| --- | --- | --- | --- |
| Processing and independent reads | PASS | PASS | PASS |
| Identical upload deduplicated | PASS | PASS | PASS |
| Complete deletion | PASS | PASS | PASS |
| Authenticated storage observer returned 503 | INCONCLUSIVE | INCONCLUSIVE | INCONCLUSIVE |
| Registry write deliberately suppressed | FAIL | FAIL | FAIL |
| Registry write restored, fresh fixture | PASS | PASS | PASS |

The authorized storage probe read extraction JSON, transcript JSON, both Chroma collections, audio files and the hash registry for the fixture. The app reported deletion success and the refreshed UI was empty in the controlled fault. The controlled hook recorded activation and the probe counted one retained registry entry. The five other storage counts were zero. Native Playwright emitted `saved.count` and alpha.1 emitted `READ_COUNT_MISMATCH` without identifying the registry. The trace adapter separately attached the named `after` counts to diagnose the residual. In alpha.2 the first six assessments were `MATCH`, with `source-7` `MISMATCH / SOURCE_COUNT_MISMATCH`. The developer's local declaration maps that reference to the hash registry. All seven assessments matched after the write was restored. On the 503 control the UI matched and all six storage sources were `UNKNOWN`.

Native used a 20-line shared comparator plus the same authenticating observer and browser steps. Alpha.1 used a single classifier call and the custom residual-count breakdown. Alpha.2 still uses the same probes and browser flow and adds a 22-line [deletion input adapter](../tests/outcome-core/trace-deletion-evidence.mjs), including validation and declaration. It needs no second classification routine to identify the failing source. Native could report a named assertion with equivalent information and comparable integration work. The observed gain is a standard, redacted diagnostic and explicit unknown sources. The six automated cases showed no verdict disagreement or observed false PASS or false FAIL. Keep this evidence separate from [the independent study](https://github.com/harshjohiya/userx/issues/17).

### Workflow execution experiment

The same local Trace stack ran seven cases through the real deletion UI. Six individually authorized storage readers inspected the persisted surfaces. Each case invoked the deletion journey once. After a successful journey, a second sweep used the same readers and seed for manual alpha.2 and native Playwright checks. The browser failure control aborted the DELETE before it reached the API. A separate authenticated audit verified that the original meeting and its storage counts remained present.

| Trace case | Native Playwright | Manual alpha.2 | Workflow | Workflow diagnosis |
| --- | --- | --- | --- | --- |
| Complete deletion | PASS | PASS | PASS | Every source matched |
| Transcript reader exceeds its deadline | INCONCLUSIVE | INCONCLUSIVE | INCONCLUSIVE | Transcript `TIMED_OUT`, other sources matched |
| Transcript reader returns 403 | INCONCLUSIVE | INCONCLUSIVE | INCONCLUSIVE | Transcript `UNAUTHORIZED` |
| Empty transcript read marked incomplete | INCONCLUSIVE | INCONCLUSIVE | INCONCLUSIVE | Transcript `INCOMPLETE` |
| Hash-registry residual plus transcript outage | FAIL | FAIL | FAIL | `source-7` mismatch and `source-3` unavailable |
| Browser DELETE fails in transport | INCONCLUSIVE | INCONCLUSIVE | INCONCLUSIVE | Journey `FAILED`, business journey `UNTESTED`, collection skipped |
| Normal registry write restored, fresh fixture | PASS | PASS | PASS | Every source matched |

The benchmark kept the existing session, upload, job polling and DOM helpers. Both paths shared the 19-line deletion callback and 15-line Trace observer builder, including application-specific scope and HTTP handling. The six storage readers stayed in the loopback test fixture. Manual collection used a 12-line mapper for lookup, timeout signals, isolated errors and evidence envelopes, followed by a classifier call. The prototype replaced that mapper and classifier call with one `runWorkflow` call. The native deletion comparator took eight lines and produced equivalent verdicts for this count-only contract. The comparison is source inventory, with no measured effect on developer time.

The prototype adds bounded journey and observer calls, retains observations after partial failure, and distinguishes timeout, authorization and incomplete evidence in a shareable result. Local labels still map declaration positions to storage surfaces. Stop or cleanup behavior remains callback-owned. A Playwright or server operation that ignores cancellation can continue after the runner returns. Trace's production authentication, AI quality and independent developer adoption remain outside this evidence. [Separate Trace failure and retry fix](https://github.com/harshjohiya/Trace/pull/1)

## Preliminary release review

- [PR #29](https://github.com/harshjohiya/userx/pull/29) accepted the private `0.1.0-alpha.0` artifact. For `0.1.0-alpha.1`, the maintainer confirmed the necessary contribution and reuse rights and approved MIT with copyright `Copyright (c) 2026 Harsh`. The approval covers the outcome-core implementation and authorized package materials. [Package license](../packages/outcome-core/LICENSE)
- The candidate tarball contains only the manifest, compiled UserX ESM, declarations, license, and package README. TypeScript 5.9.3 is build-only and Apache-2.0. The Playwright 1.65.1 development packages use Apache-2.0. `@types/node` 24.10.1 and `undici-types` 7.16.0 use MIT. Review upstream LICENSE, NOTICE and third-party notices if shipping any of those packages or redistributing browser binaries. Playwright downloads Chromium separately for tests. [Playwright browser installation](https://playwright.dev/docs/browsers)
- The PR workflow compares two offline builds, checks the exact archive, and installs the result in an isolated Playwright project. It retains diagnostic files only on the runner and exposes aggregate results. Release and visibility decisions still require explicit approval.

## Execution workflow

Problem -> Roadmap -> Task -> Small Code Change -> Tests -> Pull Request -> Review -> Merge -> Feedback.

Read AGENTS.md, [roadmap](roadmap.md), [task tracker / CURRENT FOCUS](task.md) and relevant source. Group related ready tasks in a focused PR linked to the relevant issue. Add appropriate tests, run verification, and review the diff for correctness and privacy. Keep status In Progress while awaiting human review. Mark Done only with accepted evidence and merge or decision links. Update milestone progress when its exit criteria are met.

GitHub is the source of truth. Roadmap owns direction; task.md owns IDs/progress; Issues own significant task details. Fetch latest main, preserve unrelated changes, use small branches and PRs, and never auto-merge. Product GO and publication require human decisions; CI is not user validation. Codex assists engineering, never fabricates evidence.

## Historical Spec Kit

Spec Kit is discontinued as the active methodology. Do not invoke its commands or create feature artifacts for normal execution. Retain `.specify/` and `.agents/skills/` unchanged as historical research/tooling context, including the draft constitution. Their old mandatory phases are superseded by the workflow above, without silently rewriting historical decisions. No new planning tool is required.

GitHub remains canonical. Notion writes are limited to the explicitly named UserX Wiki.

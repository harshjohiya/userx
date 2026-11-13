# UserX discovery and engineering roadmap

**Planning status:** Proposed. Week 1 engineering does not start until the validation gate yields a documented GO.

## Stage 0 — 14-day discovery and benchmark
- Days 1-3: interview ~8 qualified developers; collect exact incidents, existing tests, setup time, value and recurrence.
- Days 4-5: implement/measure best plain Playwright and existing chaos tool baselines.
- Days 6-9: thin authoring-and-evidence prototype; counterbalance tool evaluation order for ~6 hands-on testers.
- Days 10-12: ask developers to reuse a check after real app changes; measure independently.
- Days 13-14: write assessment verdict (GO / NEEDS CLARIFICATION / KILL), with evidence and dissenting results.

Go criteria are in docs/product/decision.md. A no-go is an acceptable outcome.

## Conditional six-week build (small experienced team)
| Week | Deliverable | Exit gate |
|---|---|---|
| 1 | Spec Kit canonical spec/plan, contract types, CLI demo and isolated baseline | No paid API needed; deterministic known-good check |
| 2 | Network interruption controls, application recovery, fault-hit checks and invalid-case fixtures | Known-bad failures detectable; bad probes never yield PASS |
| 3 | Owner-guided setup and existing Playwright integration; JSON/JUnit result output | Real pilot application integration succeeds without team implementing it |
| 4 | Minimal accessible viewer and inspectable observations/traces | Developers diagnose seeded outcome failures |
| 5 | Windows/macOS/Linux install smoke tests, abort/cleanup/privacy, optional AI adapter | Stable non-AI core, CI evidence |
| 6 | Documentation, examples, packaging, contributions, open beta | Reproducible install, issue templates, meaningful first-run experience |

## Separate early PR sequence
1. `docs/spec-kit-foundation`: initial project principles, proposed architecture and workflow.
2. `chore/install-spec-kit-codex`: official generated Spec Kit scaffold and Codex skills, no invented templates.
3. `research/validate-outcome-retry`: assessment extension documents and benchmark verdict.
4. If GO: `feat/001-outcome-contract`: first vertical feature, canonical specs and implementation through Spec Kit.
5. `feat/002-failure-condition`: first controlled failure scenario.
6. `feat/003-evidence-report`: report artifacts and local viewer.

Keep each PR independently reviewable and explicitly state when it's dependent on a previous PR. Never make multiple unfinished branch assumptions.

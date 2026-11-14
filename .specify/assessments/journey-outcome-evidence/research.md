# Idea Research: Journey Outcome Evidence

- **Slug**: journey-outcome-evidence
- **Created / source access date**: 2026-11-14
- **Evidence confidence (overall)**: **low** for target-user demand and UserX differentiation; **high** for documented tool capabilities; **medium** for the existence of reported outcome failures.
- **Stage**: Research only. No UserX implementation, user interview, comparative run, adoption measure, or GO/KILL decision is claimed.

## Method and Evidence Labels

**VERIFIED FACT** means the cited primary source says or demonstrates the narrow claim stated here. A public issue is a firsthand *report*, not independent reproduction or a prevalence measure. Product documentation establishes advertised and documented capabilities, not performance in the proposed UserX benchmark. **INFERENCE** is a reasoned implication of cited material. **ASSUMPTION** is a proposition without direct evidence. Confidence is attached to each finding or table row. Sources were read through the GitHub connector on the access date above; all external URLs in this artifact are on the skill's allowlisted `github.com` host. Official Playwright and Cypress documentation was read from the maintainers' documentation repositories. Links, status, and feature descriptions can change after this date.

The local [intake](intake.md), `docs/product/prd.md`, `docs/architecture.md`, `docs/tech-stack.md`, `docs/product/overview.md`, and `docs/research/evidence-index.md` define the **proposal**, not verified market evidence. The research index is a lead list, not a systematic sample. The first-project journey is the subject here; the create-proposal lost-response/retry story is a later illustrative scenario. — **VERIFIED FACT, high** (local sources)

## Users & Demand

| Finding | Evidence quality and implication |
| --- | --- |
| An Outline user reported unsaved browser edits after connection/session loss, with reproduction steps and environment details. | **VERIFIED FACT, medium:** a firsthand issue report of a user-visible save failure; no independent reproduction here. It involves a document workflow, not the proposed first-project journey or a known small SaaS team. [S01] |
| A different Outline reporter described clicking “Done editing” before the last edits reached the server; the report compares browser state with a stale REST API result and includes reproduction steps. | **VERIFIED FACT, medium:** directly illustrates why UI state and backend observation can disagree. The reporter's suggested root cause remains a claim, not a confirmed diagnosis in this research. [S02] |
| A Gutenberg issue describes a successful media upload message while an automatic retry after a lost response leaves two attachment records, with a controlled reproduction procedure. | **VERIFIED FACT, medium:** an outcome mismatch with detailed steps; relevant to the later retry example, not proof of first-project demand. It is an issue report, not a UserX benchmark. [S03] |
| A Cal.com issue reports a booking accepted in the app while an external calendar event was absent after sync failure. A Twenty issue reports a healthy-looking import channel despite a lost backlog after restart. | **VERIFIED FACT, low to medium:** firsthand reports of multi-system outcome mismatches. They illustrate broader failure classes but are not direct validation of the proposed MVP or of the reporter's claimed root causes. [S04] [S05] |
| These reports recur at the *failure-mode level*: apparently completed or healthy UI/workflow states can differ from saved or external state. | **INFERENCE, medium:** multiple distinct reports support plausibility. They do **not** establish population prevalence, severity distribution, how often existing tests miss them, or willingness to install UserX. [S01] [S02] [S03] [S04] [S05] |
| The proposed primary user is a solo developer/founder or engineer in a 1–5-person SaaS team with an authorized test app and synthetic fixtures. | **VERIFIED FACT about proposed targeting, high; ASSUMPTION about actual demand, low:** this segment comes from the local PRD, not from interviewed users. No source reviewed here identifies a representative sample of such teams asking for UserX. (Local `docs/product/prd.md`, §§2–3.) |

**Unproven problem claims:** the frequency and cost of writing journey fixtures and outcome reads; whether a refreshed UI check is commonly omitted in small teams; whether developers cannot already diagnose these failures with existing Playwright/Cypress tooling; and whether the same test would be run weekly. — **ASSUMPTION, low** (local intake and PRD)

## Prior Art and Competitor Comparison

The table describes documented functionality, not hands-on evaluation. “Overlap” asks whether the proposed UserX promise is already possible or advertised. No comparative setup or diagnosis time was measured.

| Tool / target user | Journey definition and execution | Outcome verification | Evidence and replay | Setup / limitation relevant to UserX | Overlap with UserX |
| --- | --- | --- | --- | --- | --- |
| **Playwright Test** / code-writing web developers | TypeScript/JavaScript tests, isolated fixtures, browser actions and web-first assertions; UI Mode can run, watch and debug individual tests. | Built-in `request` fixture can check server postconditions after browser actions; developer writes the business assertion and any test-only API integration. | HTML/JSON/custom reporters, screenshots/traces, trace viewer with DOM, network, console, and source context; UI Mode includes time travel and watch mode. | Needs Node/browser installation and authored selectors, fixtures, and observer access. These are also costs UserX must bear if it wraps Playwright. | **Direct, substantial overlap.** No distinct UserX capability is verified yet. **VERIFIED FACT, high** for features; **INFERENCE, medium** for overlap. [S06] [S07] [S08] [S09] [S10] |
| **Cypress App** / web app teams | Code-authored E2E specs, interactive open mode and command log; docs discuss local state seeding and test routes. | `cy.request()` can verify backend state after UI actions; assertions remain developer-authored. | Open-mode snapshots/logs; built-in/custom reporters and failure screenshots, optional videos. Cloud Test Replay and run history are separate hosted features. | Needs Cypress install and controlled app/fixtures. An independent read endpoint still must be provided or created. | **Strong overlap** for journey, backend outcome, and local evidence. **VERIFIED FACT, high**; **INFERENCE, medium** for overlap. [S11] [S12] [S13] [S14] |
| **Browser Use** / AI browser-agent builders | Natural-language task drives a model/REPL/browser; local or hosted browser options are documented. | Structured output and a model-based judge are documented; neither alone establishes an independent persisted-state oracle for this specific journey. | Agent result/history and screenshots are discussed in its README; exact deterministic regression/report quality for this journey was not assessed. | Agent execution requires model inference; the README documents both hosted defaults and local-model options. Reproducibility and truthfulness would need separate testing. | Overlaps in browser navigation, less directly in deterministic, developer-specified outcome testing. **VERIFIED FACT, high** for README claims; **INFERENCE, medium** for comparison. [S15] |
| **Stagehand** / browser-agent SDK users | `act`, `observe`, and `extract` combine model-driven navigation with browser control in TypeScript/Python/Go. | Schema-validated extraction is shown; a durable business outcome still needs an authored source and assertion. | The reviewed README does not establish a dedicated deterministic test reporter or replay workflow for this journey. | Local browser is supported, while the shown agent path uses a model/API key. Do not assume all usage requires a paid hosted service. | Overlaps in browser automation and extraction; less directly in repeatable test verdicts. **VERIFIED FACT, medium to high** for described API; **INFERENCE, medium** for gap. [S16] |
| **TestSprite CLI** / agent-assisted testing teams | Plain-language plan steps and CLI create/run/rerun commands; documented live-app testing through a cloud platform. | Plan can contain assertion steps; exact independent API/database oracle support for this journey was not verified from the reviewed source. | Downloadable failure bundle, durable tests, JSON output and CI commands are documented. | Setup asks for an API key and platform project; localhost applications use a tunnel. Thus its described default workflow is materially different from a no-account local core. | **Strong overlap** in journey verification, failure bundles, and rerun; local-first delivery differs. Vendor adoption and benchmark claims in its README were **not** treated as verified. **VERIFIED FACT, high** for documented commands; **INFERENCE, medium** for overlap. [S17] |
| **browser-qa** / developers and non-developers | Its README describes recorded or agent-authored YAML scenarios and repeatable CLI/TUI runs using Playwright. | Visible acceptance criteria and browser side-effect checks are described; independent saved-state API assertions were not established in the reviewed excerpt. | Claims local HTML/Markdown reports, per-step screenshots, trace ZIP on failure, visual regression, previous-run comparison and JUnit. | Python, Playwright browser install, and its own scenario/recording setup. Claims have not been exercised here. | **Close open-source prior art** for local journey execution and evidence. **VERIFIED FACT, medium** as project claims; **INFERENCE, medium** for overlap. [S18] |
| **OpenUser** / coding-agent users | README describes persona-driven exploratory runs through an MCP agent and local Playwright daemon. | Findings express observed UX confusion; the reviewed source does not demonstrate a deterministic saved-state oracle. | Claims video, screenshots, console/network logs and a local dashboard. | Requires an MCP-capable coding agent and daemon setup; “fully offline” is a project claim, not tested here. | Overlaps in local browser evidence and dashboard, with a different agent/persona emphasis. **VERIFIED FACT, medium** as project claims; **INFERENCE, medium** for overlap. [S19] |

**Prior-art implication — INFERENCE, medium:** UI journey automation, API postcondition checks, traces, reports, and reruns already exist in established tools. The possible remaining value is lower *total* effort or clearer evidence semantics for a narrow class of outcomes. A new dashboard or CLI alone is unlikely to prove that value because Playwright UI Mode and Cypress open mode already provide local visual workflows. [S07] [S08] [S09] [S11] [S12] [S13]

## Market & Context

- **VERIFIED FACT, high:** Playwright explicitly documents using its API request context to validate server postconditions after browser actions. This is the closest direct alternative to the proposed UI-plus-optional-API UserX journey. [S09]
- **VERIFIED FACT, high:** Cypress likewise documents combining UI commands with `cy.request()` to verify backend persistence. The underlying technical pattern is not unique to UserX. [S12]
- **INFERENCE, medium:** The cost of doing nothing can be missed outcome defects where tests assert interaction or a transient UI state but not the declared goal. The cited issues make this plausible, yet no source here quantifies the cost for UserX's target segment. [S01] [S02] [S03]
- **ASSUMPTION, low:** A narrow local-first tool might appeal to teams unwilling to send test credentials or artifacts to a cloud platform. No target-user interview or preference study was performed. The local-first requirement is a project constraint, not a measured adoption driver. (Local `docs/product/prd.md`, §§2–3.)

## Technical Feasibility, Data & Constraints

This is a source-grounded feasibility assessment of the **proposed** stack, not validation of the proposed architecture or its user value. No product code or compatibility test was run.

| Component | Documented basis | Risk / simplification hypothesis |
| --- | --- | --- |
| **TypeScript + Node.js** | Playwright Test documents TypeScript-style test authoring. The Node release working group lists 26.x as Active LTS and 24.x as Maintenance LTS on the access date. **VERIFIED FACT, high.** [S06] [S20] | Pin a tested runtime/dependency matrix only if implementation is approved. A separate published monorepo and multiple entry points add maintenance before adoption is known. **INFERENCE, medium.** (Local `docs/tech-stack.md`.) |
| **Playwright** | Fixtures, browser assertions, API requests, traces and reporters already cover the proposed execution primitives. **VERIFIED FACT, high.** [S06] [S08] [S09] [S10] | The hard work is the app-specific expectation, fixture, authentication, and trustworthy read source. Wrapping Playwright cannot remove those obligations. Prefer measuring a fixture/reporter extension or recipe before committing to another runner lifecycle. **INFERENCE, medium.** |
| **React + Vite dashboard** | Vite is an official front-end build tool; the local PRD proposes React/Vite for a run viewer. **VERIFIED FACT about Vite and proposal, high.** [S21] (Local `docs/product/prd.md`, §9.) | A dashboard introduces bundle, local API, state, security, accessibility, and packaging work while Playwright UI Mode already offers run inspection. Its incremental value is **ASSUMPTION, low** until observed. [S07] |
| **Hono local API** | Hono documents Node support and a small TypeScript-oriented web framework. **VERIFIED FACT, high.** [S22] | An endpoint that can start browser runs or read artifact paths is a sensitive local control surface. Loopback binding alone does not settle origin/authorization, filesystem traversal, or target-allowlist risks. Defer the server unless viewer demand is demonstrated. **INFERENCE, medium** from the proposed trust boundary. (Local `docs/architecture.md`, `docs/tech-stack.md`.) |
| **Zod, Vitest, pnpm** | Zod documents runtime schema parsing; Vitest documents unit testing; pnpm documents workspaces and a lockfile. **VERIFIED FACT, high.** [S23] [S24] [S25] | Useful if a separate public contract/core is justified; otherwise a small Playwright package may need fewer layers. Exact version compatibility and license review are unverified. **INFERENCE, medium**; **ASSUMPTION, low** about chosen packaging. |
| **Local JSON + HTML + traces** | Playwright already documents JSON/HTML reporters and traces. **VERIFIED FACT, high.** [S08] [S10] | A new manifest must avoid duplicating data, misleading evidence-level claims, and leaking secrets in trace, screenshots, network bodies, or API observations. Stable schema and retention rules become maintainer obligations. **INFERENCE, medium.** (Local `.specify/memory/constitution.md`, `docs/tech-stack.md`.) |

**Observation constraint — INFERENCE, high:** A visible task after refresh is evidence of browser-visible state, not by itself proof of durable database commit. An optional authorized read API can support a stronger claim, but its trust, eventual consistency, authentication, and fixture isolation need explicit handling in either Playwright or UserX. Playwright and Cypress both support the HTTP request; neither can infer the developer's business rule. [S09] [S12] (Local `docs/product/prd.md`, §5.)

**Verdict constraint — VERIFIED FACT about proposed requirement, high:** The project requires PASS, FAIL, INCONCLUSIVE and UNTESTED to remain distinct; missing required observation and unfired required conditions cannot become PASS. This is a project rule, not evidence that an implementation achieves it. (Local `.specify/memory/constitution.md`, §§I–IV; `docs/product/prd.md`, FR-06.)

## Differentiation Hypotheses to Test

1. **Why install UserX?** **ASSUMPTION, low:** A narrow outcome contract plus evidence-level labeling could reduce setup/diagnosis effort or prevent false PASS compared with a competent Playwright recipe. The counterexample is Playwright's existing API postcondition support, fixtures, reporters, traces and UI Mode. No install-worthy increment is verified. [S07] [S08] [S09] [S10]
2. **Weekly workflow?** **ASSUMPTION, low:** After an ordinary code change, a developer reruns one named first-value journey, reads a precise UI/API mismatch, fixes the app, and reruns with a fresh fixture. Repeat use after a genuine change must be observed, not inferred from a demo. (Local `docs/product/prd.md`, §§4, 12.)
3. **Standalone CLI?** **INFERENCE, medium:** A new CLI is justified only if it materially lowers real onboarding and repeated use costs while retaining the strong Playwright baseline's capabilities. Its distribution, config, versioning and artifact semantics create work. A Playwright fixture/reporter or documented recipe is a serious alternative. [S06] [S08] [S09] (Local `docs/product/decision.md`, §6.)
4. **Deliberately avoid for this comparison:** synthetic-user populations, autonomous navigation, a new browser engine, mandatory LLM verdicts, cloud orchestration, a full scenario editor, and the later fault/retry pack. These do not answer whether the first-project outcome check adds value. **INFERENCE, medium** from the narrowly stated research question and local scope constraints. (Local intake; `docs/product/prd.md`, §6.)

## Fair Benchmark Protocol — Proposed, Not Run

**Purpose:** compare a *well-written* Playwright Test implementation and a thin UserX prototype on the **same** sign-in → create-project → add-task → refresh → verify-outcome → report journey. This protocol is a research proposal (**ASSUMPTION, low** until executed), informed by the local PRD and Playwright's documented features. [S07] [S08] [S09] [S10]

1. **Prepare one controlled target app and evidence contract.** Use a synthetic account, fresh isolated workspace/run marker, one task expectation (correct project, owner, title and presence after refresh), and the same optional authorized read-only test API for both arms. Record exact app, browser, runner, package and OS versions. Do not count building the fixture or read adapter as free for either arm.
2. **Build the strongest baseline first.** The Playwright arm may use fixtures, `request`, web-first assertions, `test.step`, HTML/JSON reports, screenshots, traces, and UI Mode. Give both arms the same documented target, expected outcome, test data, and developer access. Record all authoring and maintenance work, including secrets setup and artifact handling.
3. **Prototype only enough for comparison in a later authorized validation stage.** The UserX arm may reuse the same Playwright steps and read adapter. It must not receive a specially simplified fixture or extra implementation help. The current research stage creates no prototype.
4. **Counterbalance participants and conditions.** Have qualified target developers perform both arms in varied order, with the same time limit and permitted documentation. Capture prior Playwright experience, prompts, assistance and deviations. A maintainer should not silently finish the hard integration for participants.
5. **Measure time with explicit boundaries.** Setup/configuration: from clean checkout/prerequisites to first valid run, including browser install, fixtures and observer. Outcome authoring: from stated business rule to a passing known-good assertion and a failing known-bad assertion. Diagnosis: from presentation of a failed run to the participant correctly naming the violated outcome and evidence source. Rerun: from receiving a fixed app revision to a valid fresh-fixture regression result. Record medians and distributions only after sessions, plus lines/config touched and help requests; no number is fabricated here.
6. **Blind defect matrix.** Run at least: correct persistence; task disappears after refresh; task under wrong project/owner; duplicate task where exactly one is expected (requires read observer); required read API unavailable/malformed; invalid or stale fixture; action/required probe never executed; and a known eventual-consistency delay. Predeclare which cases should be PASS, FAIL, INCONCLUSIVE or UNTESTED based on the available evidence. UI-only mode must not claim backend persistence. If a fault scenario is later added, an unfired fault is INCONCLUSIVE, not PASS.
7. **Score detection and reliability.** For each seeded defect, record whether the actual business mismatch was detected, whether the explanation names the true cause/evidence, and whether any invalid or unobserved case was falsely green. Repeat fixed good/bad cases on the same pinned environment and after a fresh setup; report flaky or inconsistent verdicts, artifact omissions and timeouts. Count false PASS separately from ordinary false positives and infrastructure errors. No automatic retry may hide an initial failure without recording it.
8. **Assess value, not just speed.** Ask participants to identify the supporting observation without researcher coaching; record whether they would install, keep, or copy the recipe, and observe a rerun after a genuine subsequent code change. Compare a CLI/extension/recipe packaging only if participants show a reason to need one. Pre-register interpretation criteria before measuring; the PRD's candidate 4/6 and roughly 50% thresholds are proposals, not measured results. (Local `docs/product/prd.md`, §12.)

## Evidence Against the Idea

- **VERIFIED FACT, high:** Playwright already has the core execution, browser/API assertion, report, trace and interactive debugging capabilities that the proposed UserX first journey requires. [S06] [S07] [S08] [S09] [S10]
- **VERIFIED FACT, high:** Cypress can also combine browser journeys and HTTP postcondition checks, with interactive local debugging and reporters. [S11] [S12] [S13] [S14]
- **VERIFIED FACT, medium:** browser-qa already advertises local Playwright-driven journeys, evidence reports and regression comparison; TestSprite advertises durable plain-language journeys and failure bundles. These project claims need hands-on verification, but narrow the assumed whitespace. [S17] [S18]
- **INFERENCE, medium:** The hardest integration tasks—safe fixtures, explicit business expectations, authorized read access, and credible evidence interpretation—remain app-specific. A wrapper could add setup and maintenance without removing them. [S09] [S10] [S12]
- **ASSUMPTION, low:** Target developers might prefer a copied Playwright recipe or small reporter over installing a new product; no user behavior evidence distinguishes these options. (Local `docs/product/decision.md`, §§6–8.)

## Gaps & Open Questions

- [NEEDS CLARIFICATION: Which firsthand reports come from the proposed 1–5-person SaaS teams, and what did those teams already try?]
- [NEEDS CLARIFICATION: How common and costly are first-project outcome failures versus save/retry, import, access-control or other journeys?]
- [NEEDS CLARIFICATION: Can target developers supply isolated fixtures and an authorized read API without the UserX team implementing them?]
- [NEEDS CLARIFICATION: Does a refreshed UI check alone provide enough useful value, or is API-backed verification required for adoption?]
- [NEEDS CLARIFICATION: Does a thin UserX prototype beat a fully featured Playwright baseline in total effort, defect detection, comprehension, and rerun behavior?]
- [NEEDS CLARIFICATION: Do developers want a standalone CLI, a Playwright fixture/reporter, or a documented recipe?]
- [NEEDS CLARIFICATION: What artifact retention/redaction policy makes local evidence safe and useful?]
- [NEEDS CLARIFICATION: Which exact library versions and platform combinations work together if implementation is later approved?]

## Sources

All external sources below were accessed **2026-11-14** through the GitHub connector. Each URL was sanitized (no credentials, signature query or fragment); parsed host is `github.com`; URL Trust Policy branch is **allowlisted**. Sources S01–S05 are reporter-authored issue accounts, not independent reproduction. Sources S06–S14 and S20–S25 are official maintainer documentation/README material. Sources S15–S19 are official project READMEs; feature claims were not run or benchmarked. No unrecognized official-doc host was fetched, despite approval to do so, because the same primary materials were available from the maintainers' GitHub repositories.

- **S01** — [Outline issue #12106](https://github.com/outline/outline/issues/12106) — host: `github.com`; policy: allowlisted; accessed: 2026-11-14.
- **S02** — [Outline issue #13464](https://github.com/outline/outline/issues/13464) — host: `github.com`; policy: allowlisted; accessed: 2026-11-14.
- **S03** — [Gutenberg issue #80741](https://github.com/WordPress/gutenberg/issues/80741) — host: `github.com`; policy: allowlisted; accessed: 2026-11-14.
- **S04** — [Cal.com issue #28397](https://github.com/calcom/cal.diy/issues/28397) — host: `github.com`; policy: allowlisted; accessed: 2026-11-14.
- **S05** — [Twenty issue #27788](https://github.com/twentyhq/twenty/issues/27788) — host: `github.com`; policy: allowlisted; accessed: 2026-11-14.
- **S06** — [Playwright README](https://github.com/microsoft/playwright/blob/main/README.md) — host: `github.com`; policy: allowlisted; accessed: 2026-11-14.
- **S07** — [Playwright UI Mode documentation](https://github.com/microsoft/playwright/blob/main/docs/src/test-ui-mode-js.md) — host: `github.com`; policy: allowlisted; accessed: 2026-11-14.
- **S08** — [Playwright Trace Viewer documentation](https://github.com/microsoft/playwright/blob/main/docs/src/trace-viewer-intro-js.md) — host: `github.com`; policy: allowlisted; accessed: 2026-11-14.
- **S09** — [Playwright API testing documentation](https://github.com/microsoft/playwright/blob/main/docs/src/api-testing-js.md) — host: `github.com`; policy: allowlisted; accessed: 2026-11-14.
- **S10** — [Playwright reporters and fixtures documentation](https://github.com/microsoft/playwright/blob/main/docs/src/test-reporters-js.md), [fixtures](https://github.com/microsoft/playwright/blob/main/docs/src/test-fixtures-js.md) — host: `github.com`; policy: allowlisted; accessed: 2026-11-14.
- **S11** — [Cypress E2E testing documentation](https://github.com/cypress-io/cypress-documentation/blob/main/docs/app/write-tests/testing-your-app.mdx) — host: `github.com`; policy: allowlisted; accessed: 2026-11-14.
- **S12** — [Cypress API testing documentation](https://github.com/cypress-io/cypress-documentation/blob/main/docs/app/write-tests/api-testing.mdx) — host: `github.com`; policy: allowlisted; accessed: 2026-11-14.
- **S13** — [Cypress open mode documentation](https://github.com/cypress-io/cypress-documentation/blob/main/docs/app/core-concepts/open-mode.mdx) — host: `github.com`; policy: allowlisted; accessed: 2026-11-14.
- **S14** — [Cypress reporters](https://github.com/cypress-io/cypress-documentation/blob/main/docs/app/run-tests/reporters.mdx), [screenshots and videos](https://github.com/cypress-io/cypress-documentation/blob/main/docs/app/run-tests/screenshots-and-videos.mdx) — host: `github.com`; policy: allowlisted; accessed: 2026-11-14.
- **S15** — [Browser Use README](https://github.com/browser-use/browser-use/blob/main/README.md) — host: `github.com`; policy: allowlisted; accessed: 2026-11-14.
- **S16** — [Stagehand README](https://github.com/browserbase/stagehand/blob/main/README.md) — host: `github.com`; policy: allowlisted; accessed: 2026-11-14.
- **S17** — [TestSprite CLI README](https://github.com/TestSprite/testsprite-cli/blob/main/README.md) — host: `github.com`; policy: allowlisted; accessed: 2026-11-14.
- **S18** — [browser-qa README](https://github.com/cskwork/browser-qa/blob/main/README.md) — host: `github.com`; policy: allowlisted; accessed: 2026-11-14.
- **S19** — [OpenUser README](https://github.com/manalkaff/openuser/blob/main/README.md) — host: `github.com`; policy: allowlisted; accessed: 2026-11-14.
- **S20** — [Node.js Release Working Group schedule](https://github.com/nodejs/Release/blob/main/README.md) — host: `github.com`; policy: allowlisted; accessed: 2026-11-14.
- **S21** — [Vite README](https://github.com/vitejs/vite/blob/main/README.md) — host: `github.com`; policy: allowlisted; accessed: 2026-11-14.
- **S22** — [Hono README](https://github.com/honojs/hono/blob/main/README.md) — host: `github.com`; policy: allowlisted; accessed: 2026-11-14.
- **S23** — [Zod README](https://github.com/colinhacks/zod/blob/main/README.md) — host: `github.com`; policy: allowlisted; accessed: 2026-11-14.
- **S24** — [Vitest README](https://github.com/vitest-dev/vitest/blob/main/README.md) — host: `github.com`; policy: allowlisted; accessed: 2026-11-14.
- **S25** — [pnpm README](https://github.com/pnpm/pnpm/blob/main/README.md) — host: `github.com`; policy: allowlisted; accessed: 2026-11-14.

[S01]: https://github.com/outline/outline/issues/12106
[S02]: https://github.com/outline/outline/issues/13464
[S03]: https://github.com/WordPress/gutenberg/issues/80741
[S04]: https://github.com/calcom/cal.diy/issues/28397
[S05]: https://github.com/twentyhq/twenty/issues/27788
[S06]: https://github.com/microsoft/playwright/blob/main/README.md
[S07]: https://github.com/microsoft/playwright/blob/main/docs/src/test-ui-mode-js.md
[S08]: https://github.com/microsoft/playwright/blob/main/docs/src/trace-viewer-intro-js.md
[S09]: https://github.com/microsoft/playwright/blob/main/docs/src/api-testing-js.md
[S10]: https://github.com/microsoft/playwright/blob/main/docs/src/test-reporters-js.md
[S11]: https://github.com/cypress-io/cypress-documentation/blob/main/docs/app/write-tests/testing-your-app.mdx
[S12]: https://github.com/cypress-io/cypress-documentation/blob/main/docs/app/write-tests/api-testing.mdx
[S13]: https://github.com/cypress-io/cypress-documentation/blob/main/docs/app/core-concepts/open-mode.mdx
[S14]: https://github.com/cypress-io/cypress-documentation/blob/main/docs/app/run-tests/reporters.mdx
[S15]: https://github.com/browser-use/browser-use/blob/main/README.md
[S16]: https://github.com/browserbase/stagehand/blob/main/README.md
[S17]: https://github.com/TestSprite/testsprite-cli/blob/main/README.md
[S18]: https://github.com/cskwork/browser-qa/blob/main/README.md
[S19]: https://github.com/manalkaff/openuser/blob/main/README.md
[S20]: https://github.com/nodejs/Release/blob/main/README.md
[S21]: https://github.com/vitejs/vite/blob/main/README.md
[S22]: https://github.com/honojs/hono/blob/main/README.md
[S23]: https://github.com/colinhacks/zod/blob/main/README.md
[S24]: https://github.com/vitest-dev/vitest/blob/main/README.md
[S25]: https://github.com/pnpm/pnpm/blob/main/README.md

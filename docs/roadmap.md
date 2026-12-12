# UserX execution roadmap

Audited 2026-11-21 against main `c154730` (PR #20 merged after PR #21). This is the direction document; [task.md](task.md) owns actionable work and progress. GitHub Issues own significant task discussion. No product GO, public release or measured helper advantage is implied by this plan. Phases 4 onward are conditional, not a committed feature backlog.

## Active standalone private pilot experiment

The standalone dashboard now supports configuration-driven onboarding, adaptive MCP sessions, human-approved single-write runs, and linked findings. The next milestone is a private Windows pilot focused on whether independent developers can install UserX, onboard an authorized application, and reproduce a useful finding. Track first-run usability, setup failures, evidence gaps, and comparison effort when measured. Three to five independent sessions are planned. Synthetic controls and founder runs inform engineering readiness. The [private pilot guide](private-pilot.md) defines the procedure and the [active tasks](task.md#private-mvp-pilot) track readiness.

## Bounded experiment after alpha.1

The maintainer authorized a private multi-source evidence experiment after the Trace founder run. It tests whether named required observations and redacted per-source diagnostics make a real storage contradiction easier to identify. The initial proof is Trace meeting deletion across the refreshed UI and six storage surfaces, with unchanged native Playwright and alpha.1 comparisons. The package remains local and experimental. See [UX-036–UX-038](task.md#ux-036) and [Issue #19](https://github.com/harshjohiya/userx/issues/19#issuecomment-7544312790).

Independent developer validation and comparative effort remain open under Issue #17. RiskLens stays blocked on the actual backend. Product scope remains **NEEDS CLARIFICATION**.

After accepting the multi-source change, the Trace benchmark exercised a small callback-based runner against partial observer failure. The next step is a second local workflow using real Playwright callbacks to check that deadline handling and diagnostics transfer without adding application-specific logic to UserX. [Workflow evidence](development.md#workflow-execution-experiment)

The private local CLI milestone is accepted. It runs registered workflows through the SDK and reports redacted JSON and stable exit codes. The reviewed revision passed 14 jobs across seven workflows, with Trace founder comparisons covering processing, deduplication, deletion, partial reads, a retained hash entry and a fresh recovery. [PR #34](https://github.com/harshjohiya/userx/pull/34)

The local dashboard is accepted for inspecting redacted CLI reports. It aligns sources only for the same workflow and a known matching contract revision. [PR #35](https://github.com/harshjohiya/userx/pull/35)

The maintainer authorized a private assisted-authoring experiment for one synthetic Trace workflow. It covers read-only discovery, a structured draft, human approval and execution with developer-supplied observers. The comparison is with deterministic drafting and manual Playwright. Independent usefulness and the broader product decision remain open. [UX-041](task.md#ux-041)

The maintainer authorized one private unified-product experiment using the same Trace fixture, planner, CLI report and decision SDK. It adds a loopback execution service and dashboard authoring to test the complete founder workflow. Independent usefulness, the product decision and publication remain separate gates. [UX-042](task.md#ux-042)

The founder accepted the bounded Trace workflow after four manual dashboard runs. The next private experiment tests whether a trusted registry and persistent workspace support a second real application. Product validation and publication gates remain open. [UX-043](task.md#ux-043)

## 1. Vision and scope

Help developers verify that important SaaS user journeys produce their intended business outcomes, with inspectable evidence and repeatable checks. Start with solo developers and small teams already using Playwright, authorized local/staging access and synthetic fixtures.

The first practical job is sign in -> create project -> create one task -> refresh -> read actual UI and separately authorized saved state -> compare count, title, owner and project -> diagnose -> correct -> rerun. A toast or successful create response is insufficient. Proposal creation duplicated after a lost response and app-owned retry is a separate future control, not the first benchmark.

Verified capabilities are deterministic classification and controlled defect detection in bounded experiments. Independent adaptation effort, diagnostic benefit, recurring demand and willingness to maintain a dependency are unknown. The repository and its root package remain private. The outcome-core implementation and approved package materials use MIT. An eventual public release requires explicit security and publication approval.

Alternatives: **C**, strong native Playwright assertions, fixtures, API reads and reports, is the comparison baseline and a valid final product direction (recipe). **B**, the narrow helper, may standardize safe verdicts but adds integration/maintenance costs. **A**, standalone CLI/dashboard, has no demonstrated need. Existing browser/fault tools and general test automation are recorded in the [research index](research/evidence-index.md); this audit did not revalidate their current market capabilities. Public anecdotes motivate investigation, not demand estimates.

Non-goals: synthetic users as market evidence, arbitrary production access, mandatory AI, a new browser runner, broad scenario DSL, dashboard/control plane, remote workers, queues, mandatory server/database or paid service. Optimize for one safe outcome check and correct interpretation.

## 2. Current project state

| Component | Status | Evidence | Remaining work |
| --- | --- | --- | --- |
| Discovery and competitor assessment | Historical; NEEDS CLARIFICATION | [Assessment](../.specify/assessments/journey-outcome-evidence/decision.md), merged PR #3 | Real firsthand evidence; no Spec Kit rerun |
| Public developer research | Secondary research only | [Brief](validation/userx-public-research-brief.md), PR #10 | Do not convert 21 observations into participants |
| Native synthetic baseline | Implemented | [Results](validation/playwright-baseline-results.md), PR #4 | Preserve six-case evidence gate |
| Task-shaped helper and B/C comparison | Implemented research | [Results](validation/outcome-helper-vs-native-results.md), PR #11 | Preserve provenance; no claimed time savings |
| Vikunja API/browser adaptation | Implemented research; external Docker/SQLite app | [Pilot](validation/real-app-vikunja-pilot.md), PR #14 | Fresh verification on corrected revision |
| Missing/duplicate saved-task controls | Implemented intentional mutations | [Results](validation/vikunja-controlled-faults-results.md), PR #15 | Never describe as discovered upstream defects |
| Integration burden audit | Implemented static inventory | [Audit](validation/vikunja-integration-burden-audit.md), PR #16 | LOC and runtime are not developer minutes |
| Participant kit | Prepared, unfinished participant specs | [Kit](../studies/vikunja-cb/README.md), PR #18 | Freeze helper revision, authorize access, run real sessions |
| Human measurement ledger | Header only | [CSV](validation/pilot-measurements.csv), Issue #17 | Two consented initial sessions, no fabricated rows |
| Generic outcome core | Merged experimental implementation | [Source](../packages/outcome-core/src/index.ts), [PR #20](https://github.com/harshjohiya/userx/pull/20), merge c154730 | Exact UI adapter regression; contract/transport review |
| Core tests and browser example | Implemented, incomplete coverage | [Unit tests](../packages/outcome-core/src/index.test.mjs), [comparison](../tests/outcome-core/compare.spec.ts), [core CI](../.github/workflows/outcome-core.yml) | Existing four browser modes omit exact-title mutation; fresh comprehensive checks |
| Canonical docs | PRs #21 and #24 merged | README and docs | UX-004 aligns active instructions with the merged alpha |
| Release readiness | Not ready | No license or published package; private repository | API/support/security/license/distribution decisions |

Prior reports link their actual CI runs. Their historical success is not a claim that checks ran during this planning audit. Issues #12/#17/#19 remain open and contain stale draft/Spec Kit wording; merged code takes precedence. No GitHub issue state was changed here.

## 3. Proposed smallest useful MVP

**Proposal, contingent on M3:** a source-first/private helper that fits an existing Playwright test. The developer retains browser steps, fixtures and authorized reads. They supply expected count/scalar fields, actual refreshed UI rows, scoped saved rows and honest source status. They receive deterministic verdict, reason, source and safe MATCH/MISMATCH/UNKNOWN checks. No new runner or service.

M1 verified the pinned TypeScript source import in an independent consumer. The maintainer authorized a reversible private tarball experiment in parallel with M2. The experiment covers local installation and compatibility using the existing core. The M3 product decision, formal M4 scope and acceptance, and M5 release approvals still govern delivery.

PASS requires required valid observations to match. Valid saved contradictions yield FAIL even with missing UI. Unknown required saved evidence yields INCONCLUSIVE, even if UI contradicts the expectation. UNTESTED is a separate journey state, never an extra verdict. Browser/fixture/transport errors must not masquerade as business failures; adapters must map expected observer errors and preserve unexpected runner failures.

The caller must establish authorization, tenant/project/marker scope, completeness, refresh and freshness. Flags are attestations, not independent proof. No raw credentials, record values or supplied field names belong in safe result output. A saved read proves only bounded API-visible evidence, not universal database durability.

The first-value milestone is an independent developer completing a valid check, explaining the evidence correctly and rerunning after a real fix with fresh fixtures. It is not achieved. Compared with doing nothing, this exposes silent wrong/duplicate/missing outcomes; compared with native Playwright, incremental benefit is only a hypothesis. A competent C recipe must receive equivalent observers, fixtures and diagnostic material.

## 4. Architecture and technical boundaries

Verified dependencies: Node >=24 (CI 24.12.0), TypeScript 5.9.3, @playwright/test 1.65.1, @types/node 24.10.1, npm lockfile, Chromium and GitHub Actions. Docker and SQLite belong to the external Vikunja 2.8.0 environment, not UserX service infrastructure. Tests use node:test, not Vitest. No new dependency is needed for the next task.

| Boundary | State | Responsibility / next justified step |
| --- | --- | --- |
| Outcome core | Implemented | Pure framework-independent scalar/count classifier and safe result types; harden demonstrated gaps before expanding API |
| Playwright integration | Experimental example, planned correction | Capture exact actual observations once; no expected-value synthesis |
| Browser execution | Implemented via Playwright | Keep runner, lifecycle, locators and waiting with Playwright |
| Authorized observers | App-specific implementations | Caller authenticates, scopes and handles errors; generic observer framework not justified |
| Evidence validation | Implemented shape checks | Does not establish provenance/freshness; caller guards need explicit examples |
| Result formatting | Implemented codes/checks | Minimal safe explanation/attachment only if developer comprehension needs it |
| Local reports | Existing Playwright reports | Custom viewer conditional on observed diagnostic friction |
| Configuration | TypeScript objects | Verify exported types; no DSL or new schema dependency planned |
| Fixtures | Existing toy/Vikunja research code | Fresh synthetic identities/markers, bounded cleanup; do not share production data |
| Security/privacy | Core redacted output, caller obligations | Verify full adapter/artifact path; pure-core safety does not make traces safe |
| CLI/dashboard/cloud/AI | Not justified now | Require separate demand/cost/security gate |

Generic core, task-shaped research helper and study copy are deliberately separate evidence versions. Do not deduplicate them silently. A study migration is an explicit protocol change, not proof of compatibility.

## 5. Phases and milestone contracts

Each milestone exit requires linked evidence and human review, not merely passing CI. Task estimates are relative engineering estimates in task.md; recruitment/review waiting has no promised schedule. None of M0-M7 is claimed complete by this planning change.

### M0 / Phase 0 - Repository baseline and correctness

- **Objective/user value:** prevent misleading confidence before developers copy the example.
- **Deliverables/tasks:** [UX-001](task.md#ux-001)-[UX-006](task.md#ux-006): actual UI evidence, observer failures, boundary tests, documentation reconciliation, complete baseline verification and implementation provenance.
- **Dependencies:** existing merged PR #20; Docker-capable runner for real-app validation.
- **Acceptance/tests:** exact suffix/wrong-title controls fail for both arms while good data passes; 401/malformed/unavailable reads never pass; core tests plus original synthetic/Vikunja gates retain expected matrices.
- **Exit:** all six deliverables accepted, baseline evidence tied to corrected revision and no unresolved false-PASS defect.
- **Risk:** current `hasText` substring match followed by `titleCount === count ? title : null` hides actual title differences. Missing UI-title regression is a confirmed source gap, not an executed defect experiment in this audit.

### M1 / Phase 1 - Developer integration readiness

- **Objective/user value:** one reproducible private source-import preview inside existing Playwright.
- **Deliverables/tasks:** [UX-007](task.md#ux-007)-[UX-012](task.md#ux-012): consumer import, typed authoring, scope/freshness safeguards, verdict handling, privacy and clean setup.
- **Dependencies:** M0; no public package required.
- **Acceptance/tests:** independent consumer compiles using documented imports; good/bad/unknown cases behave correctly; no raw secrets in safe output; scoped/stale evidence controls covered.
- **Exit:** clean setup reproduction and maintainer security/API review, with limitations documented. This is technical preview readiness, not observed user success.
- **Risk:** adapter work may dominate and erase helper value; safe result codes may be too sparse for diagnosis.

### M2 / Phase 2 - Real developer validation

- **Objective/user value:** determine whether B improves actual work rather than just code appearance.
- **Deliverables/tasks:** [UX-013](task.md#ux-013)-[UX-019](task.md#ux-019): chosen study version, sanitized kit, authorized consent/access, rehearsal, two real sessions, optional expansion and total-effort comparison.
- **Dependencies:** M1 for generic-core sessions, frozen arm, private distribution permission and willing developers. Protocol/version decision can proceed earlier.
- **Acceptance/tests:** counterbalanced C/B order; actual minutes for install/environment/fixtures/observer/authoring/diagnosis/fix-rerun; assistance and waiting separate; known bad/unknown controls correctly interpreted; record preferred solution, negative feedback, noncompletion and uncertainty.
- **Exit:** reviewer accepts de-identified observations for initial two sessions and an explicit expand/refine/stop decision, with comparison traceable to real records. No inference from CI timings or source lines.
- **Risk:** unavailable recruitment or observer access blocks evidence, not grounds to simulate participants.

### M3 / Phase 3 - Explicit product decision

- **Objective/user value:** choose the smallest useful form and stop spending on unsupported scope.
- **Deliverables/tasks:** [UX-020](task.md#ux-020)-[UX-021](task.md#ux-021): human decision in Issue #12 and bounded follow-up scope.
- **Dependencies:** M2 evidence, correctness and safety review.
- **Acceptance/review:** apply the gates below; consider helper, native recipe, further clarification, stop/pivot or separately scoped broader research. Two participants are a signal, not market validation.
- **Exit:** maintainer decision with rationale, counterevidence, limits and explicitly activated tasks.
- **Risk:** sunk-cost bias or equating technical feasibility with demand.

### M4 / Phase 4 - Minimal developer-facing alpha (conditional)

- **Objective/user value:** independently install/use the chosen solution and verify a real correction.
- **Deliverables/tasks:** [UX-022](task.md#ux-022)-[UX-026](task.md#ux-026): either private helper artifact and only demonstrated integration/reporting improvements, or native recipe. These are alternative paths; do not build both by default.
- **Dependencies:** M3 selected form and scope; extra convenience/reporting requires observed need.
- **Acceptance/tests:** clean consumer installation, good/bad/unknown evidence semantics, no secret leakage, independent diagnosis and fresh-fixture fix/rerun. Run core/example tests for helper, baseline/checker for recipe.
- **Exit:** accepted narrow alpha or recipe with real first-value evidence. UX-023 and UX-024 may each be explicitly waived if the core and existing reports suffice; mark waived proposals Deferred, not Done.
- **Risk:** packaging or optional formatting becomes a substitute for observing usefulness.

### M5 / Phase 5 - Open-source release readiness (conditional)

- **Objective/user value:** safe, legal and reproducible adoption with honest support promises.
- **Deliverables/tasks:** [UX-027](task.md#ux-027)-[UX-032](task.md#ux-032): license/dependency review, API versioning and tested support matrix, privacy/security/disclosure review, onboarding/contribution path, approval-gated automation, explicit publication decision.
- **Dependencies:** selected alpha/recipe; owner license and visibility authorization. License research can happen earlier, publication cannot.
- **Acceptance/tests:** reproducible artifact/clean install, reviewed contents/history, documented supported Node/platforms backed by CI, versioning/breaking-change policy and minimal example. No registry package name invented here.
- **Exit:** human authorizes release and visibility separately; released artifact/source verified afterward. No automatic public repository change.
- **Risk:** leaking historical traces/participant data, incompatible license or unsupported platform claims.

### M6 / Phase 6 - Community feedback and iteration (conditional)

- **Objective/user value:** fix real adoption blockers and maintain compatibility.
- **Deliverables/tasks:** [UX-033](task.md#ux-033)-[UX-034](task.md#ux-034): reproducible feedback triage and bounded compatibility/dependency updates.
- **Dependencies:** M5 and actual users.
- **Acceptance/tests:** selected bug has sanitized reproduction and regression test; updates pass declared support and preserved research checks; contributions use small reviewed PRs.
- **Exit:** first feedback cycle resolved with user confirmation or explicit unresolved blocker; maintenance then repeats as evidence requires.
- **Risk:** requests inflate scope; prioritize demonstrated severity and frequency over feature count.

### M7 / Phase 7 - Potential SaaS expansion (not committed)

- **Objective/user value:** explore one recurring unmet collaboration/operation need only after local value exists.
- **Deliverable/task:** [UX-035](task.md#ux-035), a short issue decision, not a platform implementation.
- **Dependencies:** repeated real demand, local alternative comparison, operating cost/privacy review and new scope approval.
- **Acceptance/review:** name requester job, recurrence, cheaper alternative, willingness to adopt, data boundary and stop criterion.
- **Exit:** one bounded spike approved or remain deferred; no speculative delivery dates.
- **Risk:** cloud complexity undermines free local core.

| Possible capability | Evidence required before any build |
| --- | --- |
| Shared results / hosted reports | Multiple teams repeatedly cannot share sanitized local artifacts effectively; access/retention needs known |
| Team collaboration / organization accounts | Repeated authorized multi-person review with concrete roles/permissions unmet by GitHub |
| Test history | Users repeatedly compare runs manually and existing CI artifacts are insufficient |
| Scheduled execution | Recurring missed checks with existing CI scheduling demonstrably inadequate |
| Dashboard | Observed reviewer/authoring workflow cannot be served by Playwright reports or a small local view |
| AI-assisted exploration | Repeated bounded drafting/exploration need, evaluated against deterministic/manual alternatives; opt-in costs/privacy, never AI verdicts |

## 6. Dependencies and critical path

**Technical:** UX-001 -> UX-002 -> UX-003 -> UX-004 -> UX-005 -> UX-007/008/009 -> UX-010/011 -> UX-012. UX-006 can run alongside corrections; UX-007 and UX-009 require both UX-005 and UX-006, and UX-013 follows UX-006. First useful private preview exits M1, but first independently demonstrated value requires M2 or M4 observation.

**Product:** M1 plus UX-013/014/015/016 -> two real sessions -> evidence comparison -> M3. No participant pipeline is automatically authorized by writing this roadmap. If choosing old B for the first study, record that it does not validate generic-core integration.

**Security/release:** source preview is private; distribution, license and publication have separate approvals. M3 -> chosen M4 path -> M5 -> M6. Independent license due diligence and study preparation can overlap engineering, but publication cannot bypass security or product decisions.

**Optional:** formatting, CLI, dashboard, hosting and AI are off the critical path. No server/database/queue allocation is justified. Source/history research remains intact; frozen baselines must not be rewritten to make new code appear better.

## 7. Decision gates

- **Correctness gate:** zero accepted false PASS in declared negative/unknown controls, including exact UI title and invalid observer; unexpected execution errors remain visible. Any false PASS blocks preview until diagnosed and fixed.
- **Study gate:** consent, permission, same scoped contract/observer support, disclosed assistance, frozen versions and real timings. Unsafe or unavailable reads mean blocked/INCONCLUSIVE, not hidden exclusions.
- **Proposed helper GO gate:** both initial developers independently interpret outcomes and perform a fresh-fixture correction/rerun; repeated observable reduction in total work or improved correct diagnosis without correctness regression, counting shared infrastructure and added helper cost. Expand evidence if results are mixed; predeclare any numerical threshold before further sessions rather than choosing it after seeing results. Human review still required.
- **Native/no-go gate:** C ties or wins total effort and comprehension, helper adds no recurring benefit, or repeated integration/trust barriers cannot be resolved safely -> prefer recipe, refine, stop or pivot. No demand claim from two sessions.
- **Scope gate:** CLI/dashboard may not be activated from historical PRD promises. Every new component needs a demonstrated job and simpler-alternative review.
- **Release gate:** owner-approved license, reviewed artifact/history/security, supported matrix and explicit distribution/visibility approval before public release.

## 8. Practical risk register

Likelihood ratings are planning judgments, not measured probabilities.

| Risk | Impact | Likelihood | Mitigation | Stop/change trigger |
| --- | --- | --- | --- | --- |
| Expected values substituted for actual UI | False confidence | Confirmed source gap | UX-001 exact observations/regression | Any false PASS blocks preview |
| Transport exception masks outcome | Misleading or unusable result | High | UX-002 explicit statuses and tests | Required reads cannot be obtained safely |
| Caller flags mistaken for provenance | Unauthorized/stale evidence passes | High | Scope/freshness examples and review | Cannot establish valid observation boundary |
| Helper adds no benefit over C | Wasted maintenance | Unknown | Total-effort real sessions | C ties/wins without diagnostic benefit |
| Old/generic B mixed in study | Invalid conclusions | High | Freeze version and cohort | Incomparable sessions cannot support aggregate claim |
| No willing participants | Decision stalls | Unknown | Start with two, honest blocked status | No real evidence: no efficiency/GO claim |
| Traces or release history leak data | Security/privacy harm | Medium | Review capture, outputs and artifact/history | Any unresolved sensitive disclosure blocks release |
| Path-filtered CI skips needed controls | Regressions missed | Medium | Same-head gate review | Required checks absent: milestone not complete |
| Stale docs/issues contradict main | Wrong task selection | Confirmed | UX-004 and issue evidence updates | Source/commands diverge from instructions |
| Premature service/dependency growth | Unsustainable solo maintenance | High if ungated | Demand gates and local-first alternative | No repeated job: defer component |
| License/platform uncertainty | Unsafe release promises | Confirmed unresolved | M5 review and tested support | No approval or unsupported install: no release |

## 9. Next 5 development tasks

1. [UX-001](task.md#ux-001): capture real exact UI titles/markers and expose suffix corruption in both arms.
2. [UX-002](task.md#ux-002): normalize unavailable, unauthorized and malformed observer responses without guessing evidence.
3. [UX-003](task.md#ux-003): close targeted generic contract/test boundary gaps before expanding the API.
4. [UX-004](task.md#ux-004): align active docs with merged core and repaired evidence behavior; retire stale Spec Kit execution guidance.
5. [UX-005](task.md#ux-005): verify core plus preserved synthetic/Vikunja controls on the corrected head; record real environmental blockers.

Execution process: Problem -> Roadmap -> Task -> Small Code Change -> Tests -> Pull Request -> Review -> Merge -> Feedback. No mandatory Spec Kit stages, generated feature artifacts or additional planning system. Update milestone status only after evidence and human acceptance.

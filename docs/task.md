# UserX task tracker

## Private MVP pilot

| Task | Status | Acceptance evidence |
| --- | --- | --- |
| UX-044 Windows clean-start and guided first run | In Progress | Reproduce setup and recovery from a clean checkout. |
| UX-045 Session UX and export | In Progress | Verify linked findings, reproduction steps, independent evidence, and redacted Markdown and JSON export. |
| UX-046 Unfamiliar application checks | In Progress | Repeat the pinned Todo control and use the same generic workflow for an unmodified Notes app. Record limits and measured effort. |
| UX-047 Independent pilot | Blocked | Owner approval of recipients and distribution route, then participant consent. Follow the [pilot protocol](private-pilot.md#independent-pilot-protocol). |

## CURRENT FOCUS

- Current phase: Phase 1 - private Playwright developer integration.
- Overall state: NEEDS CLARIFICATION for product value. No released package.
- M0 complete. [PR #26](https://github.com/harshjohiya/userx/pull/26) merged at `80541f4` with verified head `ac83e40` and UX-006 commit `a54c126`. Its four [GitHub checks](https://github.com/harshjohiya/userx/pull/26/checks) passed, including both Docker-based Vikunja gates.
- M1 complete. [PR #27](https://github.com/harshjohiya/userx/pull/27) merged as `8a7d95e890616453c7cd9d129a65edcdfa4d9bdc`. Both [M1 checks](https://github.com/harshjohiya/userx/actions/runs/47668301004) passed on `f315507`. See the [independent consumer](../examples/developer-preview/README.md) for setup.
- Local M1 verification passed 48 core unit tests, 17 core example and observer controls, 16 independent consumer tests, and six compile-time negative controls. The wrong-owner save defect produced `FAIL / READ_FIELD_MISMATCH`; a fresh rerun passed after correcting the save code. Checked 15 redacted decision attachments.
- Active milestone: M2. The frozen `generic-core-cb-v1` kit and technical rehearsal are accepted engineering from [PR #28](https://github.com/harshjohiya/userx/pull/28). The [restricted evaluation policy](https://github.com/harshjohiya/userx/issues/17#issuecomment-7510280194) is approved. Confirm individual recipients and delivery channel before distribution, then obtain consent and run the two sessions.
- In parallel, the private packaging experiment merged in [PR #29](https://github.com/harshjohiya/userx/pull/29) at `be3c287ce3949b76098027cc0a53d3029f10261c`. All seven jobs passed on `705e300`. Formal UX-022 and M3/M4 acceptance still depend on the product decision.
- Release-readiness engineering merged in [PR #30](https://github.com/harshjohiya/userx/pull/30) at `f459457170834f4218d87634899e08c5a5c6a8f8`. All eight checks passed on `46b705f`, including four platform/runtime combinations for the unchanged private `0.1.0-alpha.0` archive. Formal UX-027 through UX-031 acceptance and release authorization are pending.
- The maintainer confirmed contribution rights and approved MIT for the outcome-core implementation and distributable materials in the private `0.1.0-alpha.1` candidate. The scope of that approval is recorded in the [release review](development.md#preliminary-release-review).
- The accepted alpha.1 remains frozen. The maintainer approved a bounded private multi-source experiment based on Trace founder evidence via [Issue #19](https://github.com/harshjohiya/userx/issues/19#issuecomment-7544312790). Track it under UX-036–UX-038.

## Tracking rules

[Roadmap](roadmap.md) owns direction and gates; this file owns stable task IDs and progress; GitHub Issues own significant task discussion and acceptance evidence. Existing umbrella issues: [#19 core](https://github.com/harshjohiya/userx/issues/19), [#17 study](https://github.com/harshjohiya/userx/issues/17), [#12 product/release gate](https://github.com/harshjohiya/userx/issues/12). Their old draft-PR/Spec Kit wording is historical, not current execution authority.

Status: **Todo** = ready; **In Progress** = selected, including awaiting review; **Blocked** = named prerequisite outstanding; **Deferred** = conditional and not authorized; **Done** = accepted evidence plus human-reviewed merge/decision. P0 blocks correctness/safety/decision; P1 enables next milestone; P2 optional improvement. Priority never overrides dependencies. Small/Medium/Large are relative effort estimates, not dates (roughly focused change / several focused sessions / coordination-heavy work); participant waiting is not estimated engineering time.

Read AGENTS.md, the roadmap, this tracker and relevant source. Link ready work to a bounded issue and group related tasks in a focused PR. Verify acceptance and review the diff for correctness and privacy. Keep In Progress until human review and merge. Then link evidence, update milestone exits and choose the next ready task. Spec Kit files remain historical.

## Multi-source founder experiment

| Task | Status | Acceptance evidence |
| --- | --- | --- |
| <a id="ux-036"></a>UX-036 Add a pure multi-source classifier | Done | Reviewed head `4bd0a2c` passed checks and merged as `17871c4`. Separate declarations and redacted diagnoses preserve the frozen single-source API. [PR #32](https://github.com/harshjohiya/userx/pull/32) |
| <a id="ux-037"></a>UX-037 Verify storage diagnostics in Trace | Done | Six founder cases agreed across native, alpha.1 and alpha.2. The hash-registry fault identified `source-7`, and all seven assessments matched after the fresh rerun. [Founder evidence](development.md#trace-founder-evaluation) |
| <a id="ux-038"></a>UX-038 Prepare the private alpha.2 package | Done | Four compatibility lanes matched SHA-256 `27347545f341b723e24418c3a16174cbad11d9d5a6db0ae902599160414e6189`. The accepted alpha.1 digest was verified after merge. [Package CI](https://github.com/harshjohiya/userx/actions/runs/48258293042) |
| <a id="ux-039"></a>UX-039 Run registered workflows with a local CLI | Done | Reviewed head `5172d62` passed all 14 CI jobs and merged as `589a47c`. Windows, Linux and macOS terminal tests passed. Six Trace CLI cases agreed with native Playwright and direct SDK. [PR #34](https://github.com/harshjohiya/userx/pull/34) |
| <a id="ux-040"></a>UX-040 Inspect redacted reports in a local dashboard | Done | Reviewed head `0efee77` passed the dashboard and CLI workflows and merged as `ea3c65b`. The final review covered contradictory reports, revision-scoped comparisons and local source labels. [PR #35](https://github.com/harshjohiya/userx/pull/35) |
| <a id="ux-041"></a>UX-041 Draft and approve one real workflow from a synthetic objective | Done | Reviewed submit and approval hardening at `042f16c` passed seven CI workflows. The amended Trace baseline passed. [PR #36](https://github.com/harshjohiya/userx/pull/36) merged as `a2b48d3`. |
| <a id="ux-042"></a>UX-042 Run the complete Trace founder workflow in the unified local app | Done | PR #37 merged as `1a84f03`. The founder personally reported four expected Trace results. [Manual acceptance](../apps/local-dashboard/README.md#trace-manual-founder-acceptance) |
| <a id="ux-043"></a>UX-043 Register and reopen a second local application | In Progress | Private generalization experiment. The registry, project workspace and Vikunja fixture are scoped separately from the frozen developer study. [Local onboarding](../apps/local-dashboard/README.md#general-application-onboarding) |

## Phase 0 / M0

<a id="ux-001"></a>
### UX-001 - Capture exact refreshed UI evidence

- **Task ID:** UX-001
- **Status:** Done
- **Priority:** P0
- **Milestone:** M0
- **Type:** Bug
- **Goal:** Capture exact refreshed UI evidence so the next milestone has trustworthy evidence.
- **Description:** Read actual row text and marker once for both arms; remove expected-title reconstruction and substring acceptance.
- **Relevant files:** tests/outcome-core/compare.spec.ts
- **Dependencies:** none. **Readiness:** Accepted in [PR #26](https://github.com/harshjohiya/userx/pull/26), merge `80541f4`.
- **Acceptance criteria:** A correct title passes; expected title plus suffix and a different title fail in both arms with unchanged valid saved state.
- **Verification:** npm run typecheck:outcome-core; npm run test:outcome-core; npm run example:outcome-core.
- **Deliverable:** One focused reviewed PR with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Medium (estimate).
- **GitHub reference:** [Issue #19](https://github.com/harshjohiya/userx/issues/19) (umbrella; link focused issue/PR when selected).

- [x] Complete the described bounded work and record acceptance evidence.
- [x] Run the specified verification; record failures and external blockers honestly.
- [x] Obtain human review and merge/decision evidence before marking Done.

<a id="ux-002"></a>
### UX-002 - Normalize observer transport failures

- **Task ID:** UX-002
- **Status:** Done
- **Priority:** P0
- **Milestone:** M0
- **Type:** Bug
- **Goal:** Normalize observer transport failures so the next milestone has trustworthy evidence.
- **Description:** Handle request rejection, non-JSON bodies, 401/403, 503 and malformed records without guessed observations.
- **Relevant files:** tests/outcome-core/compare.spec.ts
- **Dependencies:** UX-001. **Readiness:** Accepted in [PR #26](https://github.com/harshjohiya/userx/pull/26), merge `80541f4`.
- **Acceptance criteria:** 401/403 is unauthorized, 503/network failure unavailable, invalid payload malformed; none passes; unexpected execution errors remain distinct.
- **Verification:** npm run typecheck:outcome-core; npm run example:outcome-core.
- **Deliverable:** One focused reviewed PR with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Medium (estimate).
- **GitHub reference:** [Issue #19](https://github.com/harshjohiya/userx/issues/19) (umbrella; link focused issue/PR when selected).

- [x] Complete the described bounded work and record acceptance evidence.
- [x] Run the specified verification; record failures and external blockers honestly.
- [x] Obtain human review and merge/decision evidence before marking Done.

<a id="ux-003"></a>
### UX-003 - Cover generic contract boundary cases

- **Task ID:** UX-003
- **Status:** Done
- **Priority:** P0
- **Milestone:** M0
- **Type:** Testing
- **Goal:** Cover generic contract boundary cases so the next milestone has trustworthy evidence.
- **Description:** Add focused cases for exact UI title, nonfinite scalars, invalid counts, multiple rows and malformed shapes; fix only demonstrated defects.
- **Relevant files:** packages/outcome-core/src/index.test.mjs; packages/outcome-core/src/index.ts
- **Dependencies:** UX-002. **Readiness:** Accepted in [PR #26](https://github.com/harshjohiya/userx/pull/26), merge `80541f4`.
- **Acceptance criteria:** Known-invalid inputs never PASS; valid saved contradiction remains FAIL with unknown UI; identical inputs yield identical safe outputs.
- **Verification:** npm run typecheck:outcome-core; npm run test:outcome-core.
- **Deliverable:** One focused reviewed PR with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Medium (estimate).
- **GitHub reference:** [Issue #19](https://github.com/harshjohiya/userx/issues/19) (umbrella; link focused issue/PR when selected).

- [x] Complete the described bounded work and record acceptance evidence.
- [x] Run the specified verification; record failures and external blockers honestly.
- [x] Obtain human review and merge/decision evidence before marking Done.

<a id="ux-004"></a>
### UX-004 - Reconcile merged-core documentation

- **Task ID:** UX-004
- **Status:** Done
- **Priority:** P0
- **Milestone:** M0
- **Type:** Documentation
- **Goal:** Reconcile merged-core documentation so the next milestone has trustworthy evidence.
- **Description:** Replace stale draft/unmerged claims, repair escaped code fences in core README and distinguish generic versus research APIs; record discontinued Spec Kit execution.
- **Relevant files:** AGENTS.md; docs/architecture.md; docs/user-workflows.md; packages/outcome-core/README.md
- **Dependencies:** UX-003. **Readiness:** Accepted in [PR #26](https://github.com/harshjohiya/userx/pull/26), merge `80541f4`.
- **Acceptance criteria:** No active doc calls PR #20 unmerged; API sample imports existing source and Markdown fences render; historical artifacts unchanged.
- **Verification:** Review against source and package.json; local Markdown link check.
- **Deliverable:** One focused reviewed PR with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Small (estimate).
- **GitHub reference:** [Issue #19](https://github.com/harshjohiya/userx/issues/19) (umbrella; link focused issue/PR when selected).

- [x] Complete the described bounded work and record acceptance evidence.
- [x] Run the specified verification; record failures and external blockers honestly.
- [x] Obtain human review and merge/decision evidence before marking Done.

<a id="ux-005"></a>
### UX-005 - Verify complete preserved baseline on corrected head

- **Task ID:** UX-005
- **Status:** Done
- **Priority:** P0
- **Milestone:** M0
- **Type:** Testing
- **Goal:** Verify complete preserved baseline on corrected head so the next milestone has trustworthy evidence.
- **Description:** Run core, old synthetic and Vikunja gates on same corrected commit; inspect path filters and record skipped checks explicitly.
- **Relevant files:** .github/workflows/outcome-core.yml; .github/workflows/playwright-baseline.yml; .github/workflows/real-app-vikunja.yml
- **Dependencies:** UX-004; Docker-capable runner. **Readiness:** Accepted in [PR #26](https://github.com/harshjohiya/userx/pull/26), merge `80541f4`.
- **Acceptance criteria:** All expected matrices and privacy tests verified on one revision; seeded native failures remain failures; no unexecuted job reported green.
- **Verification:** npm run typecheck; npm run typecheck:helper; npm run typecheck:vikunja; npm run typecheck:outcome-core; npm run test:outcome-core; npm run example:outcome-core; npm run test:helper-unit; npm run compare:outcome; npm run test:checker; npm run validate:vikunja; npm run validate:vikunja:faults.
- **Deliverable:** One focused reviewed PR with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Medium (estimate).
- **GitHub reference:** [Issue #19](https://github.com/harshjohiya/userx/issues/19) (umbrella; link focused issue/PR when selected).

- [x] Complete the described bounded work and record acceptance evidence.
- [x] Run the specified verification; record failures and external blockers honestly.
- [x] Obtain human review and merge/decision evidence before marking Done.

<a id="ux-006"></a>
### UX-006 - Record research implementation boundaries

- **Task ID:** UX-006
- **Status:** Done
- **Priority:** P1
- **Milestone:** M0
- **Type:** Engineering
- **Goal:** Record research implementation boundaries so the next milestone has trustworthy evidence.
- **Description:** Document which consumers use each classifier and retain frozen research controls; do not deduplicate benchmark implementations.
- **Relevant files:** experiments/outcome-helper/classify-outcome.ts; studies/vikunja-cb/helper/classify-outcome.ts; packages/outcome-core/src/index.ts
- **Dependencies:** none. **Readiness:** Accepted in [PR #26](https://github.com/harshjohiya/userx/pull/26), merge `80541f4`.
- **Acceptance criteria:** Every consumer is mapped; any future migration requires separate parity evidence; source audit and export retain their meaning.
- **Verification:** npm run audit:vikunja:integration; node scripts/export-vikunja-study-kit.mjs.
- **Deliverable:** One focused reviewed PR with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Small (estimate).
- **GitHub reference:** [Issue #19](https://github.com/harshjohiya/userx/issues/19) (umbrella; link focused issue/PR when selected).

- [x] Complete the described bounded work and record acceptance evidence.
- [x] Run the specified verification; record failures and external blockers honestly.
- [x] Obtain human review and merge/decision evidence before marking Done.

## Phase 1 / M1

<a id="ux-007"></a>
### UX-007 - Verify source import in an existing Playwright project

- **Task ID:** UX-007
- **Status:** Done
- **Priority:** P1
- **Milestone:** M1
- **Type:** Engineering
- **Goal:** Verify source import in an existing Playwright project so the next milestone has trustworthy evidence.
- **Description:** Use a disposable separate consumer with pinned existing toolchain; establish one documented private source-import route without publishing.
- **Relevant files:** packages/outcome-core/src/index.ts; packages/outcome-core/README.md
- **Dependencies:** UX-005; UX-006 (M0 complete). **Readiness:** Accepted in [PR #27](https://github.com/harshjohiya/userx/pull/27), merge `8a7d95e`.
- **Acceptance criteria:** Consumer compiles and runs good/bad/unknown outcomes without hidden monorepo paths or undocumented environment variables.
- **Verification:** npm run typecheck:outcome-core; npm run test:outcome-core; recorded consumer commands.
- **Deliverable:** One focused reviewed PR with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Medium (estimate).
- **GitHub reference:** [Issue #19](https://github.com/harshjohiya/userx/issues/19) (umbrella; link focused issue/PR when selected).

- [x] Complete the described bounded work and record acceptance evidence.
- [x] Run the specified verification; record failures and external blockers honestly.
- [x] Obtain human review and merge/decision evidence before marking Done.

<a id="ux-008"></a>
### UX-008 - Check typed authoring ergonomics

- **Task ID:** UX-008
- **Status:** Done
- **Priority:** P1
- **Milestone:** M1
- **Type:** Testing
- **Goal:** Check typed authoring ergonomics so the next milestone has trustworthy evidence.
- **Description:** Exercise exported OutcomeInput and scalar types with valid and intentionally invalid compile examples; retain unknown runtime boundary.
- **Relevant files:** packages/outcome-core/src/index.ts; tsconfig.outcome-core.json
- **Dependencies:** UX-007. **Readiness:** Accepted in [PR #27](https://github.com/harshjohiya/userx/pull/27), merge `8a7d95e`.
- **Acceptance criteria:** Typed authoring rejects nested fields and invalid statuses; runtime accepts unknown input safely without casts hiding invalid examples.
- **Verification:** npm run typecheck:outcome-core; npm run test:outcome-core.
- **Deliverable:** One focused reviewed PR with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Medium (estimate).
- **GitHub reference:** [Issue #19](https://github.com/harshjohiya/userx/issues/19) (umbrella; link focused issue/PR when selected).

- [x] Complete the described bounded work and record acceptance evidence.
- [x] Run the specified verification; record failures and external blockers honestly.
- [x] Obtain human review and merge/decision evidence before marking Done.

<a id="ux-009"></a>
### UX-009 - Verify scoped observer and freshness guidance

- **Task ID:** UX-009
- **Status:** Done
- **Priority:** P0
- **Milestone:** M1
- **Type:** Security
- **Goal:** Verify scoped observer and freshness guidance so the next milestone has trustworthy evidence.
- **Description:** Demonstrate cross-project record contamination and stale pre-action evidence safeguards in caller code; explain limits of trust flags.
- **Relevant files:** packages/outcome-core/README.md; tests/outcome-core/compare.spec.ts
- **Dependencies:** UX-005; UX-006 (M0 complete). **Readiness:** Accepted in [PR #27](https://github.com/harshjohiya/userx/pull/27), merge `8a7d95e`.
- **Acceptance criteria:** Wrong scope cannot satisfy example; stale evidence is rejected by caller; documentation never claims flags prove authorization or durability.
- **Verification:** npm run example:outcome-core; targeted negative-control review.
- **Deliverable:** One focused reviewed PR with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Medium (estimate).
- **GitHub reference:** [Issue #19](https://github.com/harshjohiya/userx/issues/19) (umbrella; link focused issue/PR when selected).

- [x] Complete the described bounded work and record acceptance evidence.
- [x] Run the specified verification; record failures and external blockers honestly.
- [x] Obtain human review and merge/decision evidence before marking Done.

<a id="ux-010"></a>
### UX-010 - Make verdict handling actionable in existing tests

- **Task ID:** UX-010
- **Status:** Done
- **Priority:** P1
- **Milestone:** M1
- **Type:** Engineering
- **Goal:** Make verdict handling actionable in existing tests so the next milestone has trustworthy evidence.
- **Description:** Show explicit handling of FAIL, INCONCLUSIVE and UNTESTED with reason/source/checks using Playwright assertions and attachments; no new reporter.
- **Relevant files:** tests/outcome-core/compare.spec.ts; packages/outcome-core/README.md
- **Dependencies:** UX-007; UX-008. **Readiness:** Accepted in [PR #27](https://github.com/harshjohiya/userx/pull/27), merge `8a7d95e`.
- **Acceptance criteria:** A developer can distinguish expected negative controls from ordinary app failures and infrastructure errors; no missing observer is accepted as success.
- **Verification:** npm run example:outcome-core; npm run test:outcome-core.
- **Deliverable:** One focused reviewed PR with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Medium (estimate).
- **GitHub reference:** [Issue #19](https://github.com/harshjohiya/userx/issues/19) (umbrella; link focused issue/PR when selected).

- [x] Complete the described bounded work and record acceptance evidence.
- [x] Run the specified verification; record failures and external blockers honestly.
- [x] Obtain human review and merge/decision evidence before marking Done.

<a id="ux-011"></a>
### UX-011 - Audit evidence output privacy

- **Task ID:** UX-011
- **Status:** Done
- **Priority:** P0
- **Milestone:** M1
- **Type:** Security
- **Goal:** Audit evidence output privacy so the next milestone has trustworthy evidence.
- **Description:** Inspect actual trace/attachment exposure and add sentinel checks for tokens, identifiers and custom field names in core output.
- **Relevant files:** packages/outcome-core/src/index.test.mjs; playwright.outcome-core.config.ts; tests/outcome-core/compare.spec.ts
- **Dependencies:** UX-010. **Readiness:** Accepted in [PR #27](https://github.com/harshjohiya/userx/pull/27), merge `8a7d95e`.
- **Acceptance criteria:** Decision outputs contain no supplied secrets or field names; capture/sharing defaults and redaction limits explicitly reviewed.
- **Verification:** npm run test:outcome-core; npm run example:outcome-core; artifact review without committing raw captures.
- **Deliverable:** One focused reviewed PR with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Medium (estimate).
- **GitHub reference:** [Issue #19](https://github.com/harshjohiya/userx/issues/19) (umbrella; link focused issue/PR when selected).

- [x] Complete the described bounded work and record acceptance evidence.
- [x] Run the specified verification; record failures and external blockers honestly.
- [x] Obtain human review and merge/decision evidence before marking Done.

<a id="ux-012"></a>
### UX-012 - Confirm clean private-preview instructions

- **Task ID:** UX-012
- **Status:** Done
- **Priority:** P1
- **Milestone:** M1
- **Type:** Testing
- **Goal:** Confirm clean private-preview instructions so the next milestone has trustworthy evidence.
- **Description:** Run documented private source-import setup in a fresh workspace and record prerequisites and blockers without claiming human usability.
- **Relevant files:** packages/outcome-core/README.md; README.md
- **Dependencies:** UX-009; UX-011. **Readiness:** Accepted in [PR #27](https://github.com/harshjohiya/userx/pull/27), merge `8a7d95e`.
- **Acceptance criteria:** No hidden env vars; fresh good/bad/unknown examples reproducible; preview limitations and version pinned.
- **Verification:** Documented clean-consumer commands plus npm run example:outcome-core.
- **Deliverable:** One focused reviewed PR with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Medium (estimate).
- **GitHub reference:** [Issue #19](https://github.com/harshjohiya/userx/issues/19) (umbrella; link focused issue/PR when selected).

- [x] Complete the described bounded work and record acceptance evidence.
- [x] Run the specified verification; record failures and external blockers honestly.
- [x] Obtain human review and merge/decision evidence before marking Done.

## Phase 2 / M2

<a id="ux-013"></a>
### UX-013 - Freeze which helper the study evaluates

- **Task ID:** UX-013
- **Status:** Done
- **Priority:** P0
- **Milestone:** M2
- **Type:** Research
- **Goal:** Freeze which helper the study evaluates so the next milestone has trustworthy evidence.
- **Description:** Choose old research B or corrected generic B before sessions; record revision, hypothesis and fair C comparator in Issue #17.
- **Relevant files:** docs/validation/vikunja-asynchronous-study-kit.md; studies/vikunja-cb/README.md
- **Dependencies:** UX-006. **Readiness:** Selected by the maintainer in [Issue #17](https://github.com/harshjohiya/userx/issues/17#issuecomment-7509699240).
- **Acceptance criteria:** Maintainer selects one version; historical results are not relabeled generic-core evidence; no mixed-version aggregate.
- **Verification:** Protocol review against both classifier sources.
- **Deliverable:** One focused reviewed decision/session record with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Small (estimate).
- **GitHub reference:** [Issue #17](https://github.com/harshjohiya/userx/issues/17) (umbrella; link focused issue/PR when selected).

- **Selected study version `generic-core-cb-v1`:** Generic core at `80541f42557bd1fd74b7ea47a7a08303614289e9` (source blob `ae25ffeb6979b69f6b0e1cfd47fdd367b4b641cc`), the revision imported by the M1 consumer. Its SHA-256 is `36207c60b5ad762666affb4489e187cf902817acb4c4e678d8a59109e1ee35f3`. Keep the earlier task-specific B results under their original implementation.
- **Fair comparison:** Keep both exercises unfinished. Use the same pinned local Vikunja version, fixtures, authorized observer contract, scopes, intentional controls and diagnosis rubric for both arms. Arm C uses full native Playwright assertions; arm B adds the frozen classifier. Counterbalance order and use fresh identifiers.
- **Measurements:** Use the existing observation sheet to record actual hands-on minutes for setup, fixtures, observer, authoring, diagnosis, correction and rerun. Track assistance and machine wait separately. Rehearse equivalent blank-start material after selection and approval; export only approved source and unfinished exercises.

- [x] Complete the described bounded work and record acceptance evidence.
- [x] Run the specified verification; record failures and external blockers honestly.
- [x] Obtain human review and merge/decision evidence before marking Done.

<a id="ux-014"></a>
### UX-014 - Align allowlisted study export to chosen arm

- **Task ID:** UX-014
- **Status:** Done
- **Priority:** P1
- **Milestone:** M2
- **Type:** Engineering
- **Goal:** Align allowlisted study export to chosen arm so the next milestone has trustworthy evidence.
- **Description:** Update only if chosen arm needs it; retain unfinished participant specs and exclude researcher solutions, credentials and traces.
- **Relevant files:** scripts/export-vikunja-study-kit.mjs; studies/vikunja-cb/
- **Dependencies:** UX-012; UX-013. **Readiness:** Accepted in [PR #28](https://github.com/harshjohiya/userx/pull/28), merge `04fb99f94d1c591f9a8366b34665c1f53017bc46`. [Study CI](https://github.com/harshjohiya/userx/actions/runs/48012040888) passed and the merged export matched committed sources.
- **Acceptance criteria:** Export manifest pins selected code; exactly intended unfinished specs discovered; no completed adapter leaks into blank-start task.
- **Verification:** Export and byte-integrity checks passed locally, including rejection of source drift, an altered classifier, extra files and a directory link. An independent locked install discovered exactly the unfinished C and B tests. The study workflow repeats clean installation and discovery on Ubuntu.
- **Deliverable:** One focused reviewed PR with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Medium (estimate).
- **GitHub reference:** [Issue #17](https://github.com/harshjohiya/userx/issues/17) (umbrella; link focused issue/PR when selected).

- [x] Complete the described bounded work and record acceptance evidence.
- [x] Run the specified verification; record failures and external blockers honestly.
- [x] Obtain human review and merge/decision evidence before marking Done.

<a id="ux-015"></a>
### UX-015 - Approve private participant access and consent

- **Task ID:** UX-015
- **Status:** Blocked
- **Priority:** P0
- **Milestone:** M2
- **Type:** Security
- **Goal:** Approve private participant access and consent so the next milestone has trustworthy evidence.
- **Description:** Record approved sanitized delivery route, consent, pseudonyms and retention without sending invitations automatically.
- **Relevant files:** docs/validation/vikunja-recruitment-coordinator.md
- **Dependencies:** UX-013; maintainer distribution authorization. **Readiness:** [Restricted evaluation policy approved](https://github.com/harshjohiya/userx/issues/17#issuecomment-7510280194). Wait for the maintainer to confirm the individuals and exact delivery channel before closing this task.
- **Acceptance criteria:** Maintainer approves recipients/access route and privacy handling before distribution; repository remains private.
- **Verification:** Written maintainer approval in Issue #17.
- **Deliverable:** One focused reviewed PR with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Medium (estimate).
- **GitHub reference:** [Issue #17](https://github.com/harshjohiya/userx/issues/17) (umbrella; link focused issue/PR when selected).

- [ ] Complete the described bounded work and record acceptance evidence.
- [ ] Run the specified verification; record failures and external blockers honestly.
- [ ] Obtain human review and merge/decision evidence before marking Done.

<a id="ux-016"></a>
### UX-016 - Dry-run neutral study instructions

- **Task ID:** UX-016
- **Status:** Blocked
- **Priority:** P1
- **Milestone:** M2
- **Type:** Research
- **Goal:** Dry-run neutral study instructions so the next milestone has trustworthy evidence.
- **Description:** Coordinator verifies boot, cleanup, fault controller and timing sheet; record this as rehearsal, not participant evidence.
- **Relevant files:** studies/vikunja-cb/README.md; studies/vikunja-cb/observation-sheet.md
- **Dependencies:** UX-014; UX-015; Docker-capable environment. **Readiness:** [Provisional Docker rehearsal](https://github.com/harshjohiya/userx/actions/runs/48008487527) verified all four controls. Formal acceptance awaits distribution approval and review.
- **Acceptance criteria:** Setup/cleanup reproducible; C/B receive equivalent materials; rubric covers unknowns, diagnosis and real correction.
- **Verification:** Existing Docker Compose setup and export checks; rehearsal notes.
- **Deliverable:** One focused reviewed decision/session record with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Medium (estimate).
- **GitHub reference:** [Issue #17](https://github.com/harshjohiya/userx/issues/17) (umbrella; link focused issue/PR when selected).

- [ ] Complete the described bounded work and record acceptance evidence.
- [ ] Run the specified verification; record failures and external blockers honestly.
- [ ] Obtain human review and merge/decision evidence before marking Done.

<a id="ux-017"></a>
### UX-017 - Conduct two consented developer sessions

- **Task ID:** UX-017
- **Status:** Blocked
- **Priority:** P0
- **Milestone:** M2
- **Type:** Research
- **Goal:** Conduct two consented developer sessions so the next milestone has trustworthy evidence.
- **Description:** Counterbalance order and record actual setup, fixture, observer, authoring, diagnosis, correction/rerun and assistance; capture negative feedback.
- **Relevant files:** docs/validation/pilot-measurements.csv; docs/validation/vikunja-developer-observation-template.md
- **Dependencies:** UX-016; two willing real developers. **Readiness:** Waiting for real developer evidence and listed prerequisites.
- **Acceptance criteria:** Two actual consented sessions with no fabricated/zero-filled unknown minutes; independent diagnosis and fresh rerun recorded. If recruitment is blocked, keep this task Blocked rather than Done.
- **Verification:** Consented de-identified session evidence and reviewer rubric.
- **Deliverable:** One focused reviewed decision/session record with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Large (estimate).
- **GitHub reference:** [Issue #17](https://github.com/harshjohiya/userx/issues/17) (umbrella; link focused issue/PR when selected).

- [ ] Complete the described bounded work and record acceptance evidence.
- [ ] Run the specified verification; record failures and external blockers honestly.
- [ ] Obtain human review and merge/decision evidence before marking Done.

<a id="ux-018"></a>
### UX-018 - Review first sessions and decide whether to expand

- **Task ID:** UX-018
- **Status:** Blocked
- **Priority:** P1
- **Milestone:** M2
- **Type:** Research
- **Goal:** Review first sessions and decide whether to expand so the next milestone has trustworthy evidence.
- **Description:** Identify instruction failures separately from product failures; expand up to six only if useful and feasible with approved consent.
- **Relevant files:** docs/validation/vikunja-asynchronous-study-kit.md; docs/validation/pilot-measurements.csv
- **Dependencies:** UX-017. **Readiness:** Waiting for real developer evidence and listed prerequisites.
- **Acceptance criteria:** Written expand/refine/stop decision; revisions do not silently mix incomparable cohorts; preferred solution and recurring pain recorded.
- **Verification:** Independent review of session records in Issue #17.
- **Deliverable:** One focused reviewed decision/session record with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Medium (estimate).
- **GitHub reference:** [Issue #17](https://github.com/harshjohiya/userx/issues/17) (umbrella; link focused issue/PR when selected).

- [ ] Complete the described bounded work and record acceptance evidence.
- [ ] Run the specified verification; record failures and external blockers honestly.
- [ ] Obtain human review and merge/decision evidence before marking Done.

<a id="ux-019"></a>
### UX-019 - Compare total human effort and correctness

- **Task ID:** UX-019
- **Status:** Blocked
- **Priority:** P0
- **Milestone:** M2
- **Type:** Research
- **Goal:** Compare total human effort and correctness so the next milestone has trustworthy evidence.
- **Description:** Summarize per-person total work, shared setup, assistance, false PASS, diagnosis, rerun, counterexamples and uncertainty directly in Issue #17.
- **Relevant files:** docs/validation/pilot-measurements.csv
- **Dependencies:** UX-018. **Readiness:** Waiting for real developer evidence and listed prerequisites.
- **Acceptance criteria:** No runtime/LOC used as human time; all attempts included; native ties/wins reported; missing evidence prevents efficiency claim.
- **Verification:** Trace calculations back to de-identified observed rows.
- **Deliverable:** One focused reviewed decision/session record with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Large (estimate).
- **GitHub reference:** [Issue #17](https://github.com/harshjohiya/userx/issues/17) (umbrella; link focused issue/PR when selected).

- [ ] Complete the described bounded work and record acceptance evidence.
- [ ] Run the specified verification; record failures and external blockers honestly.
- [ ] Obtain human review and merge/decision evidence before marking Done.

## Phase 3 / M3

<a id="ux-020"></a>
### UX-020 - Record explicit product decision

- **Task ID:** UX-020
- **Status:** Blocked
- **Priority:** P0
- **Milestone:** M3
- **Type:** Research
- **Goal:** Record explicit product decision so the next milestone has trustworthy evidence.
- **Description:** Keep NEEDS CLARIFICATION until Issue #12 records a maintainer-reviewed decision using genuine M2 evidence. Consider a minimal helper, repair of a demonstrated usability problem, a native Playwright recipe, refinement or stopping.
- **Relevant files:** docs/roadmap.md; docs/task.md
- **Dependencies:** UX-019; human decision. **Readiness:** Waiting for real developer evidence and listed prerequisites.
- **Acceptance criteria:** Maintainer records rationale, limits and bounded next scope; no automatic GO from CI or two participants.
- **Verification:** Issue #12 decision and linked session evidence.
- **Deliverable:** One focused reviewed decision/session record with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Small (estimate).
- **GitHub reference:** [Issue #12](https://github.com/harshjohiya/userx/issues/12) (umbrella; link focused issue/PR when selected).

- [ ] Complete the described bounded work and record acceptance evidence.
- [ ] Run the specified verification; record failures and external blockers honestly.
- [ ] Obtain human review and merge/decision evidence before marking Done.

<a id="ux-021"></a>
### UX-021 - Approve one next delivery scope

- **Task ID:** UX-021
- **Status:** Blocked
- **Priority:** P1
- **Milestone:** M3
- **Type:** Documentation
- **Goal:** Approve one next delivery scope so the next milestone has trustworthy evidence.
- **Description:** Activate only tasks justified by selected product form; retire unused proposals without renumbering IDs.
- **Relevant files:** docs/task.md; docs/roadmap.md
- **Dependencies:** UX-020. **Readiness:** Waiting for listed engineering/external prerequisites.
- **Acceptance criteria:** One small acceptance-defined alpha or recipe deliverable approved; no CLI/dashboard implied by old PRD.
- **Verification:** Human-reviewed issue scope.
- **Deliverable:** One focused reviewed PR with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Small (estimate).
- **GitHub reference:** [Issue #12](https://github.com/harshjohiya/userx/issues/12) (umbrella; link focused issue/PR when selected).

- [ ] Complete the described bounded work and record acceptance evidence.
- [ ] Run the specified verification; record failures and external blockers honestly.
- [ ] Obtain human review and merge/decision evidence before marking Done.

## Phase 4 / M4

<a id="ux-022"></a>
### UX-022 - Prepare private installable helper artifact

- **Task ID:** UX-022
- **Status:** Deferred
- **Priority:** P1
- **Milestone:** M4
- **Type:** Release
- **Goal:** Prepare private installable helper artifact so the next milestone has trustworthy evidence.
- **Description:** If helper justified, define minimal package exports/types and local tarball install; no registry publication.
- **Relevant files:** packages/outcome-core/; package.json
- **Dependencies:** UX-021; helper selected. **Readiness:** The private prototype was accepted in [PR #29](https://github.com/harshjohiya/userx/pull/29). Formal UX-022 acceptance waits for product approval.
- **Acceptance criteria:** Clean consumer installs artifact and runs selected checks; contents exclude research secrets and internal tests not intended for release.
- **Verification:** Typecheck/unit/browser scripts plus recorded pack/install inspection.
- **Deliverable:** One focused reviewed PR with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Medium (estimate).
- **GitHub reference:** [Issue #19](https://github.com/harshjohiya/userx/issues/19) (umbrella; link focused issue/PR when selected).

- [ ] Complete the described bounded work and record acceptance evidence.
- [ ] Run the specified verification; record failures and external blockers honestly.
- [ ] Obtain human review and merge/decision evidence before marking Done.

<a id="ux-023"></a>
### UX-023 - Add minimal Playwright convenience only if measured

- **Task ID:** UX-023
- **Status:** Deferred
- **Priority:** P1
- **Milestone:** M4
- **Type:** Engineering
- **Goal:** Add minimal Playwright convenience only if measured so the next milestone has trustworthy evidence.
- **Description:** Implement one demonstrated repetitive integration operation; leave execution/auth/fixtures with Playwright and application.
- **Relevant files:** packages/outcome-core/; tests/outcome-core/compare.spec.ts
- **Dependencies:** UX-022; observed repetitive integration burden. **Readiness:** Waiting for product approval.
- **Acceptance criteria:** Chosen operation reduces observed duplication without swallowing errors or weakening evidence; native control retained.
- **Verification:** npm run typecheck:outcome-core; npm run test:outcome-core; npm run example:outcome-core.
- **Deliverable:** One focused reviewed PR with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Medium (estimate).
- **GitHub reference:** [Issue #19](https://github.com/harshjohiya/userx/issues/19) (umbrella; link focused issue/PR when selected).

- [ ] Complete the described bounded work and record acceptance evidence.
- [ ] Run the specified verification; record failures and external blockers honestly.
- [ ] Obtain human review and merge/decision evidence before marking Done.

<a id="ux-024"></a>
### UX-024 - Expose safe local result formatting if needed

- **Task ID:** UX-024
- **Status:** Deferred
- **Priority:** P2
- **Milestone:** M4
- **Type:** Engineering
- **Goal:** Expose safe local result formatting if needed so the next milestone has trustworthy evidence.
- **Description:** Prefer existing Playwright attachments and safe reason descriptions; add no persistent report server.
- **Relevant files:** packages/outcome-core/; tests/outcome-core/compare.spec.ts
- **Dependencies:** UX-022; demonstrated diagnostic need. **Readiness:** Waiting for product approval.
- **Acceptance criteria:** Users can identify source/reason without raw secrets; unavailable evidence remains visibly inconclusive.
- **Verification:** Privacy sentinel tests and participant comprehension review.
- **Deliverable:** One focused reviewed PR with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Medium (estimate).
- **GitHub reference:** [Issue #19](https://github.com/harshjohiya/userx/issues/19) (umbrella; link focused issue/PR when selected).

- [ ] Complete the described bounded work and record acceptance evidence.
- [ ] Run the specified verification; record failures and external blockers honestly.
- [ ] Obtain human review and merge/decision evidence before marking Done.

<a id="ux-025"></a>
### UX-025 - Verify independent alpha fix and rerun

- **Task ID:** UX-025
- **Status:** Deferred
- **Priority:** P1
- **Milestone:** M4
- **Type:** Research
- **Goal:** Verify independent alpha fix and rerun so the next milestone has trustworthy evidence.
- **Description:** Observe a developer install, interpret failure and rerun after real correction; measure friction and repeat-use intent without claiming broad demand.
- **Relevant files:** packages/outcome-core/README.md; docs/task.md
- **Dependencies:** UX-022; UX-023 and UX-024 each completed if selected or explicitly waived by the maintainer. **Readiness:** Waiting for product approval.
- **Acceptance criteria:** Independent correct diagnosis and fresh-fixture rerun demonstrated; assistance and blockers recorded.
- **Verification:** Consented alpha-session evidence in Issue #17.
- **Deliverable:** One focused reviewed decision/session record with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Large (estimate).
- **GitHub reference:** [Issue #17](https://github.com/harshjohiya/userx/issues/17) (umbrella; link focused issue/PR when selected).

- [ ] Complete the described bounded work and record acceptance evidence.
- [ ] Run the specified verification; record failures and external blockers honestly.
- [ ] Obtain human review and merge/decision evidence before marking Done.

<a id="ux-026"></a>
### UX-026 - Deliver native recipe if C is selected

- **Task ID:** UX-026
- **Status:** Deferred
- **Priority:** P1
- **Milestone:** M4
- **Type:** Documentation
- **Goal:** Deliver native recipe if C is selected so the next milestone has trustworthy evidence.
- **Description:** Extract the smallest authorized UI/read recipe with error semantics and reproduction commands, retaining baseline provenance.
- **Relevant files:** tests/baseline/journey.spec.ts; docs/user-workflows.md
- **Dependencies:** UX-021; native recipe selected. **Readiness:** Waiting for product approval.
- **Acceptance criteria:** No helper dependency; same declared outcome and negative controls; clean adaptation demonstrated.
- **Verification:** npm run validate:baseline; npm run test:checker; consumer reproduction.
- **Deliverable:** One focused reviewed PR with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Medium (estimate).
- **GitHub reference:** [Issue #12](https://github.com/harshjohiya/userx/issues/12) (umbrella; link focused issue/PR when selected).

- [ ] Complete the described bounded work and record acceptance evidence.
- [ ] Run the specified verification; record failures and external blockers honestly.
- [ ] Obtain human review and merge/decision evidence before marking Done.

## Phase 5 / M5

<a id="ux-027"></a>
### UX-027 - Select license and audit distributed dependencies

- **Task ID:** UX-027
- **Status:** Deferred
- **Priority:** P0
- **Milestone:** M5
- **Type:** Release
- **Goal:** Select license and audit distributed dependencies so the next milestone has trustworthy evidence.
- **Description:** Review distributed dependency licenses and provenance; propose LICENSE only after owner selection.
- **Relevant files:** package.json; package-lock.json
- **Dependencies:** UX-021; maintainer license decision. **Readiness:** The maintainer confirmed rights and approved [MIT for the candidate](../packages/outcome-core/LICENSE). The [inventory](development.md#preliminary-release-review) is recorded. Distribution review and formal acceptance are pending.
- **Acceptance criteria:** Written permission/license decision and compatible distributed dependency inventory; no public release before approval.
- **Verification:** Maintainer legal/license review and artifact inventory.
- **Deliverable:** One focused reviewed PR with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Medium (estimate).
- **GitHub reference:** [Issue #12](https://github.com/harshjohiya/userx/issues/12) (umbrella; link focused issue/PR when selected).

- [ ] Complete the described bounded work and record acceptance evidence.
- [ ] Run the specified verification; record failures and external blockers honestly.
- [ ] Obtain human review and merge/decision evidence before marking Done.

<a id="ux-028"></a>
### UX-028 - Define API versioning and support policy

- **Task ID:** UX-028
- **Status:** Deferred
- **Priority:** P1
- **Milestone:** M5
- **Type:** Release
- **Goal:** Define API versioning and support policy so the next milestone has trustworthy evidence.
- **Description:** Declare supported Node/platforms based on CI evidence, unstable API policy and versioning; avoid promising untested platforms.
- **Relevant files:** packages/outcome-core/README.md; package.json; .github/workflows/
- **Dependencies:** UX-025 or UX-026. **Readiness:** The [experimental API policy](../packages/outcome-core/README.md#compatibility-and-alpha-versions) is documented. The accepted dry run verified Ubuntu on Node 24.0.0 and 24.12.0, and Windows and macOS on Node 24.12.0. Formal support approval is pending. [Matrix evidence](https://github.com/harshjohiya/userx/actions/runs/48016712416)
- **Acceptance criteria:** Selected support matrix passes; compatibility expectations and breaking-change handling documented.
- **Verification:** Applicable existing typecheck/unit/browser commands on declared platforms.
- **Deliverable:** One focused reviewed PR with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Medium (estimate).
- **GitHub reference:** [Issue #12](https://github.com/harshjohiya/userx/issues/12) (umbrella; link focused issue/PR when selected).

- [ ] Complete the described bounded work and record acceptance evidence.
- [ ] Run the specified verification; record failures and external blockers honestly.
- [ ] Obtain human review and merge/decision evidence before marking Done.

<a id="ux-029"></a>
### UX-029 - Review release artifact and history exposure

- **Task ID:** UX-029
- **Status:** Deferred
- **Priority:** P0
- **Milestone:** M5
- **Type:** Security
- **Goal:** Review release artifact and history exposure so the next milestone has trustworthy evidence.
- **Description:** Review selected distribution plus history for secrets, traces, participant data and vulnerabilities; document disclosure route.
- **Relevant files:** scripts/export-vikunja-study-kit.mjs; .gitignore; package-lock.json
- **Dependencies:** UX-027; UX-028. **Readiness:** Preliminary history, dependency and private archive review. A public candidate requires a fresh review of approved contents and any history proposed for distribution.
- **Acceptance criteria:** No unapproved private data in release; findings resolved or explicitly accepted; trace retention documented.
- **Verification:** Artifact/history security review with findings, not credential dumps.
- **Deliverable:** One focused reviewed PR with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Medium (estimate).
- **GitHub reference:** [Issue #12](https://github.com/harshjohiya/userx/issues/12) (umbrella; link focused issue/PR when selected).

- [ ] Complete the described bounded work and record acceptance evidence.
- [ ] Run the specified verification; record failures and external blockers honestly.
- [ ] Obtain human review and merge/decision evidence before marking Done.

<a id="ux-030"></a>
### UX-030 - Verify release onboarding and contribution path

- **Task ID:** UX-030
- **Status:** Deferred
- **Priority:** P1
- **Milestone:** M5
- **Type:** Documentation
- **Goal:** Verify release onboarding and contribution path so the next milestone has trustworthy evidence.
- **Description:** Provide tested install/example and concise contribution/reporting instructions in existing docs; no new large process manual.
- **Relevant files:** README.md; docs/development.md; packages/outcome-core/README.md
- **Dependencies:** UX-028. **Readiness:** [Private onboarding and bug reporting](../packages/outcome-core/README.md#install-the-private-tarball) use the independent Playwright example. Formal release onboarding acceptance is pending.
- **Acceptance criteria:** Fresh user follows declared supported setup; bug report includes version, sanitized evidence and reproduction.
- **Verification:** Clean install smoke and documentation/link review.
- **Deliverable:** One focused reviewed PR with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Medium (estimate).
- **GitHub reference:** [Issue #12](https://github.com/harshjohiya/userx/issues/12) (umbrella; link focused issue/PR when selected).

- [ ] Complete the described bounded work and record acceptance evidence.
- [ ] Run the specified verification; record failures and external blockers honestly.
- [ ] Obtain human review and merge/decision evidence before marking Done.

<a id="ux-031"></a>
### UX-031 - Prepare approval-gated release automation

- **Task ID:** UX-031
- **Status:** Deferred
- **Priority:** P1
- **Milestone:** M5
- **Type:** Release
- **Goal:** Prepare approval-gated release automation so the next milestone has trustworthy evidence.
- **Description:** Add minimal reproducible artifact/version workflow with human release approval; inspect permissions and contents.
- **Relevant files:** .github/workflows/; package.json
- **Dependencies:** UX-029; UX-030. **Readiness:** The [nonpublishing dry run](https://github.com/harshjohiya/userx/actions/runs/48016712416) passed reproducibility and independent installation checks for the accepted private archive. Approval of release automation is pending.
- **Acceptance criteria:** Dry run builds intended artifact with least permissions; cannot publish accidentally on ordinary PRs.
- **Verification:** Workflow review and nonpublishing release dry run.
- **Deliverable:** One focused reviewed PR with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Medium (estimate).
- **GitHub reference:** [Issue #12](https://github.com/harshjohiya/userx/issues/12) (umbrella; link focused issue/PR when selected).

- [ ] Complete the described bounded work and record acceptance evidence.
- [ ] Run the specified verification; record failures and external blockers honestly.
- [ ] Obtain human review and merge/decision evidence before marking Done.

<a id="ux-032"></a>
### UX-032 - Authorize and execute public release

- **Task ID:** UX-032
- **Status:** Deferred
- **Priority:** P0
- **Milestone:** M5
- **Type:** Release
- **Goal:** Authorize and execute public release so the next milestone has trustworthy evidence.
- **Description:** Maintainer chooses public source/distribution and release scope; publish only under explicit subsequent authorization.
- **Relevant files:** README.md; package.json
- **Dependencies:** UX-031; explicit publication and visibility authorization. **Readiness:** Waiting for release authorization and listed prerequisites. The [early evaluation proposal](https://github.com/harshjohiya/userx/issues/12#issuecomment-7511352669) awaits a maintainer decision on the changed gate, missing evidence, and limited purpose.
- **Acceptance criteria:** License/security/support gates met; artifact verified after authorized release; visibility change separately approved.
- **Verification:** Release URL, artifact verification and maintainer approval.
- **Deliverable:** One focused reviewed PR with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Large (estimate).
- **GitHub reference:** [Issue #12](https://github.com/harshjohiya/userx/issues/12) (umbrella; link focused issue/PR when selected).

- [ ] Complete the described bounded work and record acceptance evidence.
- [ ] Run the specified verification; record failures and external blockers honestly.
- [ ] Obtain human review and merge/decision evidence before marking Done.

## Phase 6 / M6

<a id="ux-033"></a>
### UX-033 - Triage first real adoption feedback

- **Task ID:** UX-033
- **Status:** Deferred
- **Priority:** P1
- **Milestone:** M6
- **Type:** Engineering
- **Goal:** Triage first real adoption feedback so the next milestone has trustworthy evidence.
- **Description:** Prioritize reproducible user blockers and compatibility regressions in Issues; one bounded fix per PR.
- **Relevant files:** docs/task.md; docs/roadmap.md
- **Dependencies:** UX-032; actual users. **Readiness:** Waiting for listed engineering/external prerequisites.
- **Acceptance criteria:** Feedback has source/reproduction; selected fixes add relevant regression tests; unsupported feature requests remain deferred.
- **Verification:** Issue evidence and affected test suites.
- **Deliverable:** One focused reviewed PR with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Medium (estimate).
- **GitHub reference:** [Issue #12](https://github.com/harshjohiya/userx/issues/12) (umbrella; link focused issue/PR when selected).

- [ ] Complete the described bounded work and record acceptance evidence.
- [ ] Run the specified verification; record failures and external blockers honestly.
- [ ] Obtain human review and merge/decision evidence before marking Done.

<a id="ux-034"></a>
### UX-034 - Maintain compatibility and dependency updates

- **Task ID:** UX-034
- **Status:** Deferred
- **Priority:** P1
- **Milestone:** M6
- **Type:** Testing
- **Goal:** Maintain compatibility and dependency updates so the next milestone has trustworthy evidence.
- **Description:** Review updates individually against supported matrix and research controls; do not blanket-merge major upgrades.
- **Relevant files:** package.json; package-lock.json; .github/workflows/
- **Dependencies:** UX-032. **Readiness:** Waiting for listed engineering/external prerequisites.
- **Acceptance criteria:** Updates preserve core negative semantics and supported installs; regressions block release.
- **Verification:** Supported-matrix checks plus original research gates.
- **Deliverable:** One focused reviewed PR with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Medium (estimate).
- **GitHub reference:** [Issue #12](https://github.com/harshjohiya/userx/issues/12) (umbrella; link focused issue/PR when selected).

- [ ] Complete the described bounded work and record acceptance evidence.
- [ ] Run the specified verification; record failures and external blockers honestly.
- [ ] Obtain human review and merge/decision evidence before marking Done.

## Phase 7 / M7

<a id="ux-035"></a>
### UX-035 - Evaluate one evidenced service need

- **Task ID:** UX-035
- **Status:** Deferred
- **Priority:** P2
- **Milestone:** M7
- **Type:** Research
- **Goal:** Evaluate one evidenced service need so the next milestone has trustworthy evidence.
- **Description:** Use M7 evidence table to select at most one SaaS/AI/reporting spike; assess operating costs, privacy and local alternative first.
- **Relevant files:** docs/roadmap.md; docs/task.md
- **Dependencies:** UX-033; repeated unmet demand; separate scope approval. **Readiness:** Waiting for product approval.
- **Acceptance criteria:** Maintainer records demand, cheaper alternatives, safety/cost boundary and stop criteria; otherwise no infrastructure built.
- **Verification:** Firsthand demand evidence and short issue decision.
- **Deliverable:** One focused reviewed decision/session record with acceptance evidence; no unrelated implementation.
- **Estimated effort:** Medium (estimate).
- **GitHub reference:** [Issue #12](https://github.com/harshjohiya/userx/issues/12) (umbrella; link focused issue/PR when selected).

- [ ] Complete the described bounded work and record acceptance evidence.
- [ ] Run the specified verification; record failures and external blockers honestly.
- [ ] Obtain human review and merge/decision evidence before marking Done.

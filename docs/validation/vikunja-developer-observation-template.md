# Blank developer observation form — Vikunja C/B study

**TEMPLATE ONLY — DO NOT FILL WITH INFERRED DATA.** See [study instructions](vikunja-asynchronous-study-kit.md) and [participant measurements CSV](pilot-measurements.csv). The form is for **consented, de-identified, genuine participant work**, not simulated sessions or CI metrics.

## Participant / environment

- Participant pseudonym (do not put name/email here): `P__`
- Consent for study/timing: [ ] Yes [ ] No (if No, do not collect data)
- Playwright experience: [ ] beginner [ ] intermediate [ ] experienced
- Role, typical team size and current E2E tool (generalized):
- Local-only Vikunja v2.8.0 Docker permitted and confirmed: [ ] Yes [ ] No
- Study source revision or approved package hash:
- Node / Playwright / Chromium / Docker versions:
- Arm order assigned before work: [ ] C→B [ ] B→C
- Shared prerequisites and preexisting knowledge/code:
- Participation status: [ ] completed [ ] partial [ ] blocked
- Blocker reason, if relevant:

## Task setup

**Declare expectation before test execution.** One unique synthetic project and one task after refresh, with exact marked title, owner/creator, project and authorized API read. Data must belong to the participant's disposable local account. Note the separate HTTP read is *not* independent direct SQL durability evidence.

- Action, marker and expected business state (do not save credentials):
- Required read evidence source and trust basis:
- Observer requirement: [ ] required [ ] optional (predeclared)
- Defect controls authorized: [ ] missing [ ] duplicate [ ] missing observer [ ] not allowed
- Existing test code/reference provided to C:
- Existing test code/reference provided to B:
- Was completed solution code inspected/copied? [ ] No [ ] Yes; describe assistance

## Timing ledger (ACTUAL measured minutes; leave blank if unknown)

| Stage | C minutes | B minutes | Shared-once minutes | Assistance / interruption notes |
| --- | ---: | ---: | ---: | --- |
| Prerequisite installation |  |  |  |  |
| Container/environment setup |  |  |  |  |
| Synthetic fixture preparation |  |  |  |  |
| Required observer integration |  |  |  |  |
| Arm-specific authoring |  |  |  |  |
| Browser/runner waiting (machine time) |  |  |  |  |
| Unaided diagnosis |  |  |  |  |
| Test/observer repair and fresh-fixture rerun |  |  |  |  |
| Researcher assistance (human time) |  |  |  |  |

**Do not** combine machine execution wait with hands-on integration or diagnosis. Record start/stop timestamps privately if consented, use minutes only when measured, and never fill blanks with zero.

## Case-by-case record (repeat for each attempted case)

- Arm: [ ] C native Playwright [ ] B UserX classifier
- Case: [ ] correct [ ] duplicate [ ] missing [ ] missing-required-observer
- New synthetic marker / project ID (de-identified):
- Research fixture activated and confirmed by separate API read? [ ] Yes [ ] No [ ] Not applicable
- Expected refreshed UI + saved API result:
- Actual refreshed UI count/marker:
- API HTTP status, count, creator/project/title fields (no token):
- Runner status: [ ] passed [ ] failed [ ] skipped [ ] setup failure
- Research classification: [ ] PASS [ ] FAIL [ ] INCONCLUSIVE [ ] UNTESTED
- Reason and precise evidence (or limitation):
- False PASS observed? [ ] No [ ] Yes [ ] Cannot establish
- Test corrected and rerun with fresh marker? [ ] Yes [ ] No [ ] UNTESTED
- De-identified report/diff reference (no raw trace, credentials, cookies):

## Uncoached diagnosis score

Ask the participant *before telling them the solution*. Score **one point** for each:

- [ ] Correct expected business outcome and scope (1)
- [ ] Correct actual mismatch or absence of a valid observer (1)
- [ ] Names evidence source and its trust limit accurately (1)
- [ ] Names justified next reproduction / fresh-fixture step (1)

Score: `__/4`. Participant's de-identified answer:

## Feedback and evidence-quality checks

- Which current native Playwright features worked adequately?
- Which repeated step, if any, did B eliminate?
- What did B add (dependency, code, confusing PASS for expected FAIL, maintenance)?
- Would the participant choose C, B, neither, or needs more information? Why?
- Counterexample where no UserX helper was needed:
- Reviewer independent of coaching:
- Redaction/privacy check complete: [ ] Yes [ ] No
- Study artifacts retention/deletion date and restricted-storage reference:
- Data entered into `pilot-measurements.csv` by authorized reviewer: [ ] Yes [ ] No

**Stop interpretation:** do not classify a successful expected-FAIL assertion in B as a correct application. A missing required observer is **INCONCLUSIVE** for saved-state proof even if the UI looks right. Missing participation/authoring/timing data remains unknown. These fields are empty by design.

# UserX: asynchronous C/B developer adaptation — executable study instructions

**Status:** prepared, **not conducted**. No participants, human time measurements, or product GO have been established.  
**Tracking:** [Issue #17](https://github.com/harshjohiya/userx/issues/17) and [readiness issue #12](https://github.com/harshjohiya/userx/issues/12).  
**Scope:** first-project/task outcome verification on an authorized, *disposable local* Vikunja v2.8.0 instance.  
**Arms:** C uses full native Playwright. B uses the same Playwright capabilities and the frozen generic `classifyOutcome()` core selected in [Issue #17](https://github.com/harshjohiya/userx/issues/17#issuecomment-7509699240).

## Study version

The `generic-core-cb-v1` kit uses the same source as the M1 consumer. It pins commit `80541f42557bd1fd74b7ea47a7a08303614289e9`, Git blob `ae25ffeb6979b69f6b0e1cfd47fdd367b4b641cc` and SHA-256 `36207c60b5ad762666affb4489e187cf902817acb4c4e678d8a59109e1ee35f3` in its manifest. From a full authorized checkout, run `node scripts/export-vikunja-study-kit.mjs` and rerun with `--verify`. The output is `.artifacts/userx-vikunja-cb-participant-kit/`. Before authorized distribution, require `participantSourcesMatchCommit: true` at the reviewed distribution commit. Retain one exact export and manifest for both sessions.

The historical task-shaped classifier and real-app results remain tied to their original implementations. For the old participant kit, check out `80541f42557bd1fd74b7ea47a7a08303614289e9` in a separate worktree and run that revision's exporter. Record the commit when reproducing the old kit. Keep historical technical results and generic-core study results separate.

## 0. What we are and aren't testing

The **primary comparison** is *incremental human effort and diagnostic clarity*, not code length or green Playwright tests. The full research journey already works in [PR #14](https://github.com/harshjohiya/userx/pull/14) and detects researcher-induced bad saved states in [PR #15](https://github.com/harshjohiya/userx/pull/15). Both arms share a hand-written app observer and test fixtures; re-running the completed specs would measure **execution**, not how long new developers take to **integrate** them.

There are two distinct tasks below:

1. **Integration task**: starting from an unimplemented participant spec and the same declared task contract, make a real UI+API outcome check work. Measure prerequisite/fixture/observer work separately from **arm-specific verdict authoring**.
2. **Diagnosis task**: examine a real, predeclared controlled missing/duplicate outcome and explain the cause from the evidence, with an independent rubric. This does not count as fixing a real Vikunja bug.

This initial pilot measures an **incremental comparison within one known app**. It cannot establish integration cost for an arbitrary SaaS app, cross-app reuse, or broad market demand.

## 1. Eligibility, access, consent and safety

The maintainer recruits **two willing developers initially**. Only consider expanding to up to six after checking whether the instructions are workable. Do not assert that participants have been recruited. Capture their Playwright experience (new / intermediate / experienced) and current testing role. Include a strong-Playwright counterexample, not just prospective UserX enthusiasts.

Because the repository is **private**, the maintainer must explicitly authorize how each participant receives permitted, sanitized source code. **Do not make the repository public, send invitations, or expose private code/secrets automatically.** A reviewer may prepare a versioned permitted study copy. Record the exact commit or package hash used. No vendor or customer credentials, external production URLs, real user accounts, or customer data. Obtain consent separately for timings, de-identified notes, and any recording; recordings are optional.

Use the [participant Compose file](../../studies/vikunja-cb/docker-compose.study.yml) and the [participant instructions](../../studies/vikunja-cb/README.md) for both arms. The pinned container uses loopback binding, an ephemeral service secret, writable disposable mounts and synthetic registration.

## 2. Before a participant starts: pre-register and freeze the task

The researcher provides the same neutral task sheet, target app version and fixture contract to both arms:

> Log in using a fresh synthetic user; create one uniquely named project and one uniquely marked task; refresh; establish that exactly **one** task with the expected title/marker, creator and project survives, using the refreshed UI plus a **separately authenticated GET /api/v1/projects/:id/tasks** read. Identify missing (0), duplicate (2), and missing required-observer (HTTP 401) evidence accurately.

**Predefined outcome semantics:** correct UI + valid authorized exact API read → PASS. Valid contradictory UI/read → FAIL. Missing or invalid required read → INCONCLUSIVE. Fixture setup not attempted or rejected before the journey → journey UNTESTED. Report Playwright runner status separately from this business verdict. A green B *assertion that a FAIL verdict was obtained* is not a successful application.

For both arms provide equivalent Playwright project setup, a clean empty local participant test file, API documentation, and an authorization-safe setup reference. **Do not hand out the completed `native.spec.ts` and `helper.spec.ts` as solutions to an authoring task.** If participants inspect or copy existing finished code, record that as assistance/reuse; do not count the resulting minutes as an unaided authoring comparison. A read-only reference demonstration can be done separately after the authoring task.

Both arms can use Playwright's requests, assertions, reporters and fixtures. B also gets the pinned generic classifier and its types. Both author the app-specific journey, fixture and observer. Participants may reuse their own shared setup and report that reuse. Artifact controls apply equally to both arms.

**Order:** assign P01/P03/P05 C→B; P02/P04/P06 B→C. Use different fresh project/task markers in the second arm. Record learning/carryover; the two arms are not independent samples.

## 3. Participant tasks and exact start/stop boundaries

Use the packaged [blank observation sheet](../../studies/vikunja-cb/observation-sheet.md) per participant. Record **active human minutes** in each category, with interruption timestamps and separate machine wait.

| Stage | Starts when | Stops when | Include in measurement |
| --- | --- | --- | --- |
| Prerequisites | Installing Node, npm, Docker, Chromium (if missing) | Versions installed and runnable | Both arms benefit; charge once, not twice |
| Environment | Starting disposable local Vikunja and test workspace | API readiness checked | Non-root mount, local port, rate-limit troubleshooting |
| Fixture | Beginning user/project/task creation setup | Unique synthetic fixture functional | Test accounts, reset, unique marker, cleanup |
| Observer | Beginning authorized app API read mapping | Required saved count/fields observed reliably | Token/scopes, schema, trust, missing-read behavior |
| Arm-specific authoring | Beginning the empty C or B spec | Known-correct case and negative verdicts can be run | Native assertions versus B evidence construction/classifier integration |
| Execution wait | Test run submitted | Browser/runner exits | **Machine wait, not developer work** |
| Diagnosis | Participant inspects their observed negative-case evidence | Participant submits expectation, observation, evidence source/limit and next step | Note pauses and assistance separately |
| Repair/retest | Participant corrects their test/observer or disables the deliberate control | New fixture result verified or explicitly UNTESTED | Record the actual change and rerun outcome |

For the **integration task**, participants create their own C/B cases. Both arms confirm the same four conditions through the kit's neutral controls. Duplicate/missing controls require a separate authorized read proving the changed count. The unauthorized control requires an actual HTTP 401. An unfired condition cannot count as PASS.

For the **diagnosis task**, each participant interprets their own observed evidence under the same rubric. Ask without coaching for (i) intended count/owner/project, (ii) actual count/fields, (iii) supporting UI/API read and its limits, (iv) next reproduction step. Score each 0/1, total **0–4**. Record false PASS, wrong diagnoses, missing evidence and unavailable observers.

Do not ask participants to mutate or repair upstream Vikunja source or claim its functionality is broken: the negative controls are **researcher-owned synthetic post-creation mutations**.

## 4. Asynchronous submission

Participants submit **only a de-identified** record: participant ID, experience level, arm order, local app/tool versions, declared prerequisites, stage timing with pauses/assistance, the exact contract and expected/actual observations, raw runner status versus business verdict, unaided 0–4 diagnosis answer, and a sanitized test diff or local report reference. Use the existing [pilot-measurements.csv](pilot-measurements.csv) for actual consented participant observations **only**; keep the original file header-only until data exists. No unredacted trace, token, password, authentication header, customer data or private repo contents in a public form.

A reviewer who did not coach the participant validates evidence, correctness and assistance. Track blocked cases as blocked/UNTESTED as appropriate, with **blank unknown times**, never zero for a missing observation.

## 5. How to evaluate (predeclared)

- **Parity/safety gate:** zero false PASS with an absent required observer or proven contradictory saved read; both arms need reliable authorized evidence.
- **Configuration/authoring:** report **all** stage minutes; compare both *incremental arm-specific* authoring/diagnosis and *full workflow effort* including the shared costs. Do not double-count shared prerequisites or imply B removes them.
- **Correctness:** number of verified passes, valid FAILs, INCONCLUSIVE and UNTESTED, setup blockers, independently correct diagnosis at 4/4, and actual fresh-fixture rechecks. Report individuals and denominators with such a small sample; **no significance claims**.
- **If B equals or underperforms C:** C native recipe is the stronger default; don't assume a helper product is needed.
- **If B meaningfully improves real developer outcomes without losing evidence:** consider another independent app study and a narrowly scoped helper preview. **A dashboard/standalone platform is not justified by this pilot.**
- **Any decision:** maintain `NEEDS CLARIFICATION` until the maintainer reviews real participant data and separately records GO/PIVOT/NO-GO.

## Provisional technical rehearsal

The [study-kit workflow](../../.github/workflows/vikunja-study-kit.yml) checks exact discovery in a clean independent install, starts the participant Compose app, and runs the private [rehearsal](../../tests/vikunja-study/rehearsal.spec.ts) against the exported classifier with four controls and fresh recovery fixtures. The original API fault controller remains in the historical research suite. The rehearsal uses the kit's UI operations for duplicate/missing. The workflow checks container and volume removal and validates that the export stayed intact. It publishes only aggregate check status; raw diagnostic files, including possible Playwright accessibility snapshots, stay on the runner.

Keep rehearsal evidence provisional until distribution terms are approved. Enter only genuine consented developer observations in the ledger.

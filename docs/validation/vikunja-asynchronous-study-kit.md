# UserX: asynchronous C/B developer adaptation — executable study instructions

**Status:** prepared, **not conducted**. No participants, human time measurements, or product GO have been established.  
**Tracking:** [Issue #17](https://github.com/harshjohiya/userx/issues/17) and [readiness issue #12](https://github.com/harshjohiya/userx/issues/12).  
**Scope:** first-project/task outcome verification on an authorized, *disposable local* Vikunja v2.8.0 instance.  
**Arms:** C = strong native Playwright assertions; B = the existing `classifyOutcome()` evidence classifier. **B is research source, not an installable product.**

## 0. What we are and aren't testing

The **primary comparison** is *incremental human effort and diagnostic clarity*, not code length or green Playwright tests. The full research journey already works in [PR #14](https://github.com/harshjohiya/userx/pull/14) and detects researcher-induced bad saved states in [PR #15](https://github.com/harshjohiya/userx/pull/15). Both arms share a hand-written app observer and test fixtures; re-running the completed specs would measure **execution**, not how long new developers take to **integrate** them.

There are two distinct tasks below:

1. **Integration task**: starting from an unimplemented participant spec and the same declared task contract, make a real UI+API outcome check work. Measure prerequisite/fixture/observer work separately from **arm-specific verdict authoring**.
2. **Diagnosis task**: examine a real, predeclared controlled missing/duplicate outcome and explain the cause from the evidence, with an independent rubric. This does not count as fixing a real Vikunja bug.

This initial pilot measures an **incremental comparison within one known app**. It cannot establish integration cost for an arbitrary SaaS app, cross-app reuse, or broad market demand.

## 1. Eligibility, access, consent and safety

The maintainer recruits **two willing developers initially**. Only consider expanding to up to six after checking whether the instructions are workable. Do not assert that participants have been recruited. Capture their Playwright experience (new / intermediate / experienced) and current testing role. Include a strong-Playwright counterexample, not just prospective UserX enthusiasts.

Because the repository is **private**, the maintainer must explicitly authorize how each participant receives permitted, sanitized source code. **Do not make the repository public, send invitations, or expose private code/secrets automatically.** A reviewer may prepare a versioned permitted study copy. Record the exact commit or package hash used. No vendor or customer credentials, external production URLs, real user accounts, or customer data. Obtain consent separately for timings, de-identified notes, and any recording; recordings are optional.

Use the disposable Docker configuration from [`real-app-vikunja.yml`](../../.github/workflows/real-app-vikunja.yml) and the [real-app setup instructions](real-app-vikunja-pilot.md): port **127.0.0.1:3456**, generated service secret, a **writable** throwaway `/db` and `/app/vikunja/files` mount for container UID 1000, synthetic registration only, and cleanup at the end. Participants must not use another Vikunja installation or a remote hostname. Requiring Docker/Chromium is a real prerequisite; report blockers rather than omitting them.

## 2. Before a participant starts: pre-register and freeze the task

The researcher provides the same neutral task sheet, target app version and fixture contract to both arms:

> Log in using a fresh synthetic user; create one uniquely named project and one uniquely marked task; refresh; establish that exactly **one** task with the expected title/marker, creator and project survives, using the refreshed UI plus a **separately authenticated GET /api/v1/projects/:id/tasks** read. Identify missing (0), duplicate (2), and missing required-observer (HTTP 401) evidence accurately.

**Predefined outcome semantics:** correct UI + valid authorized exact API read → PASS. Valid contradictory UI/read → FAIL. Missing or invalid required read → INCONCLUSIVE. Fixture setup not attempted or rejected before the journey → journey UNTESTED. Report Playwright runner status separately from this business verdict. A green B *assertion that a FAIL verdict was obtained* is not a successful application.

For both arms provide equivalent Playwright project setup, a clean empty local participant test file, API documentation, and an authorization-safe setup reference. **Do not hand out the completed `native.spec.ts` and `helper.spec.ts` as solutions to an authoring task.** If participants inspect or copy existing finished code, record that as assistance/reuse; do not count the resulting minutes as an unaided authoring comparison. A read-only reference demonstration can be done separately after the authoring task.

For arm **C**, allow native Playwright APIRequestContext, locator assertions, reporter, fixture and trace functionality. For arm **B**, allow exactly the same Playwright functionality **plus** the existing `experiments/outcome-helper/classify-outcome.ts` API and type definitions. Both must build or adapt the app-specific selector/credential/observer mapping themselves unless the researcher explicitly records that mapping as a **shared pre-installed prerequisite**. Do not give B a more complete prebuilt adapter than C.

**Order:** assign P01/P03/P05 C→B; P02/P04/P06 B→C. Use different fresh project/task markers in the second arm. Record learning/carryover; the two arms are not independent samples.

## 3. Participant tasks and exact start/stop boundaries

Use the [blank observation sheet](vikunja-developer-observation-template.md) per participant. Record **active human minutes** in each category, with interruption timestamps. Never convert test runtime or GitHub Actions elapsed time into developer work minutes.

| Stage | Starts when | Stops when | Include in measurement |
| --- | --- | --- | --- |
| Prerequisites | Installing Node, npm, Docker, Chromium (if missing) | Versions installed and runnable | Both arms benefit; charge once, not twice |
| Environment | Starting disposable local Vikunja and test workspace | API readiness checked | Non-root mount, local port, rate-limit troubleshooting |
| Fixture | Beginning user/project/task creation setup | Unique synthetic fixture functional | Test accounts, reset, unique marker, cleanup |
| Observer | Beginning authorized app API read mapping | Required saved count/fields observed reliably | Token/scopes, schema, trust, missing-read behavior |
| Arm-specific authoring | Beginning the empty C or B spec | Known-correct case and negative verdicts can be run | Native assertions versus B evidence construction/classifier integration |
| Execution wait | Test run submitted | Browser/runner exits | **Machine wait, not developer work** |
| Diagnosis | Participant first opens a fixed redacted negative-case report | Participant submits expectation, observation, evidence source/limit and next step | Note pauses and assistance separately |
| Repair/retest | Participant changes their own test/observer or correctly explains how to correct synthetic fixture | New fixture result verified or explicitly UNTESTED | **Do not call a fixture reset a product bug fix** |

For the **integration task**, participants create their own minimal C/B cases. Both arms must test a known-correct journey and untrusted/absent required observer. Duplicate and missing mutations may be provided by the same *research-only fixture controller*; record the controller as **shared prerequisite**, not evidence of either arm's implementation. The sample research code does not support a general-purpose test adapter or arbitrary site.

For the **diagnosis task**, supply **equally informative** pre-generated, redacted C and B evidence from the *same types of seeded faults*. Ask without coaching: (i) the intended count/owner/project, (ii) actual count/fields, (iii) which UI/API read supports and limits the conclusion, (iv) the next reproduction/re-run step. Score each 0/1, total **0–4**. Keep false PASS, wrong diagnosis, absence of source evidence and unavailable observer as first-class outcomes. A participant who only says “the test failed” has not diagnosed the business outcome.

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

**No participant has been observed as part of preparing this study package. No timers, registrations, or invitations were triggered.**

# Vikunja integration burden audit — static baseline for C versus B

**Date:** 2026-11-16  
**Status:** researcher-authored source audit, **not** an observed developer study or human effort comparison.  
**Target:** unmodified Vikunja v2.8.0 running locally, as established by merged [PR #14](https://github.com/harshjohiya/userx/pull/14) and [PR #15](https://github.com/harshjohiya/userx/pull/15).  
**Product verdict:** **NEEDS CLARIFICATION**.

## What we can actually measure now

We have working source for both arms on the **same real-app UI journey, synthetic fixtures, and authorized API read**. We can audit existing code and integration constraints without inventing minutes spent authoring it. The new reproducible `npm run audit:vikunja:integration` command prints per-file line counts, import counts and SHA-256 fingerprints and checks that the key native/helper scenarios and shared observer remain in both arms.

| Code category (existing files on main before this audit) | Arm | Source lines |
| --- | --- | ---: |
| `experiments/real-app-vikunja/vikunja.ts` (UI login, project/task creation, authorized read) | **Shared: C and B** | 161 |
| `experiments/real-app-vikunja/fault-fixtures.ts` (authenticated test-only mutations) | **Shared: C and B** | 95 |
| `tests/real-app-vikunja/native.spec.ts` and `fault-native.spec.ts` | **C-only test specs** | 64 |
| `tests/real-app-vikunja/helper.spec.ts` and `fault-helper.spec.ts` | **B-only test specs** | 59 |
| `experiments/outcome-helper/classify-outcome.ts` | **B classifier** | 58 |
| Existing config, runners and evidence gates (6 files, not a shipping product) | **Shared research harness** | 261 |

**Derived counts (static source inventory only; NOT the task being measured):** the shared application/fixture adapter alone is **256 lines**. C-only test specs are **64 lines**; B-only specs plus the classifier are **117 lines** (59+58), **53 more source lines** than C specs *in this existing repository snapshot*. That arithmetic is NOT the number of lines a participant must write: the 58-line helper is a pre-existing reusable implementation, the two specs are different in style, and both arms reuse researcher-written app adapters. Do not treat this difference as a productivity penalty or a fair build-cost measure. This is a **static line count**, not the amount of code a user must copy, a fair estimate of engineering effort, or evidence that B is slower to use. Both arms use the same 256-line real-app adapter/fixtures and the same research test infrastructure. The 58-line classifier was written before this integration and might be reusable across applications, but that reuse has **not yet been evaluated independently**.

No measured difference in developer effort follows from these counts. TypeScript code size, Playwright runtime and engineering labor are not interchangeable metrics.

## Outcomes already independently verified

- [Real-app positive/missing-observer CI](https://github.com/harshjohiya/userx/actions/runs/43864660585): a correct task can be checked after reload via UI and authorized HTTP read; a missing observer remains INCONCLUSIVE.
- [Real-app controlled-fault CI](https://github.com/harshjohiya/userx/actions/runs/43867031514): strong native Playwright and the helper both detect deliberately inserted duplicate and missing saved-task states; zero accepted false PASS across those controlled cases.
- These are **researcher-induced** defects, not actual Vikunja bugs, and the saved-state observation is an app HTTP API read rather than a separately queried SQL database.

## Recorded adaptation friction (no fabricated durations)

Four genuine engineering setup issues were observed during initial CI work: the non-root container needing writable storage mounts, the Playwright title filter selecting no tests, Vikunja's account-registration rate limit, and a wrapper variable-name failure. Details and corresponding CI links are in [the verified real-app report](real-app-vikunja-results.md).

These are **shared test-harness/setup problems**, not demonstrated shortcomings solved by B. We have **no accurately timed history** of developer authoring, fixture setup, read-observer integration, or root-cause diagnosis. We cannot reconstruct those minutes from commits or CI job duration. Leave those observations empty, not zero, in any study table.

## Fair next measurement — still required

The next actual comparison needs developers adapting an **authorized, non-toy app**, ideally in a crossover study so each participant attempts C and B on equivalent fresh, independently configured workflows, with randomized arm order or counterbalancing:

1. Pre-register the same meaningful creation contract, account/tenant scope, missing/duplicate controls and observer trust requirements. Require synthetic data and explicit staging/local authorization.
2. Time **installation, environment, fixtures, observer construction, journey authoring, diagnosis, repair/rerun and assistance separately**, noting the tester's prior Playwright expertise. Do not count shared setup twice.
3. Give C a fully capable native Playwright recipe, **not** a toast-only straw man. Give B the existing helper API with equivalent documentation; count setup and any changes to the observer adapter.
4. Keep raw Playwright PASS/FAIL/skips separate from business verdict PASS/FAIL/INCONCLUSIVE/UNTESTED; independent reviewers judge correctness/diagnostic understanding without coaching.
5. Record failed attempts, false PASS, lack of required reads, counterexamples and maintenance cost. Do not conclude B wins simply because B's negative-verdict assertion tests are green.
6. Add actual consented participant observations to [`pilot-measurements.csv`](pilot-measurements.csv) using the existing protocol. **Currently zero participants and no measured human minutes.**

Possible stop criterion: if C is just as easy to integrate and diagnose, select **Option C (native recipe)**, not a new platform. If B prevents repeated mistakes or reduces genuinely observed integration/diagnosis work despite new dependency cost, consider a bounded reusable helper as the first feature. A dashboard requires separate recurring reviewer need.

## Decision and next action

**Technical defect detection: parity, not helper superiority. Product assessment: NEEDS CLARIFICATION.**

This audit is an evidence-integrity checkpoint: it makes the identical observer burden and the additional classifier surface explicit, while giving an automatable baseline for future commits. It **does not complete** Issue #12's developer-time or firsthand-user evidence blockers. Request an observed outside-developer adaptation study before making a product GO; if recruitment remains impossible, explicitly label a limited developer preview as **experimental**, not validated.


## Reassessment: what was wrong with the previous task (2026-11-17)

The first version of this task measured **code inventory** instead of actual **developer integration effort**, while its title and tracking language could be misread as measuring productivity. The static audit CI proves only that files are present and have been counted; the string checks in `audit-vikunja-integration.mjs` are **structural smoke checks**, not functional checks or evidence that a participant completed a task. CI passing cannot establish usability.

A more serious comparison bias would arise if a participant simply runs the already completed native and helper specs or copies the pre-written `vikunja.ts` read adapter without disclosure. That measures their ability to run existing examples, **not** the engineering effort to implement an outcome check on a real app. We also have no participant sessions, setup times, or diagnosis minutes.

**Correction:** this PR now includes the [asynchronous study kit](vikunja-asynchronous-study-kit.md) and [blank observation template](vikunja-developer-observation-template.md). Both specify the same predeclared contract, safe local environment, blank-start authoring, equal access to Playwright/observer documentation, counterbalanced arm order, separate shared/setup versus incremental costs, uncoached diagnosis and explicitly labeled outcome verdicts.

**Remaining blocker:** no independent developer has performed either task. Without actual consented records, the valid research conclusion is still only **technical C/B parity** on the controlled scenarios, with no empirical evidence that B saves effort. `pilot-measurements.csv` must remain header-only until real sessions exist. Do not merge this PR claiming measured B/C productivity.

**Actionable next step:** after maintainer review and merge, recruit a small permissioned group for the *asynchronous* study in [Issue #17](https://github.com/harshjohiya/userx/issues/17). Publishing the study kit is preparatory work only.

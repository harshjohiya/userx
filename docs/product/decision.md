# UserX product direction — working decision record

**Status:** Proposed / needs validation  
**Updated:** 2026-11-13

## Mission
Help small software teams find significant product failures before they waste user time, data, or trust. Launch a 100% open-source, free-to-use core with a CLI and optional local web view.

## Initial hypothesis: AfterSave (working name)
A narrow Playwright-based outcome check for one important create-record flow: verify that the expected persisted record exists exactly once, including after the application experiences an interrupted request and a user-initiated retry.

**This is a candidate, not a final product approval.** Validation must establish value relative to ordinary Playwright and fault-injection tooling.

### First audience
Solo developers and teams of 1-5 engineers running an early-stage browser-accessible SaaS with test accounts and a controllable staging/local environment.

### Intended user value
One explicit intent → request/failure condition → owner-defined observation → inspectable verdict. Avoid relying on a success toast or model-generated judgment.

### What is included in the smallest proposed proof
- One non-streaming JSON POST create action, with stable test correlation.
- Passing normal baseline.
- Request blocked before dispatch and explicit recovery.
- Request completed upstream but browser response withheld, followed by application recovery.
- Independent observation of actual record count and content within a bounded window.
- Run manifest, clear PASS/FAIL/INCONCLUSIVE/UNTESTED semantics, and local evidence.
- Run without model, paid API or hosted account.

### Excluded
General synthetic user populations; predictive conversion; automatic UX verdicts; autonomous test authoring; multi-tenant scanning; arbitrary third-party production sites; native mobile; payment settlement; universal workflows; custom browser engine; cloud test farm.

## Alternatives to benchmark
1. A clear manual reproduction guide and API query.
2. Ordinary Playwright fixture + assertions + network routing.
3. Existing failure injection (notably chaosbringer) and off-the-shelf reporting.
4. Other user-testing frameworks where applicable.
If a 20-40 line recipe already solves the problem equally well, do not create a new wrapper. Consider a reusable open-source example or upstream contribution.

## Validation gate (proposed thresholds, not market evidence)
- Around eight discovery conversations, six hands-on evaluations.
- >=4/6 users configure a valid contract for their own app without project maintainers doing it for them.
- Approx. 50% improvement in setup + diagnosis time relative to a competent existing recipe.
- >=3/6 reuse after a subsequent real change.
- Benchmarks never label unfired faults, missing/invalid probes, or unsupported cases as PASS.
If the advantage does not appear: narrow scope, switch to a stronger problem, or contribute upstream.

## Competing concepts
TenantTwin (explicit tenant/role access matrix), FixtureForge (reduce failing real input to small regression fixture), TestCred (evaluate test sensitivity), ImportReceipt (import reconciliation). None are rejected permanently.

## Non-claims
This is not a scientific estimate of bug prevalence, real human UX outcomes, user demand, or developer willingness to install. Research stories provide qualitative motivation, not generalizable market statistics.

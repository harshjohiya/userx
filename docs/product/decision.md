> **Historical document, retained in place for provenance and existing links.** Superseded for current direction by [product](../product.md) and the canonical documents linked from README. Commands, architecture commitments and mandatory Spec Kit phases below are historical proposals, not current instructions.

# Why this product candidate? — UserX decision record

**Status:** historical AfterSave candidate / **NEEDS VALIDATION**. The canonical current research benchmark is [first-project/task outcome verification](first-use-case-scope.md), pending maintainer review.  
**Last updated:** 2026-11-14.  
**Important:** A repository plan is not an approved product specification.

## 1. Our actual goal

Build a 100% open-source, free-to-use product that helps solo founders and small engineering teams find costly failures in their applications before users encounter them. It should give developers a concrete reason to **rerun it** after changes, with reproducible evidence and straightforward local setup.

We originally considered broad human-like browser agents, synthetic users, user testing, general engineering testing, and hybrid approaches. Research suggested that generic agent navigation and browser QA are already crowded. Synthetic behavior is not a reliable substitute for real human demand. A **narrow engineering problem with user-visible consequences** is a more defensible first experiment.

## 2. Historical candidate: AfterSave (working name)

> **Promise to test:** "When an important create action says it worked, check whether exactly one correct record exists—even when the request fails or is retried."

**User:** developer at a small browser-based SaaS with an important create-record workflow and a safe test environment.

**Scenario:** A proposal submission shows an error when its response is lost. The user retries, and the backend creates a second proposal. The test reads actual saved records, identifies two where one was expected, and produces evidence.

See [plain-language overview](overview.md) and [worked demonstration](../demo-walkthrough.md).

This is **not** a general "simulate 100 people visiting your website" product. It does **not** claim to measure human conversion, predict churn, or infer undocumented business rules.

## 3. Why this might deserve a new tool

- Some important failures occur *after* a user clicks a button: lost saves, duplicates, stale or misleading success messages.
- Playwright can exercise the UI, but a developer must still define the correct saved outcome, failure mode, and observation.
- Our proposed value is **less work to configure and diagnose** a trustworthy outcome check.
- A successful test can be rerun in development or CI with known expected behavior.

**Critical counterargument:** Playwright already supports much of this. Chaos/fault-injection tools already exist. We must compare against **well-written existing recipes**, not straw-man basic tests.

## 4. Proposed separate AfterSave research spike (not the canonical first benchmark)

One non-streaming create-record JSON POST, with:
- Fresh synthetic fixture and unique correlation marker.
- Normal baseline.
- A request blocked before it reaches the server, followed by an app-owned recovery.
- A request allowed upstream with its browser-visible response withheld, followed by an app-owned recovery.
- Independent read of resulting test-state records.
- Expected count, owner and content.
- Evidence of which faults happened.
- Bounded PASS / FAIL / INCONCLUSIVE / UNTESTED results.

**Outside the candidate MVP:** arbitrary sites, real payments, live data, general agent orchestration, autonomous test generation, synthetic persona populations, universal workflows, dashboards requiring server accounts, and commercial conversion predictions.

## 5. Alternative starting concepts

| Candidate | Strength | Why not first (yet)? |
| --- | --- | --- |
| **AfterSave** | Clear saved outcome; deterministic, narrow and local | Observer setup may be as much work as plain Playwright |
| **TenantTwin** | Detect missed cross-tenant permission rules | Requires explicit policy coverage and carefully isolated identities |
| **FixtureForge** | Shrinks real failing CSV/JSON data into regression fixtures | Might be highly valuable, but repeat demand needs discovery |
| **TestCred** | Checks whether generated tests really detect changes | Mutation and assertion-testing tools already exist |
| **ImportReceipt** | Explain which imported records were created, skipped or rejected | Domain-specific policies; many existing import tools |
| **HumanLoop** | Connect real user-observed friction with engineering checks | Recruitment and real human evidence cannot be automated away |

None of these is approved. We should choose the one that real developers have urgent repeated work for, not one that looks most exciting in an architecture drawing.

## 6. The decisive comparison

Have developers perform the **same exact outcome test** with:
1. A competent manual reproduction and test query.
2. Plain Playwright fixtures, routing, assertions, and traces.
3. Existing fault-injection tooling, where relevant.
4. A thin experimental UserX outcome-check interface.

Measure **total** setup + fixture creation + observer configuration + debugging + report understanding. A nice UI alone is not differentiation.

## 7. Proposed go/no-go thresholds

These are intentionally chosen evaluation thresholds, **not measured findings**:
- Interview approximately 8 relevant developers and run 6 comparative sessions.
- At least **4/6** can configure a valid contract on their own application without the research team implementing it.
- Roughly **50%** median reduction in setup and diagnosis time versus a well-documented existing recipe.
- At least **3/6** reuse the test after a meaningful subsequent code change.
- All benchmark conditions with missing faults, invalid observers, or unsupported execution avoid a false PASS.
- Developers say, and behavior supports, that the tool is worth installing rather than copying a recipe.

**GO:** proceed with an explicit Spec Kit feature spec, architecture review, and implementation PR.  
**NEEDS CLARIFICATION:** refine one narrow blocker and rerun targeted validation.  
**KILL / PIVOT:** if a generic wrapper adds no value, publish an open-source example or upstream contribution; consider FixtureForge or another stronger pain.

## 8. What we know and what we do not

**Evidence:** the [original-source index](../research/evidence-index.md) contains qualitative reports of duplicates, unsaved edits, and misleading success states, and links to competitors.

**Inference:** observable, repeated tests might be a better open-source adoption path than synthetic personas.

**Unvalidated assumptions:** founders face the particular problem frequently enough; will configure observers; will return weekly; UserX would beat Playwright; the proposed CLI deserves its own GitHub repository.

## 9. Decision log

- **2026-11-13:** AfterSave documented as a **candidate** based on research. No validation completed.
- **2026-11-14:** Reframed docs to distinguish the broad UserX vision from this candidate and to explain its user experience first.
- **Pending:** Formal Spec Kit assessment; benchmark evidence; maintainer GO / PIVOT / KILL decision.

**Scope update (2026-11-16):** This older proposal remains useful as a distinct lost-response/retry negative-control hypothesis. The [current PRD](prd.md) and merged six-case B/C baseline use a first-project/task journey as the initial research benchmark. Neither is an approved product feature or GO. Do not run an AfterSave experiment as a replacement for same-app real-world adaptation or target-user evidence. The original 2026-11-13/14 decision chronology is retained above for provenance.

**Related:** [Product overview](overview.md) · [Architecture](../architecture.md) · [Roadmap](../roadmap.md).

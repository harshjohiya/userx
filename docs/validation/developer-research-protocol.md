# Developer discovery protocol: outcome checks beyond Playwright

**Status:** study plan only; no participants recruited or interviewed. The assessment remains **NEEDS CLARIFICATION**. Use with the [real-application pilot](real-application-pilot.md) and the audited [native baseline](playwright-baseline-results.md).

## Recruitment and screening

Recruit **6–8 developers** who currently build or maintain a browser SaaS product. Seek roughly 4–5 people who own Playwright or comparable end-to-end tests and 2–3 who own releases but have little or no end-to-end coverage. Prefer solo developers and teams of 1–5 engineers, while recording team size rather than excluding a useful counterexample. Include people who believe their current Playwright setup works well. Avoid recruiting only from UserX supporters or only from teams with a known save defect. Do not treat this small purposive sample as a prevalence estimate.

Screen with these questions before scheduling; record answers and exclusion reasons:

1. What browser SaaS application and user workflow do you personally maintain? What is your role, team size, and testing responsibility?
2. Which browser/API testing tools do you use now, and when did you last write, change, or diagnose one of those tests?
3. Can you describe a recent create/update workflow you can safely test with synthetic data on a local or staging instance? Is there a permitted read-only API or test query for its saved state?
4. Would you be able to show a redacted current test or test report, and, for an optional follow-on pilot, adapt a test in that safe environment? An interview does **not** require pilot eligibility.
5. Are production/customer data, live payments, or an unauthorized target the only available environment? If yes, interview only; do not run a pilot there.

Record Playwright familiarity, available observer, and whether the respondent had a relevant incident in the past six months. Do not screen out people with no incident: their experience is disconfirming evidence. Obtain consent for notes, timing and any recording separately. Assign participant IDs; keep names, contact details and raw recordings outside this repository. Ask participants to redact credentials and customer information before showing artifacts.

## Neutral interview (25–30 minutes)

Use the same core prompts in order. Ask for the **last concrete instance**, timeline and artifacts before asking for opinions. Do not introduce UserX or a preferred architecture until the closing question. Permit “none” and “current tools are sufficient.”

1. Walk me through the last important browser workflow you tested or released. What outcome did you need to establish, and how did you check it?
2. Show or describe the current test, fixture and report for that workflow. What does a green result actually prove? What remains unchecked?
3. In the last six months, was there a user-visible success that did not match the saved or downstream result, or a failure your tests missed? What happened, when was it discovered, and what was the impact? If none, what has worked well?
4. For that example, who decided the expected business result? Which fields, counts, owner or tenant rules were hard to specify? What disagreements or changes occurred?
5. How would you independently read the saved result today? What access, authentication, isolation, fixture setup, eventual-consistency wait or cleanup would that require? Which part is uncertain or unsafe?
6. Think of the last failing or flaky end-to-end test. How did you find the cause, use a trace/report/log, and decide whether the app or test was wrong? Roughly how much hands-on time did it take?
7. After a genuine application fix, how did you rerun and retain the check? What had to be edited or reset? When was it next run?
8. What existing Playwright documentation, fixtures, helpers or templates already solve these tasks? What would you copy again, and what would you avoid installing?
9. If you could remove one repeated step from this workflow, which one and why? Would a documented recipe, a small Playwright helper, or a separate CLI/viewer change your behavior? What evidence would make you choose it?

Probe for dates, actual frequency, consequences, exact failed assertion, who wrote the read adapter, and how much help was needed. Label estimates as estimates. Do not translate “I would use it” into observed adoption.

## Interview note and synthesis rules

For each participant record: ID/cohort, app type and team size, current tool/version if known, most recent concrete incident or explicit absence, source artifact reference, business expectation, observer feasibility, fixture effort, diagnosis and rerun account, current solution strengths, quotes only with consent, contradictions, and pilot eligibility. Distinguish **observed artifact**, **participant recollection**, **participant estimate**, and **researcher inference**. Maintain a de-identified contradiction log, including strong existing Playwright practice and no-pain cases. Summarize themes by participant ID with denominators; never present this sample as representative demand.

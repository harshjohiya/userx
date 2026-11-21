> **Historical document, retained in place for provenance and existing links.** Superseded for current direction by [product](product.md) and the canonical documents linked from README. Commands, architecture commitments and mandatory Spec Kit phases below are historical proposals, not current instructions.

# Demo walkthrough — detecting a bug the UI misses

> **Illustrative design, not implemented.** ProposalPad is a proposed demo app; no claim is made that these commands or results have been executed.

## Demo application

ProposalPad is a deliberately small SaaS example with a **Create Proposal** form, a backend POST endpoint, a test-only read API, and a local test database.

Ship two demonstrative backend variants later:
- **Buggy:** each submission unconditionally inserts a new proposal.
- **Fixed:** the application itself uses an operation identifier to prevent duplicates on retry.

UserX does **not** add idempotency to the app. It helps the developer observe the missing behavior.

## Step 1 — Define success

A founder says: **One intention to create a proposal must create exactly one correct proposal, even when a response is lost and the user retries.**

She supplies an authorized test account, a unique run marker, browser steps, a request matcher, and a read-only test observer that can retrieve saved proposals by marker.

## Step 2 — Prove the baseline

With fresh synthetic fixtures:
- Browser fills the title and clicks Create.
- Application displays a confirmation.
- Observer finds **one** correct proposal with the declared title and owner.
- Normal-case result: **PASS** for these specific assertions.

## Step 3 — Lose the browser-visible response

Use a *different fresh marker* for this test.

~~~text
Browser: POST /api/proposals  ------>  Backend: insert proposal #1
                                  <---  Backend prepares response
Browser: response withheld [controlled fault]
Browser: app displays a recoverable error
Browser: user clicks Retry
Browser: POST /api/proposals  ------>  Backend: inserts proposal #2 [BUG]
Observer: query test database by unique marker -> 2 matching records
~~~

Important: upstream HTTP response alone is **not evidence of durable commit**. A separate observer checks the persisted outcome. If the selected fault did not fire, the case is not allowed to pass.

## Step 4 — Show a useful result

Example output (proposed):

~~~text
USERX — OUTCOME CHECK
Scenario: Create proposal
Trial: Lost response followed by application retry
Expected: exactly one persisted record
Observed: two records with the same run marker
Verdict: FAIL
Why: the second attempt duplicated an already completed operation
Evidence: request match, fault record, retry trace, observed records
Reproduce: userx run create-proposal --case lost-response
~~~

The report contains precise timestamps, test source and environment, run ID, and limitations; any sensitive values must be redacted before sharing.

## Step 5 — Fix, then rerun

The developer changes **her own backend** to make duplicate requests safe, reruns with fresh test fixtures, and verifies that the selected cases now create exactly one correct record.

This is regression evidence. It is **not** proof that the whole product is bug-free or that real people will prefer it.

## What the different verdicts mean

| Observation | Verdict |
|---|---|
| All expected records/fields match and test guards are valid | **PASS**, bounded to declared test |
| Two records exist where exactly one is required | **FAIL** |
| The fault did not fire or saved state cannot be read | **INCONCLUSIVE** |
| The case was never attempted | **UNTESTED** |

## What makes this a plausible developer tool

The product's value would not be the network interruption itself—Playwright and other tools can do that. It would be **a quicker, safer way to specify the important outcome and interpret the combined UI/network/data evidence**. The 14-day validation phase must prove that improvement.

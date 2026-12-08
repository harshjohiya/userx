# Async recruitment and screening — study coordinator only

**Draft outreach only. No one has been contacted or enrolled.** This file is NOT included in the participant package; it is a coordinator document. Before invitations, approve study distribution and a consent procedure. The UserX repository is **private**; don't expose it, invite GitHub accounts or change visibility without explicit authorization.

## Short neutral invitation (copy/edit only after approval)

Subject: Request for feedback on a browser-testing workflow (unmoderated research)

We're comparing two ways of testing whether a SaaS create/update action actually saved the intended state: a complete native Playwright test and a small evidence-classification helper. We're looking for developers who build or maintain web applications and have recent experience writing or debugging browser tests.

The study uses a disposable, self-hosted example application, synthetic accounts and a pre-specified task. You can complete it asynchronously. We ask you to record active setup and diagnosis time and share only de-identified notes and redacted code/results. Both approaches are valid outcomes, including preferring standard Playwright. Participation is voluntary, and no production or customer systems are involved.

Would you be interested in reviewing the exact task, prerequisites and privacy terms before deciding whether to participate?

## Short screening record (ask before sharing private code)

- Are you currently responsible for a browser-based app or test suite? Which role and approximate team size?
- Familiarity with Playwright / comparable browser tooling? When did you last write or debug an end-to-end test?
- Do you have a computer with Docker Desktop/Engine, Node 24+ and Chromium available?
- Can you run a **local-only** disposable example application with synthetic data?
- Can you consent to recording **your own measured stage timings** and de-identified feedback (no screen recording required)?
- Have you already seen the completed UserX Vikunja adapter/fixtures? If yes, record pre-exposure and consider another participant.

Do **not** screen for "likes UserX" or reported failures; retain strong native-Playwright users as counterexamples. Consider a first two-person feasibility round with one B→C and one C→B, then re-evaluate if up to six is worthwhile.

## Coordinator procedure

1. In [Issue #17](https://github.com/harshjohiya/userx/issues/17), approve the classifier, permitted recipients, private delivery and submission channels, consent text and retention period. Keep recipient identities in the coordinator's private consent record. Keep the repository private. Obtain explicit authorization before outreach, distributing source or granting GitHub access.
2. Export from the reviewed clean commit with `node scripts/export-vikunja-study-kit.mjs`, then rerun with `--verify`. Verify the manifest's source commit, classifier SHA-256 and per-file hashes. Deliver only the manifest, pinned source, unfinished starters, README, empty observation sheet, Compose and Playwright configs, package and lockfile, and gitignore. Inspect content before sharing. Keep the full repo, research-only adapters, raw results and private records out of delivery.
3. Verify Node 24+, npm, Docker Compose, Chromium capability and free local port 3456. Offer the same neutral app references, prerequisites, fixtures and observer contract in both arms.
4. Ask for voluntary consent to de-identified effort timings, feedback and redacted test evidence before collecting anything. Explain who can see the submission, how to withdraw and when deletion occurs. Record consent and the assignment privately (P01 C then B, P02 B then C). Obtain separate consent for any recording.
5. Run the two asynchronous sessions with separate fresh fixtures. Record hands-on time, machine wait, prior knowledge, assistance and unfinished work. Record actual correction and rerun evidence. Ask for a diagnosis before coaching.
6. Receive the consented, redacted observation sheet and reviewed diff or evidence summary through the maintainer-approved direct private transfer to the coordinator and assigned reviewer. Exclude credentials, JWTs, auth headers, personal or customer data, raw logs, container dumps and all Playwright artifacts. `error-context.md` can contain page text even with trace, screenshots and video disabled.
7. Have a reviewer who did not coach the participant score the 0–4 rubric and verify activation, business verdict and raw runner status. Enter only genuine consented measurements in the ledger and use blank values for missing timings.
8. Proposed retention is up to 30 days after review for private submissions and the contact/consent mapping, with earlier deletion on withdrawal as specified during consent. Confirm the window before collecting data. Remove local synthetic containers and raw artifacts after the session. Retain only approved de-identified findings in GitHub.
9. Post accepted evidence to [Issue #17](https://github.com/harshjohiya/userx/issues/17) and revisit the product decision in [Issue #12](https://github.com/harshjohiya/userx/issues/12) after review. Record blocked or incomplete recruitment and negative findings.

## What is not validated by a prepared package

Package lint, Docker startup, or existing outcome tests do NOT establish that developers complete the assignment, save setup time, adopt the helper, or need a dashboard. Product assessment stays NEEDS CLARIFICATION.

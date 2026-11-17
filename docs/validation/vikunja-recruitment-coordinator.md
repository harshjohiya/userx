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

1. Obtain explicit authorization for sharing a sanitized subset of the **private** repo. Do not distribute a GitHub branch or repository access by default.
2. Review `studies/vikunja-cb` and its export manifest for accidental solutions, personal information, origin/port deviations or unneeded files.
3. Export the study kit using `node scripts/export-vikunja-study-kit.mjs`; review the output before sending by an approved channel. CI artifact access is permission-limited; do not post public download links.
4. Privately record consent, participant pseudonym and assigned order (P01 C→B; P02 B→C), without entering names/emails in repo.
5. Give both arms the same neutral contract, app documentation and readiness expectations; do not give either the repo's completed C/B solutions.
6. Have participants complete the kit asynchronously. Keep actual stage timings; record interruptions, prior knowledge/LLM use, and assistance. Never infer time from git commits or test CI durations.
7. Have someone who did not coach the participant review the de-identified diagnosis with the 0–4 rubric. Distinguish business verdict from raw test runner status.
8. Preserve only approved de-identified aggregated findings in the repo. Keep sensitive artifacts outside GitHub and delete under the agreed retention rule.
9. Link actual observations to [Issue #17](https://github.com/harshjohiya/userx/issues/17); re-evaluate [Issue #12](https://github.com/harshjohiya/userx/issues/12) only after review. If no volunteers participate, state **no study results**.

## What is not validated by a prepared package

Package lint, Docker startup, or existing outcome tests do NOT establish that developers complete the assignment, save setup time, adopt the helper, or need a dashboard. Product assessment stays NEEDS CLARIFICATION.

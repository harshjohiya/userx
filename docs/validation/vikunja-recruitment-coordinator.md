# Async recruitment and screening — study coordinator only

**Draft outreach only.** The [maintainer approved a restricted evaluation policy](https://github.com/harshjohiya/userx/issues/17#issuecomment-7510280194). Individual recipients and the exact delivery channel still need confirmation. Keep this coordinator file outside the participant package and the repository private.

## Short neutral invitation (copy/edit only after approval)

Subject: Request for feedback on a browser-testing workflow (unmoderated research)

We're comparing two ways of testing whether a SaaS create/update action actually saved the intended state: a complete native Playwright test and a small evidence-classification helper. We're looking for developers who build or maintain web applications and have recent experience writing or debugging browser tests.

You would complete two testing exercises asynchronously on a disposable application with synthetic data. With your explicit consent, we would collect your hands-on timings, de-identified feedback and redacted test evidence through a private channel. Participation is voluntary and you can withdraw without penalty. We retain private submissions and consent records for up to 30 days after review and remove identifiable submissions sooner on withdrawal where applicable.

Would you be interested in reviewing the exact task, prerequisites and privacy terms before deciding whether to participate?

## Short screening record (ask before sharing private code)

- Are you currently responsible for a browser-based app or test suite? Which role and approximate team size?
- Familiarity with Playwright / comparable browser tooling? When did you last write or debug an end-to-end test?
- Do you have a computer with Docker Desktop/Engine, Node 24+ and Chromium available?
- Can you run a **local-only** disposable example application with synthetic data?
- Can you consent to recording **your own measured stage timings** and de-identified feedback (no screen recording required)?
- Have you already seen the completed UserX Vikunja adapter/fixtures? If yes, record pre-exposure and consider another participant.

Do **not** screen for "likes UserX" or reported failures; retain strong native-Playwright users as counterexamples. Consider a first two-person feasibility round with one B→C and one C→B, then re-evaluate if up to six is worthwhile.

## Coordinator checklist

- [ ] Confirm the maintainer's two individually selected, eligible recipients and exact delivery channel. Send only the frozen `generic-core-cb-v1` kit by direct private email or individually access-restricted link. Limit use to this evaluation, prohibit redistribution, and keep repository access private.
- [ ] Use the [frozen snapshot](https://github.com/harshjohiya/userx/issues/17#issuecomment-7509699240) at `04fb99f94d1c591f9a8366b34665c1f53017bc46`. Verify the manifest, committed-source flag and per-file checksums before delivery. Confirm Node 24+, npm, Docker Compose, Chromium and local port 3456. Review the completed technical rehearsal and any actual setup blockers.
- [ ] Obtain explicit voluntary consent before collecting timing or feedback. Explain withdrawal, permitted access and retention. Keep identities and consent private. Use P01 C then B, and P02 B then C, with fresh fixtures. Any screen or audio recording requires separate permission.
- [ ] Receive the completed sheets, de-identified feedback and reviewed, redacted evidence privately. Exclude credentials, personal information, raw diagnostics and sensitive data. Have an independent reviewer score the evidence and record genuine hands-on time separately from machine wait. Leave missing times blank.
- [ ] Retain private submissions and consent records for at most 30 days after review, with earlier deletion of identifiable submissions upon withdrawal where applicable. Keep only approved de-identified findings in GitHub and remove local raw artifacts. Record accepted outcomes, incomplete attempts and negative findings in [Issue #17](https://github.com/harshjohiya/userx/issues/17) before considering the product decision in [Issue #12](https://github.com/harshjohiya/userx/issues/12).

## What is not validated by a prepared package

Package lint, Docker startup, or existing outcome tests do NOT establish that developers complete the assignment, save setup time, adopt the helper, or need a dashboard. Product assessment stays NEEDS CLARIFICATION.

# UserX qualitative research and competitor starting points

**Status:** Source index, not a systematic review. Read original sources; re-verify dates and project versions before citing updated claims.

## Founder / engineering incidents
- Outline lost edits and reauthentication: https://github.com/outline/outline/issues/12106
- Outline conflicting saved state: https://github.com/outline/outline/issues/13464
- Gutenberg duplicate attachment after response loss: https://github.com/WordPress/gutenberg/issues/80741
- Cal.diy booking accepted without calendar event: https://github.com/calcom/cal.diy/issues/28397
- Invoice Ninja misleading billing outcome: https://github.com/invoiceninja/invoiceninja/issues/12070
- dotCMS CSV Excel encoding: https://github.com/dotCMS/core/issues/36508
- Twenty duplicate import behavior: https://github.com/twentyhq/twenty/issues/27788
- Three-person SaaS team manually testing release workflows: https://www.reddit.com/r/SaaS/comments/1pppn9u/saas_founders_how_do_you_test_user_flows_without/
- Pronto booking concurrency report: https://www.indiehackers.com/post/two-customers-almost-booked-the-same-appointment-slot-in-my-saas-heres-the-one-line-bug-that-caused-it-c3db6243d6
- Founder support incident: https://webdigitize.com/blog/one-support-call-four-bugs-a-postmortem-on-our-ai-website-builder

These cases establish plausible failure modes, not population prevalence or measured demand for UserX.

## Relevant tools and prior art
- Spec Kit: https://github.com/github/spec-kit
- Playwright: https://github.com/microsoft/playwright
- Browser Use: https://github.com/browser-use/browser-use
- Stagehand: https://github.com/browserbase/stagehand
- OpenUser: https://github.com/manalkaff/openuser
- browser-qa: https://github.com/cskwork/browser-qa
- Testronaut: https://github.com/mission-testronaut/testronaut-cli
- TestSprite: https://github.com/TestSprite/testsprite-cli
- MiroFish: https://github.com/666ghj/MiroFish
- chaosbringer: https://github.com/mizchi/chaosbringer
- Ghostwalk: https://ghostwalk.app/
- Tookii: https://www.tookii.ai/

## Research questions
1. How many real early-stage SaaS founders identify response-loss retry duplication as an urgent issue?
2. Can the proposed CLI save meaningful time over ordinary Playwright plus existing chaos tools?
3. Is the independent observer trustworthy and simple to configure for the target stacks?
4. Will developers rerun the contract during ordinary work?
5. Is it a standalone tool or better a reusable Playwright package/example?

Keep new evidence with dates, repository versions, confidence classification, and negative examples. Do not claim an external benchmark has been run unless reproducible evidence is committed.

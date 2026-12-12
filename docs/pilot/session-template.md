# Pilot session record and feedback

Copy this template to the approved private collection location after consent. Use a participant code, a sanitized app label, and the pinned revision. Leave unmeasured values blank. Record blocked, abandoned, failed, and inconclusive attempts alongside successful attempts. Use one worksheet per onboarding attempt and a fresh fixture for reruns.

## Session and consent

| Field | Record |
| --- | --- |
| Participant code and session date | |
| Candidate version and exact Git commit | |
| Windows and Node versions | |
| App type and synthetic objective | |
| Mode and order of attempts (manual or AI-assisted) | |
| Existing Node, Chromium, npm cache, or Codex setup | |
| Local test authorization confirmed | |
| Consent to participant notes, report, or screenshot (record each separately) | |
| Outcome of the session (completed, blocked, or abandoned) and where it stopped | |

## Times and counts

Enter elapsed seconds or an explicit timestamp for each measured milestone. Measure the modes separately. Count each dashboard click, fill, or selection that advances setup or corrects an entry. Count review decisions separately. Report waiting for installation, model responses, and help in the time they occurred.

| Measurement | Record |
| --- | --- |
| Authorized checkout to Projects ready | |
| Connect application to configuration saved | |
| Assistant response time and tool calls, if used | |
| Dashboard actions, typed or selected values, and review decisions | |
| Corrections to proposed values and settings supplied because the proposal omitted them | |
| Fixture setup and independent observer setup time | |
| Preflight result, diagnostic, and any intervention | |
| Configuration saved to first approved run or stopping point | |
| Execution and business outcome (PASS, FAIL, or INCONCLUSIVE) | |
| Journey state (EXECUTED or UNTESTED) and UI and saved-state source assessments | |
| Time to first actionable finding and whether the participant reproduced it | |
| Equivalent Playwright authoring, fixture/observer and execution time, if measured | |

| Stage and time | What happened or why it stopped | Help or correction and who performed it | Outcome after intervention |
| --- | --- | --- | --- |
| | | | |

Use placeholders for run or candidate IDs if the participant has not consented to link the report. Keep any approved report separate from the worksheet and confirm the collection channel and retention with the coordinator. Participant notes contain synthetic examples only.

## Feedback questions

1. What were you trying to verify? What answer could you act on?
2. Where did you hesitate, stop, or ask for help? What would have made the next action clear?
3. If you used the assistant, which proposals did you keep, change, or reject? Which missing settings took the most effort?
4. What did you understand you were approving at each boundary? Were you able to verify the independent saved-state read?
5. Could you reproduce the session or finding from the displayed evidence? What information was missing?
6. How did effort compare with your usual workflow? Would you try UserX on another authorized app, and under what conditions?

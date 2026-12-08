# UserX C/B developer study

This private participant kit compares strong native Playwright (C) with the same Playwright capabilities plus the frozen UserX outcome classifier (B). Both exercises start unfinished. Your coordinator provides a pseudonymous ID, an arm order and the consent and submission instructions before you start.

## Set up the local environment

Use Node.js 24+, npm, Docker with Compose in Linux-container mode, and a Chromium-capable computer with TCP port 3456 free. Use only the disposable Vikunja 2.8.0 instance bound to `127.0.0.1:3456` and synthetic account, project and task data. Check that the Compose project is named `userx-vikunja-study` and that an unrelated app or prior study container is not occupying the port.

Create an ephemeral service secret, then start the pinned app.

**PowerShell**

```powershell
$env:VIKUNJA_STUDY_SECRET = [guid]::NewGuid().ToString('N')
docker compose -f docker-compose.study.yml up -d
```

**Bash**

```bash
export VIKUNJA_STUDY_SECRET="$(openssl rand -hex 32)"
docker compose -f docker-compose.study.yml up -d
```

Wait for `http://127.0.0.1:3456/api/v1/info` to respond successfully. Record an environment blocker if it never starts. Vikunja saves to disposable filesystem mounts while the container is running. Keep it running for the session since a stop discards the fixtures. From the kit directory, install the pinned dependencies and Chromium.

```sh
npm ci --no-audit --no-fund
npx playwright install chromium
npm run list:study
```

On Linux, Chromium may require system libraries. Use `npx playwright install --with-deps chromium` on an authorized host. Discovery should show one C case and one B case. The starters throw `UNIMPLEMENTED` until you implement them.

## Implement the same journey in each assigned arm

1. Set up a fresh synthetic account and unique marker. Sign in through the Vikunja UI, create one project and create one task whose title includes the marker.
2. Refresh the project and wait for its task list to load. Read actual visible text and count tasks bearing the marker. Expect exactly one and compare the actual title with the declared title.
3. Authenticate a separate API observer for the same synthetic account. Read `GET /api/v1/projects/:id/tasks` and compare all scoped rows against the declared count of one, the exact title and marker, the creator (`created_by.id`) and the project (`project_id`). Use the authenticated account identity and actual created project ID as expectations. A response to the browser's create action cannot serve as the observer.
4. Exercise the four controls below. Diagnose each result from the actual evidence, then remove the controlled condition or correct the test/observer defect and rerun with a fresh account, project and marker. Preserve the business expectation and record what you changed.

Edit `tests/participant-c.spec.ts` for C, using Playwright locators, request contexts, fixtures, assertions and reporting. Edit `tests/participant-b.spec.ts` for B, using the same capabilities and `classifyOutcome` from `helper/userx.ts`. Only use the tools supplied for the assigned arm. Work independently from the starter. Disclose reference code reuse, previous exposure and assistance.

The B classifier takes a journey state, declared `expected` count and saved/visible scalar fields, `ui` records from the refreshed UI, and `saved` records plus status and authorization attestations from the read. The `OutcomeInput` type in the supplied source describes the contract. The function returns a verdict, reason, journey state and redacted check statuses. You implement browser steps, fixture setup, data scope, authorization and observation in both arms.

```sh
npm run test:c
npm run test:b
```

Run the test for the assigned arm. Use fresh fixtures in each arm and case, including recovery runs. You may reuse your own shared setup across arms. Record shared effort once and report reuse by arm.

## Apply the same neutral controls in both arms

Apply these conditions to your own synthetic project after the original task is saved and before the final refresh/read. For interactive controls, you can pause the test after creation with `page.pause()` and run the assigned arm with `-- --headed --timeout=0`. Resume after the UI change, then collect the final evidence. For your control precheck, confirm one saved task through the authorized read. Record the post-condition independently from the runner verdict or classifier.

| Control | Action and confirmation | Expected business verdict |
| --- | --- | --- |
| Correct | Leave the original task as created. Verify one exact visible match and one correct, authorized saved row. | PASS |
| Duplicate | Add another task with the same exact title in that project through the UI. Confirm two distinct saved task IDs on the authorized read. | FAIL |
| Missing | Open the original task and use **Delete** in the detail view. Confirm the scoped authorized list returns zero rows for the marker. | FAIL |
| Unauthorized observer | Send only the final observer read with a deliberately invalid bearer value. Confirm HTTP 401 from the scoped endpoint. Keep the browser login and task unchanged. | INCONCLUSIVE |

These controls deliberately change the fixture or observer in the study. A failed setup, unattempted journey or unconfirmed control cannot support a business PASS. Record a never-attempted journey as UNTESTED. Record business verdict and Playwright status separately, since a test can pass by detecting a controlled failure correctly. The API read supports the scoped, API-visible result at that time.

## Timing and submission

Use [observation-sheet.md](observation-sheet.md). Time actual hands-on installation, environment setup, fixtures, observer work, authoring, diagnosis, correction/rerun and assistance. Record machine waiting separately and report interruptions, blocked work and incomplete attempts. Leave unknown durations blank. For diagnosis, state the expectation, observed mismatch, evidence source and limit, and next step before receiving coaching.

Send only your consented, de-identified sheet and reviewed, redacted test diff or evidence summary through the coordinator's approved private channel. Keep credentials, tokens, auth headers, raw output and Playwright artifacts local. Screenshots, traces and video are disabled in the supplied configuration. Playwright can still create `error-context.md` with visible page text on failure.

## Cleanup

```sh
docker compose -f docker-compose.study.yml down --volumes --remove-orphans
```

Confirm the Compose project name before removing its containers and temporary state. Clear `VIKUNJA_STUDY_SECRET` from your terminal environment and remove local synthetic test artifacts under the agreed retention rule.

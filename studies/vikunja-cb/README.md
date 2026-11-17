# UserX C/B developer study — standalone participant kit

**Status:** participant instructions only. This is NOT the UserX product. The kit contains no completed browser/observer solutions. **No participant observations or developer times exist just because this kit was generated.**

**Research question:** When creating an outcome-verification test on the same real application, does a small explicit verdict classifier (**B**) offer an advantage over fully capable native Playwright (**C**), after counting setup, fixtures and authorized observer work?

The first pilot is for **two consenting developers**, then optionally up to six. This workspace must be distributed only by a repository maintainer with permission to share its contents. Do not publish or invite recipients automatically. Ask a coordinator for an assigned pseudonymous ID and a counterbalanced order (P01 C→B, P02 B→C).

## Safety prerequisites

- Node.js **24+**, Docker Desktop/Engine with Compose, a Chromium-capable computer and free local TCP port **3456**.
- Only the **disposable, local** Vikunja **2.8.0** instance below is in scope. Never point the study at production, customer accounts, internet endpoints or someone else's Vikunja.
- Use synthetic accounts/project/task data only. Never submit credentials, JWTs, cookies, full traces, customer data, or real names. Test and timing artifacts remain **local** under `test-results/`.
- Obtain consent for the timings and notes *before* capturing them. Recording screens/audio requires separate permission. Stop if the environment cannot be isolated.

## Local application setup

Set an **ephemeral service secret** in your terminal, then start the pinned third-party application:

**PowerShell:**

```powershell
$env:VIKUNJA_STUDY_SECRET = [guid]::NewGuid().ToString("N")
docker compose -f docker-compose.study.yml up -d
```

**Bash:**

```bash
export VIKUNJA_STUDY_SECRET="$(openssl rand -hex 32)"
docker compose -f docker-compose.study.yml up -d
```

Wait for `http://127.0.0.1:3456/api/v1/info` to respond successfully in your browser or HTTP client. If it never starts, mark **environment blocked**, record the actual reason, and do not claim an application test result.

Next install the pinned development dependencies and Chromium:

```bash
npm ci --no-audit --no-fund
npx playwright install chromium
```

The `package.json` and lockfile are copied from the reviewed research repository to preserve the tested dependency versions. The scripts in that package may reference unexported researcher tests; **use the two commands below** for this isolated workspace instead of the repository's prebuilt test scripts.

## Task contract — identical for C and B

In a **fresh synthetic account**:
1. Log in through the real Vikunja UI; create one uniquely named project and one uniquely marked task.
2. Refresh and verify exactly **one** matching visible task.
3. Authenticate separately for an authorized `GET /api/v1/projects/:id/tasks` read. Verify exact task title/marker, count **1**, creator identity and correct project. A UI toast or create-response alone is NOT saved-state proof.
4. Handle a required API observer that responds **401**: business verdict **INCONCLUSIVE**, never PASS.
5. Diagnose a test-only extra duplicate (**2** saved rows) and missing task (**0** rows): valid contradictory saved-state evidence means **FAIL**. These faults must be created **only in the disposable synthetic account**, by a neutral fixture/controller agreed with the study coordinator. They are NOT genuine Vikunja defects.
6. State the expected state, actual state, evidence source and limitation, and next safe reproduction step **without coaching**.

**Arm C:** edit `tests/participant-c.spec.ts` using native Playwright UI locators, API requests, fixtures, assertions, and reports.  
**Arm B:** edit `tests/participant-b.spec.ts` with the same Playwright capabilities plus the supplied `helper/classify-outcome.ts` function. It takes declared `expected`, refreshed `ui`, and required authorized `read`, returning `{verdict, reason, journey}`. This function **does not perform the browser flow or API read for you**.

Start with the unfinished test files supplied. Both intentionally throw `UNIMPLEMENTED`; running them unchanged is **not a successful session**. Do **not** inspect/copy the completed UserX research implementation (including the Vikunja adapter) as if independently written. If you receive or reuse any such code, disclose it as assistance. Both arms get equal reference material and the same UI/API task contract. Use fresh synthetic account/project/task markers when changing arms.

Run your selected test:

```bash
npx playwright test --config=playwright.study.config.ts --grep "C:"
npx playwright test --config=playwright.study.config.ts --grep "B:"
```

The researcher should prescribe which arm to do **first**; do not run both until told. A B test that passes because it correctly asserts a research `FAIL` is **not** proof the application succeeded. Distinguish raw runner status from business PASS/FAIL/INCONCLUSIVE/UNTESTED.

## Timings and submission

Use `observation-sheet.md` in this package. Start/stop **actual hands-on minutes** for installation, environment, fixtures, observer integration, C authoring, B authoring, diagnosis, repair/re-run, and assistance. Count computer execution/wait separately; pause on breaks. If a task cannot be done, record the blocker and leave missing times **blank**, never zero. Record arm order/skill level and whether a prewritten observer was available; avoid double-counting shared setup.

After completing your assigned tasks, send the coordinator **only** your consented, de-identified observation sheet and redacted test diff/evidence summary through the channel they authorize. Do not upload raw Playwright traces, secrets or private app files to issues/PRs. A separate reviewer scores diagnosis 0–4 (expectation, actual mismatch, evidence source/limit, next step). The coordinator records results in the existing study ledger **only after actual sessions**.

## Cleanup

```bash
docker compose -f docker-compose.study.yml down --volumes --remove-orphans
```

This removes the kit's disposable Vikunja app and its named study volumes. Check the compose project name before using `down --volumes`; **do not** run it against unrelated Docker projects. Delete locally generated `test-results/` when permitted retention ends.

### Expected result before participants

The kit can be exported and checked for structure, and Vikunja can boot. **Nothing here establishes human-time savings, adoption, or MVP approval.** Maintainer tracker: https://github.com/harshjohiya/userx/issues/17.

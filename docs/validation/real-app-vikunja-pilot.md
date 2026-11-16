# Real-app adaptation pilot: Vikunja v2.8.0

**Status:** engineering integration experiment. No human sessions, timing, app-defect injection, adoption or approved MVP. **NEEDS CLARIFICATION** remains unchanged.

## Why this is not the original synthetic app

[Vikunja](https://github.com/go-vikunja/vikunja/tree/v2.8.0) is an externally maintained, self-hosted project/task application, with its own browser UI, authentication, persistence-oriented SQLite backend and separate HTTP API. Its [official Docker guide](https://vikunja.io/docs/installing/) supports a single-image deployment. The published Docker tag is **vikunja/vikunja:2.8.0**. No Vikunja source is copied or modified by this PR.

This represents *one third-party real-application integration*, not customer staging usage. It is still researcher-configured: fixtures, selectors, credentials, and read adapter are explicitly hand-written. The normal saved-state evidence comes from Vikunja's authenticated **GET /api/v1/projects/:id/tasks** API, not from a direct independent database query, and thus is **not** a proof of durable commit under failures.

## Reproducible protocol

CI runs only on a clean Ubuntu GitHub-hosted runner. Docker publishes the app **only on the loopback address 127.0.0.1:3456**, uses a fresh SQLite database and per-run random service secret, and destroys the container on exit. The pilot adapter refuses non-loopback origins, other ports, and URL credentials. Do not point this protocol at a production/customer instance.

CI uses the exact, reviewable launch procedure in [`real-app-vikunja.yml`](../../.github/workflows/real-app-vikunja.yml), including writable temporary mounts for `/db` and `/app/vikunja/files`. **Do not omit those mounts:** the vendor image runs as UID 1000 and cannot write to arbitrary root-owned paths. It also uses a fresh secret and local-only port 3456. For local Docker Desktop, consult the [official storage/permission instructions](https://vikunja.io/docs/installing/), allocate a separate disposable directory for the two mounts with write permission for UID 1000, and confirm the container is healthy.

After starting a **disposable** container and confirming GET `http://127.0.0.1:3456/api/v1/info` is healthy, run:

```powershell
npm ci --no-audit --no-fund
npx playwright install chromium
npm run typecheck:vikunja
npm run validate:vikunja
```

Stop and remove the disposable container and its synthetic test storage afterward. Do not store JWTs, passwords, raw traces or test data in the repository. If Docker or write permissions are unavailable, record **environment failure** rather than claiming an application outcome.

## Fixed workflow, same in both arms

Each test registers a **unique synthetic account**, authenticates a separate read observer and obtains the user ID via Vikunja's normal API; browser signs in with that account, creates a uniquely titled project, creates one uniquely marked task, and refreshes the UI. Both arms read the same project's task collection using the authorized API token and confirm task count, title, project and creator identity.

- **C native Playwright** directly asserts the expected UI/API observation. An unavailable required read results in an explicit, justified **skip / INCONCLUSIVE**.
- **B experimental helper** supplies the same UI/API observation to the existing pure `classifyOutcome()` classifier. A correct observation must yield **PASS**; an invalid observer token must yield **INCONCLUSIVE**, not PASS.
- A separate report checker independently verifies raw evidence attachments, fixture-unique markers, API status 200/401, count and identity, raw Playwright statuses, and B verdicts. All report outputs are recreated from scratch.
- Existing **six-case synthetic baseline tests are unchanged**. This pilot only exercises a real-app correct case and a deliberately unavailable **observer**; it does **not** create new backend defects, test actual product bugs, or assert equal human setup cost.

## Predeclared acceptance criteria

| Case | C runner | B runner | Research conclusion | Evidence required |
| --- | --- | --- | --- | --- |
| Registered user creates one project/task and task survives reload | PASS | PASS | PASS (bounded to UI + API evidence) | exact expected task marker, creator ID, project ID, one API task, one refreshed UI task |
| Invalid required observer credential after successful UI journey | SKIPPED with explicit reason | PASS testing expected INCONCLUSIVE | INCONCLUSIVE (saved-state claim unverified) | UI task observed, authorized API read returns 401, no usable task payload, no false PASS |
| Any setup, browser, DB, API or CI error | FAIL / no valid report | FAIL / no valid report | ENVIRONMENT/SETUP FAILED, not a passed business case | logged error; no fabricated results |

**Safety notes:** The repository and reports must never publish passwords, JWTs or raw Playwright traces. Actual Playwright output files remain Git-ignored. Registration is enabled **only on this isolated local trial**, not a production service. The empty participant `pilot-measurements.csv` remains empty: the engineer's machine runs are **not participant observations**.

## What is and isn't established

**May establish when CI succeeds:** one reproducible third-party app integration, actual browser UI flow, separate authenticated API read, correct verdict interpretation and explicit handling of missing observer access. **Does not establish:** independent DB durability, safe integration on other apps, realistic non-idempotent retry problems, reliable performance at scale, a drop in authoring/diagnosis time, autonomous integration, real participants or market demand.

**Follow-on decision:** record actual integration complexity, existing Playwright solutions and no-user-feedback limitations. Only after a fair comparison on meaningful real workflows plus firsthand evidence can the maintainer approve a product GO.

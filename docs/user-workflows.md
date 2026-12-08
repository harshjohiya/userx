# Developer workflow

## Currently working: repository experiments

Discover the purpose and limits in the [README](../README.md), then run its quickstart. There is no published installable UserX package. The reference journey is implemented in `tests/helper-experiment/journey.spec.ts`; native assertions are in `tests/baseline/journey.spec.ts`.

1. Use the safe local fixture server started by Playwright. Each case gets a fresh UUID and synthetic account.
2. Declare the expected marker, task title, owner and project. For example, exactly one "Publish launch notes" task under the newly created project.
3. Sign in, create the project/task and reload before inspecting UI.
4. Supply the independent authenticated saved-state read. Do not substitute the create response or toast.
5. Classify evidence and inspect the attached reason and observations.
6. Correct the application or invalid test setup, then rerun with a fresh fixture. Preserve the expectation; do not weaken it to get green output.

```sh
npm run validate:baseline
npm run compare:outcome
```

These scripts validate research expectations. `test:baseline` alone intentionally exits nonzero for seeded defects. The helper tests assert expected verdicts, so a passing test can demonstrate detection of a broken app. Examine the verdict and evidence, not just runner color.

| Scenario | Interpretation and action |
| --- | --- |
| Exactly one matching task after refresh and authorized read | PASS for declared checks only |
| Two saved tasks or wrong owner/project | FAIL; inspect scoped state and fix application behavior |
| Missing saved task with valid required evidence | FAIL; inspect save path and rerun |
| Observer unavailable or malformed | INCONCLUSIVE; repair access/read before concluding correctness |
| Rejected fixture | INCONCLUSIVE setup, journey UNTESTED; correct fixture |
| Browser cannot run | Execution failure; restore environment and rerun, no business PASS |

The seeded toy controls are intentionally broken modes, not a participant fix exercise. For actual fix-and-rerun evidence, record the real correction and fresh run separately.

## Experimental: real application and external adaptation

Follow the [Vikunja pilot](validation/real-app-vikunja-pilot.md) and [controlled-fault protocol](validation/vikunja-controlled-faults.md) for the authorized local service prerequisites, then use `npm run validate:vikunja` and `npm run validate:vikunja:faults`. Docker/service setup is separate from the synthetic quickstart.

For your own app, reuse existing Playwright fixtures and steps, define business expectations and implement a scoped authenticated read. The [independent Playwright preview](../examples/developer-preview/README.md) shows how to import the private generic core, assess exact refreshed titles and scoped saved state, and attach a redacted decision. The historical comparisons use the task-shaped contract. The provisional participant kit uses the preview's frozen generic core.

The [participant kit](../studies/vikunja-cb/README.md) and [study protocol](validation/vikunja-asynchronous-study-kit.md) are prepared, not completed studies. Distribution of private code requires maintainer authorization.

## Future / conditional design target

A developer independently runs an outcome check, correctly interprets its evidence and reruns after a fix without unnecessary setup burden. This first-value milestone has **not** been demonstrated. Measure completion, correct diagnosis, assistance and actual minutes for installation, environment, fixtures, observer, authoring, diagnosis and rerun in [Issue #17](https://github.com/harshjohiya/userx/issues/17). Include blocked attempts and counterbalance B/C order. A future helper should fit existing tests; packaging and richer reporting must earn their place through this evidence.

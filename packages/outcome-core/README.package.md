# UserX outcome core

`@userx/outcome-core` is a small experimental ESM library. Use it in an existing Playwright test to compare declared business expectations with actual refreshed UI and a separate authorized saved-state read. It has zero runtime dependencies.

## Install

Obtain the `userx-outcome-core-0.1.0-alpha.3.tgz` archive and its expected SHA-512 integrity from the maintainer. In your Playwright project, compare the printed digest before installing the local file.

```sh
node -e "console.log('sha512-'+require('node:crypto').createHash('sha512').update(require('node:fs').readFileSync(process.argv[1])).digest('base64'))" ./userx-outcome-core-0.1.0-alpha.3.tgz
npm install --ignore-scripts ./userx-outcome-core-0.1.0-alpha.3.tgz
```

The Node.js engine floor is 24. The candidate verification matrix is Ubuntu x64 on Node 24.0.0 and 24.12.0, Windows x64 on Node 24.12.0, and macOS arm64 on Node 24.12.0. The consumer uses Playwright 1.65.1 and TypeScript 5.9.3.

## Use in a test

Create a fresh synthetic fixture and run the action. Refresh the application, wait for the rendered rows to settle, and capture their actual values. Separately, use an authorized post-action read scoped to the same project, account and fixture marker. Keep every returned row in the intended scope so the classifier can detect extra saved records.

```ts
import { expect } from '@playwright/test';
import { classifyOutcome, type OutcomeInput } from '@userx/outcome-core';

// In your Playwright test, supply the declared fixture fields and actual observations.
const input: OutcomeInput = {
  journey: 'EXECUTED',
  expected: { count: 1, savedFields: { marker, title, owner, project }, uiFields: { marker, title } },
  ui: { refreshed: true, records: refreshedRows },
  saved: savedObservation,
};

const decision = classifyOutcome(input);
await testInfo.attach('userx-decision', {
  body: JSON.stringify(decision),
  contentType: 'application/json',
});
expect(decision.verdict).toBe('PASS');
```

A successful saved observation uses `status: 'ok'`, `authorized: true`, `independentOfAction: true`, and actual rows in `records`. The caller verifies observation scope, freshness, completeness and access before setting those flags. Use `unavailable`, `unauthorized`, or `malformed` when the read lacks usable evidence.

| Result | What to do |
| --- | --- |
| PASS | Keep the regression for the count and fields you declared. |
| FAIL | Check the decision's `reason`, `source` and `checks`. Inspect the scoped fixture locally. Correct the defect and rerun with a fresh account or marker. |
| INCONCLUSIVE | Investigate the contract or observation before drawing a business conclusion. Restore observer access or repair its query and rerun. |
| UNTESTED journey | Restore setup and execute the journey. An unattempted journey has an inconclusive verdict. |

For example, if the app saves a project ID in the owner field, the authorized saved observation can report `READ_FIELD_MISMATCH` even when the UI text is correct. Fix the save mapping and rerun the same expectation with a fresh fixture.

Share only reviewed, redacted evidence. The decision omits raw field names and values. Playwright logs and failure context can still expose page text, identifiers or credentials. Report a reproducible problem with the package version, integrity, Node and OS versions, synthetic steps, and expected and actual verdicts.

## Multiple required sources

`classifyEvidence` is additive. Existing callers can keep using `classifyOutcome` with its original types, reason codes and result.

```ts
import { classifyEvidence, type EvidenceInput } from '@userx/outcome-core';

const expected = [
  { id: 'meeting-list', role: 'ui', count: 0 },
  { id: 'audio-registry', role: 'saved', count: 0 },
] as const;
// Set these flags only after the test establishes each property for that source.
const trusted = { status: 'ok', authorized: true, independentOfAction: true,
  scoped: true, fresh: true, complete: true } as const;
const evidence = {
  journey: 'EXECUTED', expected,
  observations: [
    { id: expected[0].id, role: 'ui', ...trusted, refreshed: true, records: [] },
    { id: expected[1].id, role: 'saved', status: 'unavailable' },
  ],
} satisfies EvidenceInput;
const decision = classifyEvidence(evidence);
// INCONCLUSIVE, source-2, SOURCE_UNAVAILABLE
const localLabels = ['Refreshed meetings', 'Audio hash registry'];
```

Declare required sources before inspecting observations. Each source has its own count and optional scalar field expectations. Use unique nonblank IDs, plain data objects and dense arrays of flat scalar records. The classifier joins IDs exactly. A complete, authorized, independently obtained empty array can match zero. An unavailable or incomplete empty result cannot establish absence. UI requires its own refresh and trust attestations. The classifier cannot validate a caller's claim of authorization, scope, refresh, completeness or freshness.

The result reports every declared source in declaration order, regardless of observation order. `source-N` is a one-based position in the unchanged declaration. Keep any safe human labels in the local test. The function emits fixed reasons, roles, checks and positional references. It omits caller IDs, labels, fields, values and errors.

Invalid journeys or declarations are inconclusive. An unexecuted journey retains `UNTESTED`. For valid declarations, the first trusted saved mismatch takes precedence, even with other unavailable sources. Invalid observation envelopes and unexpected observations then prevent a conclusive outcome. Otherwise the first unknown saved source, the first unknown UI source, and the first UI mismatch take precedence in that order. Duplicate observations make the affected source unknown. Within a valid observation, the function checks status, authorization, independence, scope, freshness, completeness, UI refresh and row validity in that order. Missing required fields make the source unknown. For valid rows a count mismatch precedes a field mismatch. Only all matches give `PASS`.

The single-source API retains its shared count and reason codes. `classifyEvidence` adds explicit per-source trust and completeness, separate counts, and source-specific reasons. Browser steps, polling, data normalization, evidence collection and semantic evaluation belong in the caller.

## Run a workflow with required observers

```ts
import { runWorkflow } from '@userx/outcome-core';

const result = await runWorkflow({
  expected: [
    { id: 'list', role: 'ui', count: 0 },
    { id: 'registry', role: 'saved', count: 0 },
  ],
  journey: (signal) => deleteFixtureThroughPlaywright(page, fixture, signal),
  observers: [
    { id: 'list', observe: (deleted, signal) => readRefreshedList(page, deleted, signal) },
    { id: 'registry', observe: (deleted, signal) => readAuthorizedRegistry(deleted, signal) },
  ],
  timeouts: { journeyMs: 20_000, observerMs: 5_000 },
});
```

The callbacks are application code. Each observer returns `{ status: 'ok', records, authorized, independentOfAction, scoped, fresh, complete }`, plus `refreshed` for UI, or declares `unavailable`, `unauthorized`, or `malformed`. Handle known transport failures in the observer and return `unavailable`; unexpected thrown errors are reported as `ERROR` without including the exception. The runner supplies identities and roles from the declaration and leaves all trust attestations to the observer.

The runner invokes the journey once, then collects registered observations concurrently with separate deadlines. Missing registrations remain unknown. Duplicate or unexpected registrations reject the configuration before the journey starts. Pass an optional parent `AbortSignal` to cancel the workflow. Expired or cancelled calls get an abort signal and their late results are ignored. Callbacks must cooperate to stop external work. A failed or timed-out mutation may have taken effect, so the runner emits `UNTESTED` for the business decision and leaves recovery to the test. It never retries actions.

`result.journey` reports execution, `result.collection` reports the state of each declared source, and `result.decision` is the redacted `classifyEvidence` result. A UI-only `PASS` applies to the declared refreshed UI checks. A test of persistence must declare an independent saved-state source.

[MIT License](LICENSE)

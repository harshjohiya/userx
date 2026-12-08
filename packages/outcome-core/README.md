# UserX outcome core — experimental private alpha

**Status:** reusable research-to-alpha prototype only. No npm publish, product GO, external service, CLI, dashboard, real-user feedback or validated advantage over native Playwright. Tracks [Issue #19](https://github.com/harshjohiya/userx/issues/19).

## What it does

`classifyOutcome(input)` is a **pure synchronous TypeScript function**. A caller separately runs the user journey, observes refreshed browser UI, and performs a **required authorized read** from the application's saved-state endpoint. The core checks the declared number of records plus any declared scalar fields. It returns:

- `PASS`: trusted saved and refreshed UI observations match the declared outcome.
- `FAIL`: one or more trusted observations contradict the declared count or fields.
- `INCONCLUSIVE`: missing/invalid/not-refreshed evidence, invalid contract, or unattempted journey.
- `journey: 'UNTESTED'`: explicit separate status if the journey was not executed or if the input is invalid before execution.

**The verdict is not the Playwright test-runner status.** A test asserting that a deliberately bad app outcome produced `FAIL` may itself pass. A failed browser test may be a fixture/environment problem instead of a valid business-outcome FAIL.

## Minimal example

```ts
import { classifyOutcome } from './src/index.ts';

const decision = classifyOutcome({
  journey: 'EXECUTED',
  expected: {
    count: 1,
    savedFields: { idempotencyMarker: 'test-123', owner: 'u1', workspace: 'w1' },
    uiFields: { idempotencyMarker: 'test-123' },
  },
  ui: {
    refreshed: true,
    records: [{ idempotencyMarker: 'test-123' }],
  },
  saved: {
    status: 'ok',
    authorized: true,
    independentOfAction: true,
    records: [{ idempotencyMarker: 'test-123', owner: 'u1', workspace: 'w1' }],
  },
});
console.log(decision.verdict, decision.reason);
```

Output is `PASS ALL_REQUIRED_EVIDENCE_MATCHED`.

The caller **must**:
- Choose a fresh marker and pre-scope UI and saved records to the *same* owner/tenant/project/action before calling the core.
- Verify that the saved read really uses a separate authenticated/authorized API or trusted test query **after** the action; **do not** set `independentOfAction` when simply copying the action response or a UI toast.
- Verify that the browser actually refreshed before setting `refreshed: true`.
- Validate the read's response status, payload shape, tenancy/identity fields, consistency window and access permissions.
- Handle API errors by marking the read `unavailable`, `unauthorized` or `malformed`, **not** by filling guessed records.
- Redact or omit any full input observations when attaching external test artifacts. **This module intentionally returns no raw field names or values**, only predefined reason codes and MATCH/MISMATCH/UNKNOWN checks.

Both `authorized` and `independentOfAction` are **caller attestations**, not properties this pure function can verify. An incorrectly scoped, stale, fabricated or insecurely observed record may still produce an incorrect verdict. No proof of database durability, cross-app applicability or security assurance is implied. Tests can establish behavior only for declared cases.

## Types and behavior

- `expected.count` is a safe nonnegative integer. A positive expected count requires at least one saved field; keys are arbitrary, so no task/project/owner is hardcoded.
- `expected.savedFields`: required own-property scalar fields (`string | number | boolean | null`) checked on **every** saved record.
- `expected.uiFields`: optional required refreshed-UI fields. When omitted, UI record count still must match.
- `saved.status` is `ok | unavailable | unauthorized | malformed`. A positive full verdict requires `ok`, `authorized: true`, `independentOfAction: true`, an array of valid records, and matching required fields.
- `ui.refreshed` must be explicitly `true`. Sparse arrays, malformed rows and invalid required fields make that observation unknown. Within an observation, invalid evidence takes precedence over missing fields, then count and field mismatches.
- A valid contradictory saved read yields `FAIL` even if UI evidence is missing; an **unknown saved read always prevents PASS** and yields `INCONCLUSIVE`.
- If `journey: 'UNTESTED'`, there was no meaningful business journey and the result is always `INCONCLUSIVE`.
- For a known-zero expected count, both UI and saved observations must be empty arrays.

The result does **not** contain source records, field names, account identifiers, passwords or tokens. Do not log unredacted inputs elsewhere. Classification is deterministic and has no side effects or network calls.

## Reproduce

Use the [private developer preview](../../examples/developer-preview/README.md) to import the pinned source into an independent Playwright project and exercise its scope, freshness, and artifact-handling controls.

Run in repository root with Node 24 and pinned npm dependencies:

```bash
npm ci
npm run typecheck:outcome-core
npm run test:outcome-core
npx playwright install chromium
npm run example:outcome-core
```

The browser example in `tests/outcome-core/compare.spec.ts` compares native Playwright with the generic classifier using the same actual refreshed row text, markers, and independent API read. Its incorrect-title controls keep saved state valid. Observer tests exercise authorization, availability, timeout, and payload handling over local HTTP. The six-case native baseline, research helper, and Vikunja experiment remain separate.

## Install the private tarball

Build with Node 24, npm, and `tar` from an authorized checkout. The build uses the pinned TypeScript toolchain and checks every archived file before writing `.artifacts/private-alpha/userx-outcome-core-0.1.0-alpha.0.tgz`.

```sh
npm ci
npm run pack:private-alpha
```

Copy the authorized tarball into your Playwright project and install it from the local file.

```sh
npm install --ignore-scripts ./userx-outcome-core-0.1.0-alpha.0.tgz
```

The artifact contains `package.json`, `dist/index.js` and `dist/index.d.ts`. The private ESM entry exports `classifyOutcome` and its public types. It has zero runtime dependencies. `@userx/outcome-core` is the import name of the local artifact. The manifest uses `UNLICENSED` while public licensing is undecided.

```ts
import { classifyOutcome, type OutcomeInput } from '@userx/outcome-core';

// Collect actual refreshed UI and a separate authorized read using your app's Playwright test.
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

### Reproduce the packaged Playwright consumer

The staging script copies the pinned preview's fixture and tests to a fresh temporary project and rewrites the imports to the public package entry. It reuses the consumer's own lockfile. Run from the UserX checkout after building the archive.

```sh
archive="$PWD/.artifacts/private-alpha/userx-outcome-core-0.1.0-alpha.0.tgz"
consumer="$(node scripts/stage-private-alpha-consumer.mjs)"
cd "$consumer"
npm ci
npm install --offline --ignore-scripts --no-save "$archive"
npx playwright install chromium
npm run typecheck
npm test
```

```powershell
$archive = (Resolve-Path '.artifacts/private-alpha/userx-outcome-core-0.1.0-alpha.0.tgz').Path
$consumer = node scripts/stage-private-alpha-consumer.mjs
Set-Location -LiteralPath $consumer
npm.cmd ci
npm.cmd install --offline --ignore-scripts --no-save $archive
npx.cmd playwright install chromium
npm.cmd run typecheck
npm.cmd test
```

Use the [preview's defect exercise](../../examples/developer-preview/README.md#reproduce-and-correct-a-save-defect) inside the packaged consumer to change the saved owner, detect it and verify the fix with a fresh fixture. The serialized decision is checked with synthetic privacy sentinels. Playwright's own logs and failure context can contain visible page text even with traces, screenshots and video disabled.

**Limitations:** no real developer installation study or time improvement measured; no generic observer adapter, no production integration or independent durability proof. [Issue #17](https://github.com/harshjohiya/userx/issues/17) still tracks genuine participant comparison. Public release and product architecture are unapproved.

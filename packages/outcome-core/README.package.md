# UserX outcome core

`@userx/outcome-core` is a small experimental ESM library. Use it in an existing Playwright test to compare declared business expectations with actual refreshed UI and a separate authorized saved-state read. It has zero runtime dependencies.

## Install

Obtain the `userx-outcome-core-0.1.0-alpha.1.tgz` archive and its expected SHA-512 integrity from the maintainer. In your Playwright project, compare the printed digest before installing the local file.

```sh
node -e "console.log('sha512-'+require('node:crypto').createHash('sha512').update(require('node:fs').readFileSync(process.argv[1])).digest('base64'))" ./userx-outcome-core-0.1.0-alpha.1.tgz
npm install --ignore-scripts ./userx-outcome-core-0.1.0-alpha.1.tgz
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

[MIT License](LICENSE)

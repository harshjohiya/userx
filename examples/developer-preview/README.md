# Private UserX developer preview

Run an ordinary Playwright test that creates a synthetic task, reloads the page, and checks the rendered row against a separate authorized read. All fixture traffic stays on loopback. Use an authorized UserX checkout containing commit `80541f42557bd1fd74b7ea47a7a08303614289e9`, Git, npm, and Node 24. The example and CI use Node 24.12.0, TypeScript 5.9.3, and Playwright 1.65.1.

## Run in a clean workspace

Start in a clean checkout that contains this example. In Bash, run:

```sh
repo="$PWD"
consumer="$(mktemp -d)"
cp -R examples/developer-preview/. "$consumer"
cd "$consumer"
npm run import:core -- "$repo"
npm ci
npx playwright install chromium
npm run typecheck
npm test
```

PowerShell equivalent:

```powershell
$repo = (Get-Location).Path
$consumer = Join-Path ([System.IO.Path]::GetTempPath()) ("userx-preview-" + [guid]::NewGuid())
Copy-Item -LiteralPath (Join-Path $repo 'examples/developer-preview') -Destination $consumer -Recurse
Set-Location -LiteralPath $consumer
npm run import:core -- "$repo"
npm ci
npx playwright install chromium
npm run typecheck
npm test
```

Linux may require `npx playwright install --with-deps chromium`. Fetch more history if a shallow checkout lacks the pinned commit. The import script uses Git to extract one source file to `vendor/userx.ts`. The consumer installs its own lockfile and can run after the source checkout is moved. Each test closes its fixture server. Remove the disposable directory when finished.

## Use with your tests

Copy `import-core.mjs` into your authorized Playwright project and run `node import-core.mjs <checkout>` to obtain the same source. Reuse your existing journey and collect the two observations before building an `OutcomeInput`.

```ts
import { classifyOutcome, type OutcomeInput } from './vendor/userx.ts';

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

The example waits for the create request, reloads and captures actual row text and markers. The observer uses a separate authenticated GET for the synthetic project and run marker. Its adapter rejects browser action responses and unexpected URLs before reading them. It rejects observations at or below the fixture's pre-action revision and passes through contradictory rows returned by the scoped endpoint. In your project, establish authorization, scope, completeness and freshness with application-specific evidence. The example's revision is a local fixture counter. Caller attestations cannot establish durable storage or independently verify access.

In an ordinary regression, require `PASS`. In the negative controls, assert the specific `FAIL` or `INCONCLUSIVE` reason. An unattempted journey is `UNTESTED` with an inconclusive verdict. Unexpected execution errors reject the test before a business decision is attached. For a failure, inspect the redacted `reason`, `source`, and `checks`, then inspect the scoped fixture locally.

## Reproduce and correct a save defect

In the disposable copy, change `owner: task.owner` to `owner: task.project` inside `saveTask` in `fixture.ts`. Run `npm test -- --grep ' correct$'`. The ordinary regression fails with `FAIL / READ_FIELD_MISMATCH` while the refreshed UI still matches. Restore `owner: task.owner` and run the same test again. Every invocation creates a fresh fixture and marker. Run `npm test` to verify the full matrix.

## Artifact sharing

Share only the inspected `userx-decision` JSON for this example. Each case checks its serialized decision for synthetic credentials, record values, account and project identifiers, and a custom field name before attaching it. Screenshots, traces and video default to off. A failed Playwright assertion can still produce an accessibility snapshot in `error-context.md` containing visible page text. This was observed in the wrong-owner repair exercise. Playwright reports, assertion messages, logs, request headers and saved payloads can also expose input data. Keep raw diagnostics local and inspect them before sharing. Preview CI keeps its raw Playwright output on the runner and uploads no diagnostics.

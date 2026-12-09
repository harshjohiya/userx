# UserX local dashboard

From the UserX checkout with Node.js 24:

```sh
npm --prefix apps/local-dashboard ci
npm --prefix apps/local-dashboard run dev
```

Open `http://127.0.0.1:4179`. Choose **Load project labels** and select `apps/local-dashboard/examples/trace-labels.json`. Choose **Import reports** and select the six JSON files in `apps/local-dashboard/examples/reports/`. Select the failed deletion in Run history to see the retained hash registry and unavailable transcript observer. **Compare runs** shows the failed and recovered deletion side by side.

These are actual CLI reports from the isolated Trace app at `8ecb1ca2db422a28502f25072fd72403976896d4`. The runs used synthetic accounts, deterministic AI providers and local storage. The registry fault was deliberately injected. The reports are internal founder evidence. [CLI benchmark](https://github.com/harshjohiya/userx/pull/34)

## Bring your own reports

From your workflow registry directory, save a new report using the CLI:

```sh
node /path/to/userx/packages/cli/userx.mjs run meeting-deletion --report deletion.json
```

The CLI keeps stdout and verdict exit codes intact. Saved files add a run ID, timestamp, CLI version and SDK version. Existing schema-version-1 stdout reports can also be imported. Their timestamps and versions are displayed as unrecorded or by import position.

The importer rejects contradictory verdicts, collection statuses and source assessments before display. Source labels come from the separate local mapping file keyed by workflow, contract revision and source position. Imported files remain unverified evidence, and run history exists only in the current tab. Source alignment requires the same workflow and explicit contract revision, with matching source counts and roles. Legacy reports retain their verdicts and positional references, with unknown contract identity.

## Rerun the isolated Trace workflow

The maintainer workspace includes the existing local Trace harness under `.artifacts/founder-evaluation`. With its isolated Trace snapshot and dependencies already installed, run these PowerShell commands from the UserX checkout:

```powershell
Set-Location .artifacts/founder-evaluation
$env:TRACE_FOUNDER_PYTHON = 'H:/my_project/Trace/venv/Scripts/python.exe'
$reportDir = 'runtime/dashboard-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff')
node dashboard-trace-run.mjs baseline $reportDir
node dashboard-trace-run.mjs fault $reportDir
node dashboard-trace-run.mjs recovery $reportDir
```

Import the six reports in `$reportDir`. The harness uses loopback ports 5173 and 18771. The dashboard runs separately on port 4179.

## Verify

```sh
npm ci
npm --prefix apps/local-dashboard ci
npm --prefix apps/local-dashboard test
npm --prefix apps/local-dashboard run build
npx playwright install chromium
npx playwright test --config playwright.dashboard.config.mjs
```

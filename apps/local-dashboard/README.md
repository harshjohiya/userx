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
## Unified local product

From the UserX worktree on Node.js 24, install the root and dashboard dependencies and Chromium once.

```powershell
npm ci --ignore-scripts
npm --prefix apps/local-dashboard ci --ignore-scripts
npx playwright install chromium
```

Use the existing private Trace founder snapshot and Python environment described in the [Trace walkthrough](../../examples/assisted-trace/README.md). Set its Python path once per shell. Then one command starts the isolated Trace frontend, backend, and UserX at http://127.0.0.1:4179.

```powershell
$env:TRACE_FOUNDER_PYTHON = 'H:/my_project/Trace/venv/Scripts/python.exe'
npm run userx:trace
```

Select **Trace (Synthetic)**. Enter a synthetic objective and discover its allowed pages. Generate a deterministic draft, add **Submit with button** and a wait for **Processing complete**, and select the Trace evidence template. Review the evidence, prepare approval, and explicitly approve execution. Inspect the run and save its redacted report from **Run history**.

To see the controlled saved-summary failure, use `npm run userx:trace -- fault`. The `recovery` mode starts with a fresh fixture and the original write. The `diagnostic` mode makes the independent reader unavailable. Import a saved failure into the recovery session and select **Compare runs**. The run history is in memory and can be exported as JSON. The accepted `r1` declaration is pinned to the Trace evidence template. Use a new revision when changing the declaration and keep revision identifiers consistent across sessions.

For an already-running authorized Trace fixture with its synthetic credentials configured server-side, use `npm run userx:local`. The project and trusted observer registration are defined in [project.mjs](../../packages/local-product/project.mjs). The browser can select the registered URL and its declared pages. A maintainer adds other trusted project registrations in local source. RiskLens still requires its actual backend.

### Trace founder results

Trace revision `8ecb1ca2db422a28502f25072fd72403976896d4` ran on Windows and Chromium with real routes and deterministic local processing providers. Discovery inspected `/dashboard` and `/meetings`. The [recorded draft](../../examples/assisted-trace/product-evidence/baseline-draft.json) proposed navigation and synthetic WAV attachment. Adding the submit, completion wait, evidence declarations and explicit approval required manual review. Native Playwright expressed all four browser actions and both readers directly. Duplicate uploads, deletion, detail navigation and semantic AI quality remain outside this journey.

| Trace fixture | UserX | Refreshed list | Independent observer | Native Playwright |
| --- | --- | --- | --- | --- |
| [Clean](../../examples/assisted-trace/product-evidence/baseline.json) | PASS | MATCH | MATCH | Pass |
| [Wrong saved summary](../../examples/assisted-trace/product-evidence/fault.json) | FAIL | MATCH | MISMATCH | Expected-summary check fails |
| [Restored write, fresh fixture](../../examples/assisted-trace/product-evidence/recovery.json) | PASS | MATCH | MATCH | Pass |
| [Unavailable observer](../../examples/assisted-trace/product-evidence/diagnostic.json) | INCONCLUSIVE | MATCH | UNKNOWN | Saved assertion unavailable |

The harness independently checked the real saved summary and ran a separately seeded native workflow. An automated browser drove the normal authoring experience, with no candidate or approval files to edit. [Authoring screenshot](../../examples/assisted-trace/product-evidence/authoring.png) · [Comparison screenshot](../../examples/assisted-trace/product-evidence/comparison.png)

```powershell
npm --prefix apps/local-dashboard run build
foreach ($mode in @('baseline', 'fault', 'recovery', 'diagnostic')) {
  node examples/assisted-trace/founder/product-run.mjs $mode product-local
}
```

### Optional Anthropic planner

Set `ANTHROPIC_API_KEY` and `USERX_ANTHROPIC_MODEL` in the UserX server environment before launching. Choose a model with structured output support. In the dashboard, select **Anthropic**, review the exact prompt data, then choose **Send reviewed input**. The adapter uses the Anthropic Messages endpoint with a JSON schema, a 1,400-output-token limit, an 18-second deadline, and local plan validation. The deterministic planner remains available when model credentials or the model response are unavailable. [Anthropic structured outputs documentation](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)

The transmitted fields are the operator’s objective, separately allowlisted labels and controls, bounded page paths and form metadata, and the names and fields of registered synthetic evidence slots. Review the visible input for sensitive text. Browser state, credentials, observer results and record values stay local. The API key is used in the provider request header. Provider fixtures cover valid and invalid output, timeout and sanitization. No authorized provider credentials were used for the Trace runs.

### Local execution boundary

The service binds to IPv4 loopback and checks the exact Host header, browser origin and Fetch Metadata. Commands also require a process-local random capability issued to the same-origin UI. Static assets come from the built dashboard. Browser commands select registered fixtures and structured actions. The operator must review the server’s exact scope, plan and evidence declaration before a one-time execution approval.

These controls assume a trusted local process and trusted fixture modules. A native process with local access can impersonate browser headers. The browser route guard limits the eligible request and allows at most one forwarded POST, but cannot establish that a button caused it. An authorized page script could consume the permit. Cancellation terminates cooperative local work and may leave an accepted request running in the application. Keep all operational tests in the isolated synthetic fixture.

This founder experiment leaves independent evaluation, production support and public release decisions open.

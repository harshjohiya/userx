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

Use the existing private Trace founder snapshot and Python environment described in the [Trace walkthrough](../../examples/assisted-trace/README.md). On the founder's Windows workstation, start from the UserX worktree with this PowerShell command.

```powershell
Set-Location 'H:\my_project\userx\.cleanup-work'
$env:TRACE_FOUNDER_PYTHON = 'H:\my_project\Trace\venv\Scripts\python.exe'
npm.cmd run userx:trace -- baseline
```

Wait for **UserX is ready**, then open http://127.0.0.1:4179. The launcher starts the isolated Trace frontend, backend, and UserX in the terminal. Ports 5173, 18771 and 4179 must be free for the default launch.

1. In **Author a workflow**, select **Trace (Synthetic)**, keep the prefilled URL, and enter an objective such as “Upload a synthetic audio recording and verify the saved meeting.” Select **Discover application** and **Generate draft** with the deterministic planner.
2. Keep **Navigate** and **Attach synthetic file** in order. Select **Add step** with **Submit with button**, then choose **Process with Trace**. In **New action**, select **Wait for visible control**, add it, and set **Role** to `heading` and **Control** to **Processing complete**.
3. Select **Use Trace evidence template**. Keep `r1` for the unchanged template. Review **Draft requirements**, confirm that you resolved them, then select **Prepare approval**. The preview shows exact locator roles and names, the attachment input, typed evidence expectations, allowed pages and request routes.
4. Confirm the reviewed scope and select **Approve and execute**. Use **View results** to inspect the execution status and evidence. Select **Save report** to keep a redacted JSON report across restarts. Use **Cancel operation** to stop local execution if needed. A request already accepted by Trace can still finish.

Repeat those steps with each mode. Press **Enter** in the launcher terminal and wait for the PowerShell prompt before starting the next mode. Refresh the dashboard after the new launcher prints **UserX is ready**. The new service issues a fresh browser session and uses a fresh isolated Trace fixture.

| Mode | PowerShell command | Expected result |
| --- | --- | --- |
| Baseline | `npm.cmd run userx:trace -- baseline` | PASS with both sources matching |
| Fault | `npm.cmd run userx:trace -- fault` | FAIL with a matching refreshed list and mismatched saved state |
| Recovery | `npm.cmd run userx:trace -- recovery` | PASS after the original write is restored |
| Unavailable observer | `npm.cmd run userx:trace -- diagnostic` | INCONCLUSIVE with a matching list and unknown saved state |

Save the fault report before stopping the process. After the recovery run, use **Import reports** to load the saved fault report, then **Compare runs** to select the failed run as reference and the recovery run as comparison. Use a new revision when changing the evidence declaration and keep revision identifiers consistent across sessions.

For an already-running authorized Trace fixture with its synthetic credentials configured server-side, use `npm run userx:local`. The Trace integration is registered in [trace.mjs](../../examples/local-projects/trace.mjs). RiskLens still requires its actual backend.

### Trace manual founder acceptance

After PR #37 merged, the founder personally reported these four dashboard outcomes.

| Scenario | Founder-observed result |
| --- | --- |
| Baseline | PASS |
| Controlled saved-state defect | FAIL |
| Recovery | PASS |
| Unavailable observer | INCONCLUSIVE |

This is bounded acceptance of the Trace workflow. The manual session exposed Trace-only registration, repeated journey setup, temporary history, and source-level diagnostics. The founder reported that live-model generation and manual run comparison remained unverified. This record is separate from automated CI and the frozen independent developer study.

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

If you choose to use your own authorized credentials on Windows, set them in the same PowerShell session as the launcher.

```powershell
$key = Read-Host 'Anthropic API key' -AsSecureString
$env:ANTHROPIC_API_KEY = [System.Net.NetworkCredential]::new('', $key).Password
Remove-Variable key
$env:USERX_ANTHROPIC_MODEL = Read-Host 'Anthropic model ID'
npm.cmd run userx:trace -- baseline
```

After stopping UserX, clear these variables with `Remove-Item Env:ANTHROPIC_API_KEY, Env:USERX_ANTHROPIC_MODEL`.

The transmitted fields are the operator’s objective, separately allowlisted labels and controls, bounded page paths and form metadata, and the names and fields of registered synthetic evidence slots. Review the visible input for sensitive text. Browser state, credentials, observer results and record values stay local. The API key is used in the provider request header. Provider fixtures cover valid and invalid output, timeout and sanitization. No authorized provider credentials were used for the Trace runs.

### Local execution boundary

The service binds to IPv4 loopback and checks the exact Host header, browser origin and Fetch Metadata. Commands also require a process-local random capability issued to the same-origin UI. Static assets come from the built dashboard. Browser commands select registered fixtures and structured actions. The operator must review the server’s exact scope, plan and evidence declaration before a one-time execution approval.

These controls assume a trusted local process and trusted fixture modules. A native process with local access can impersonate browser headers. The browser route guard limits the eligible request and allows at most one forwarded POST, but cannot establish that a button caused it. An authorized page script could consume the permit. Cancellation terminates cooperative local work and may leave an accepted request running in the application. Keep all operational tests in the isolated synthetic fixture.

This founder experiment leaves independent evaluation, production support and public release decisions open.

## General application onboarding

The default [registry](../../examples/local-projects/registry.mjs) contains Trace and Vikunja profiles. A profile is a trusted local JavaScript registration selected by the server operator. To use a different registry, set `USERX_PROJECT_REGISTRY` to its local module path before launching the server. The default export is an array. Each entry defines:

| Property | Purpose |
| --- | --- |
| `id`, `name` | Stable project identity and visible name |
| `integrationRevision` | Operator-assigned revision of the trusted fixture and evidence readers, such as `r1` |
| `scope` | Authorized starting URL, exact pages, request method/origin/path/query rules, available controls and contract revision |
| `scope.fileInputs`, `scope.inputs`, `scope.selects` | Synthetic fixture IDs and registered input selectors or option mappings |
| `fixture` | Developer-owned setup and independent UI or saved-state readers |
| `observers`, `defaults` | Named allowed evidence fields and the default evidence declaration |

Use [the Vikunja registration](../../examples/local-projects/vikunja.mjs) as a complete example. Only trusted fixture setup can bind declared route placeholders to the current synthetic project and view. Browser project configuration selects an existing profile and an already permitted start URL. Register new adapters and authorized observers in local code before configuring that application in the dashboard.

In **Author a workflow**, use **Add project** or **Edit project** to configure the project name and approved start URL. Use **Save journey** after configuring the draft. **Open** restores a saved draft, while **Duplicate** creates a copy that can be edited and saved under a new name. Reopened drafts require fresh approval for each execution. Run history and diagnostic references are kept per project in `.artifacts/userx-workspace/workspace.json` by default. `USERX_WORKSPACE` selects another server-local file. Only one UserX process can open a workspace at a time. A second process exits with `WORKSPACE_LOCKED` while the recorded owner is active. UserX reclaims local locks when it can confirm that the owner has exited. Reports keep positional source references and fixed reason codes. Local run details can show registered field references without displaying or exporting observed values.

Change the journey's contract revision when its expected sources, counts, or fields change. Increase the trusted profile's `integrationRevision` whenever fixture or observer semantics change, even when all declared expectations stay the same. A workspace assigns an opaque ID to each combination of project, integration revision and contract revision. Reports from the same binding can align across restarts. Reports from a different binding keep their verdicts but cannot align source rows. Older workspace reports without a trusted binding keep their verdicts with unknown contract identity. Exports carry the opaque ID alongside the declared revision. The integration revision, reader names, field names and expected or observed values stay local. Keep workspace and backup files private because saved drafts hold the objectives and expectations you entered.

An orderly shutdown releases the workspace lock. After a forced stop, read the PID in `<workspace>.lock` and verify that its UserX process has exited before removing that lock file. Keep the workspace JSON. If the PID has been reused, check the process's identity before removing the lock. Start UserX again with the same workspace to recover the last saved data.

### Run the isolated Vikunja example on Windows

From the existing Windows worktree, build the dashboard once. If dependencies are missing, follow the installation commands at the top of this README.

```powershell
Set-Location 'H:\my_project\userx\.cleanup-work'
npm.cmd --prefix apps/local-dashboard run build
```

In a PowerShell terminal, run the already installed Vikunja release. The launcher checks the executable hash and starts a fresh, disposable SQLite database at `127.0.0.1:3456`. If your disposable Vikunja is already listening there, use it or stop it first to start a fresh instance. [Official Vikunja 2.8.0 release](https://github.com/go-vikunja/vikunja/releases/tag/v2.8.0)

```powershell
Set-Location 'H:\my_project\userx\.cleanup-work'
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/start-local-vikunja.ps1 -Service Vikunja
```

Start UserX in a second terminal. The launcher selects the Vikunja profile, enables its trusted synthetic fixture and uses a dedicated personal workspace.

```powershell
Set-Location 'H:\my_project\userx\.cleanup-work'
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/start-local-vikunja.ps1 -Service UserX
```

Open `http://127.0.0.1:4180` and select **Vikunja (Synthetic)**. Discover and generate a deterministic draft. Keep the proposed navigation and title fill, add the **Add** submit, then add **Wait for visible control**. The default completion control is **Synthetic application task (link)**. Apply **Use Vikunja evidence template**, save the journey, and explicitly approve the run. Expect **PASS**.

Keep Vikunja running. Stop UserX with **Ctrl+C**, relaunch it with `-Service UserX -Mode fault`, reopen the saved journey and approve it again. Expect **FAIL** with **Saved project task ? Field title (field-3)**. Repeat with `-Mode recovery` for **PASS** and compare the failed run with the recovery run. Use `-Mode diagnostic` to exercise **INCONCLUSIVE** when the independent read is unavailable. Each run provisions a fresh synthetic account and project. Switching to Trace or adding a new project shows separate journeys and run history.

If execution fails, **View results** shows the failed step and action or the fixture stage, with a fixed reason code. A failed execution keeps the business journey **Untested** and marks the evidence sources **Not run**. The local diagnostic is kept with the workspace. Exported report JSON contains the execution status and verdict.

### Vikunja automated evidence

The Windows run used the official native Vikunja release and its real browser, API, and SQLite-backed backend. Discovery proposed navigation and filling the registered title. The reviewed journey added the existing **Add** control, a wait for the task link, and the two-source contract. The harness created a new service instance on each restart and reopened the saved journey from disk. Live-model drafting remains unverified.

| Scenario | Verdict | Refreshed list | Independent saved state |
| --- | --- | --- | --- |
| [Baseline](../../examples/local-projects/evidence/baseline.json) | PASS | MATCH | MATCH |
| [Incorrect persisted title](../../examples/local-projects/evidence/fault.json) | FAIL | MISMATCH | MISMATCH |
| [Recovery on a fresh fixture](../../examples/local-projects/evidence/recovery.json) | PASS | MATCH | MATCH |
| [Independent read unavailable](../../examples/local-projects/evidence/diagnostic.json) | INCONCLUSIVE | MATCH | UNKNOWN |

The controlled fault changed the title of the single newly created synthetic task through the isolated backend's update API. An authorized read confirmed the update before evidence collection. The dashboard identified `source-2`, `field-3` with the registered label `title`. The report contains the source reason without the observed or expected title. [Draft and approval](../../examples/local-projects/evidence/journey.png) · [Field diagnostic](../../examples/local-projects/evidence/field-diagnostic.png) · [Recovery comparison](../../examples/local-projects/evidence/comparison.png)

Run the automated dashboard check with the disposable Vikunja backend already running.

```powershell
$env:USERX_VIKUNJA_FIXTURE = '1'
npm.cmd --prefix apps/local-dashboard run build
node node_modules/@playwright/test/cli.js test --config playwright.dashboard.config.mjs
```

### Dashboard dependency review

The founder’s two npm audit findings were the dashboard’s development-only Vite and its transitive esbuild bundler dependency. The built dashboard is served by the local Node service. Vite was pinned to 7.3.8 and esbuild was overridden to 0.28.1 within Vite’s allowed range. The dashboard audit returned zero findings after the compatible updates. [Vite advisory](https://github.com/advisories/GHSA-587h-7wmj-h5pm) · [esbuild advisory](https://github.com/advisories/GHSA-g7r4-m6w7-qqqr)

## Discover a previously unregistered application

**Connect application** saves a discovery project from a URL, objective and explicit boundaries. Discovery follows visible links to declared document paths on one origin. It performs GET and HEAD requests only and rejects redirects before contacting the destination. **Authorized GET and HEAD requests are not guaranteed to be side-effect-free.** Confirm that the declared routes are safe on the isolated application. The browser stays offline and the discovery transport streams authorized responses with a 2 MiB limit per body, an 8 MiB total body budget and a 16 KiB header limit per response. The transport requests uncompressed bodies and rejects encodings other than identity. Cancellation aborts the transport and closes the browser. Local discovery permits loopback origins. Staging discovery requires HTTPS with a publicly routable IPv4 DNS resolution; the validated address is used for the connection. JavaScript rendering is optional and uses the same explicit read rules.

Review the application map before generating a candidate. Drafts identify observed controls, possible actions, and unresolved verification requirements. Attach a matching trusted local registry profile to transfer compatible steps into a saved draft. The developer reviews the route, supplies synthetic data and independently authorized observers, resolves the contract and approves execution. Observed JSON reads are leads for investigation. A separate trusted observer must establish the persisted result.

### Windows walkthrough with Baseline Tasks

Baseline Tasks is the pre-existing synthetic application used by the native Playwright baseline. It was absent from UserX's default dashboard registry. Its duplicate control exercises the difference between refreshed UI and backend state. Its in-memory store survives browser reloads for this evaluation and is reset by a backend restart.

Use PowerShell from the active application checkout. Install Node 24.12.0, the repository dependencies and Chromium.

~~~powershell
Set-Location 'H:\my_project\userx\.cleanup-work'
npm.cmd ci --ignore-scripts
npm.cmd --prefix apps/local-dashboard ci --ignore-scripts
npx.cmd playwright install chromium
~~~

In the first PowerShell terminal start the application.

~~~powershell
Set-Location 'H:\my_project\userx\.cleanup-work'
$env:BASELINE_PORT = '4188'
npm.cmd run demo
~~~

In the second terminal provision a synthetic session using the application's fixture and login endpoints. Then launch UserX with its default registry.

~~~powershell
Set-Location 'H:\my_project\userx\.cleanup-work'
$env:BASELINE_PORT = '4188'
$env:USERX_PORT = '4281'
$env:USERX_WORKSPACE = '.artifacts/discovery-demo/workspace.json'
Remove-Item Env:USERX_PROJECT_REGISTRY -ErrorAction SilentlyContinue
$baselineOrigin = 'http://127.0.0.1:4188'
$seed = Invoke-RestMethod "$baselineOrigin/__fixture" -Method Post -ContentType 'application/json' -Body (@{ runId = [guid]::NewGuid().ToString(); mode = 'correct' } | ConvertTo-Json -Compress)
Invoke-RestMethod "$baselineOrigin/api/login" -Method Post -ContentType 'application/json' -Body (@{ email = $seed.email; password = $seed.password } | ConvertTo-Json -Compress) -SessionVariable discoverySession | Out-Null
Invoke-RestMethod "$baselineOrigin/api/projects" -Method Post -ContentType 'application/json' -Body '{"name":"Synthetic project"}' -WebSession $discoverySession | Out-Null
$sessionCookie = $discoverySession.Cookies.GetCookies([Uri]$baselineOrigin)['baseline_session']
$env:USERX_DISCOVERY_BASELINE_SESSION = @{ origin = $baselineOrigin; name = $sessionCookie.Name; value = $sessionCookie.Value } | ConvertTo-Json -Compress
npm.cmd run userx:local
~~~

Open `http://127.0.0.1:4281`. Choose **Connect application** and enter ID `new-tasks`, name `Discovered Tasks`, URL `http://127.0.0.1:4188/`, and objective `Add a task and verify the saved count`. Enable script rendering and list these four authorized resource rules, one per line.

~~~
/client.js
/api/me
/api/projects
/api/tasks?*
~~~

Under **Synthetic session cookie**, enter `baseline_session` and `USERX_DISCOVERY_BASELINE_SESSION`. The synthetic fixture creates the discovery account and project before UserX starts. The scan performs only the browser reads listed above. Confirm authorization, create the project, discover the application, review its map, and generate a candidate. Inspect the proposed title and marker fills and the **Add task** button.

Stop UserX with **Ctrl+C**. Keep Baseline Tasks running and restart UserX in the same terminal with the trusted profile.

~~~powershell
$env:USERX_PROJECT_REGISTRY = 'examples/local-projects/with-baseline-tasks.mjs'
$env:USERX_BASELINE_MODE = 'correct'
npm.cmd run userx:local
~~~

Choose **Discovered Tasks**, rediscover, review and generate again. Select **Baseline Tasks (Synthetic)** and review its registration permissions before attaching it. Open **Discovered journey** and review the transferred navigation, title, marker and submit steps. Add a **Wait for visible control** step for **Tasks (heading)** and apply **Use Baseline Tasks evidence template**. Save the journey, review and approve it, and view the outcome. For the subsequent runs, stop UserX, set `USERX_BASELINE_MODE` to the listed value, and run the same startup command. Open the saved journey and approve each run anew.

| Mode | Expected SDK verdict | Independent observation |
| --- | --- | --- |
| `correct` | PASS | One task in the fresh synthetic account and project |
| `duplicate` | FAIL | Two matching saved tasks while the refreshed UI displays one |
| `correct` | PASS | A new account and project contain one matching task |
| `observer-unavailable` | INCONCLUSIVE | The independent read returns HTTP 503 |

The evaluated setup required four explicit read rules, a seeded synthetic cookie, one trusted write route, registered synthetic title and marker fixtures, and two observers. The four proposed steps transferred to the registered draft. The review added one visible wait and applied the developer's evidence template. Starting UserX with the trusted registry required a new map review. These are observed setup steps from a developer-operated test harness. [Application map](../../examples/local-projects/discovery-evidence/application-map.png) · [Dashboard outcomes](../../examples/local-projects/discovery-evidence/outcomes.png) · [Recorded outcomes](../../examples/local-projects/discovery-evidence/results.json)

To repeat the Windows browser check, use a free dashboard test port. The test starts its own Baseline Tasks process on 4188, so stop the manually started instance first.

~~~powershell
npm.cmd --prefix apps/local-dashboard run build
$env:USERX_DASHBOARD_TEST_PORT = '4282'
npx.cmd playwright test --config playwright.dashboard.config.mjs discovery.spec.mjs
~~~

The discovery draft covers reachable, explicitly allowed pages and a single proposed write. Unmapped client states, unsupported controls, multiple writes and missing observer contracts need developer work. Reviewed maps and provider approvals live in the running service. Projects and registered journeys persist in the workspace. The Anthropic interface is exercised with fixtures and an exact input preview. Live model generation remains unverified. RiskLens remains blocked pending its actual backend.

## First-time user testing agent

Open **Testing agent** or connect a discovery project. Choose a persona, enter the exploration objective, and run the investigation. The agent ranks visible, allowed links by the objective and persona, rejects repeat visits, and stops when it finds a supported entry point, encounters a blocker or reaches a budget. Developer-defined personas accept assumed knowledge and an `Avoid …` constraint. Each navigation stays inside the declared read boundaries and uses the discovery transport above.

The timeline identifies permitted navigation and observed page state. The findings panel groups direct observations, hypotheses to verify and findings reproduced by approved SDK runs. A reached entry point is an exploration result. Business verification requires the trusted observers and the separately reviewed single-write execution. Diagnosing a saved count mismatch still requires checking whether records are missing or duplicated.

A local workspace retains the latest sanitized timeline, structural observations, candidate action references and available provider metrics. Raw page labels and developer-entered model context stay out of saved agent sessions. Re-discover and review the current map to transfer a proposal across a restart. Previously registered journeys remain available through the journey editor.

### Windows startup

~~~powershell
Set-Location 'H:\my_project\userx\.cleanup-work'
npm.cmd ci --ignore-scripts
npm.cmd --prefix apps/local-dashboard ci --ignore-scripts
npx.cmd playwright install chromium
$env:USERX_PORT = '4281'
$env:USERX_WORKSPACE = '.artifacts/first-time-user-agent/workspace.json'
npm.cmd run userx:local
~~~

For Baseline Tasks, start the separate target server and provision the isolated synthetic cookie using the [previous walkthrough](#windows-walkthrough-with-baseline-tasks). The complete dashboard check exercises persona guidance, ambiguous controls, stale observations, blocked and over-budget exploration, provider consent, registration and outcome evidence.

~~~powershell
npm.cmd --prefix apps/local-dashboard run build
$env:USERX_DASHBOARD_TEST_PORT = '4282'
npx.cmd playwright test --config playwright.dashboard.config.mjs discovery.spec.mjs
~~~

The Baseline Tasks evidence includes a separate hand-authored Playwright control against fresh backend fixtures. The measured draft-render, approved-run and manual verification intervals cover different work. Use the run records to compare observable stages, action coverage and corrections. They do not measure developer productivity or human usability. The Trace and Vikunja traces use anonymous document-only exploration against the existing local applications. A script- or auth-dependent surface can stop before the goal even when its separately registered regression is executable. [Sanitized exploration traces, screenshots and evaluation results](../../examples/local-projects/agent-evidence)

If the private Trace fixture is installed, run its registered regression with a fresh evidence directory shared across the four modes. Each run creates fresh Trace data. The shared UserX workspace keeps failure and recovery under the same evidence contract.

~~~powershell
$env:TRACE_FOUNDER_PYTHON = 'H:/my_project/Trace/venv/Scripts/python.exe'
$traceRun = 'product-agent-' + [guid]::NewGuid().ToString('N')
foreach ($mode in @('baseline','fault','recovery','diagnostic')) {
  node examples/assisted-trace/founder/product-run.mjs $mode $traceRun
  if ($LASTEXITCODE -ne 0) { throw "Trace $mode regression failed" }
}
~~~

### Live Anthropic comparison

Use the PowerShell session where you have already configured the authorized `ANTHROPIC_API_KEY` and `USERX_ANTHROPIC_MODEL`.

~~~powershell
Set-Location 'H:\my_project\userx\.cleanup-work'
node scripts/evaluate-first-time-agent.mjs --live
~~~

Review the exact system instruction and all four payloads, then type `SEND SYNTHETIC EVALUATION` to send the two Baseline Tasks cases in both modes. Structural mode includes control and page references, progress, and permitted navigation relationships. Semantic mode adds manually curated synthetic labels and a synthetic objective. In the dashboard, provide that context explicitly and review the generated preview before sending.

The evaluator writes a local report under `.artifacts/first-time-user-agent/`. The report records request attempts, requested and returned model identifiers, provider-reported input and output tokens, elapsed time, safe errors and ordered action coverage against a reviewed worksheet. Rejected whole proposals have no accepted action list. A comparison delta is available when both modes return valid proposals. The worksheet covers two synthetic forms, so the results describe those cases only.

Use **External AI Agent** to draft through an existing Codex CLI or Claude Code session. [Windows installation and evaluation instructions](../../docs/external-ai-mcp.md)

The fixture check below exercises the same plan validation without provider requests or credentials.

~~~powershell
node scripts/evaluate-first-time-agent.mjs --fixture
~~~

# UserX with an external AI agent

UserX can use an authenticated Codex CLI or Claude Code session for journey planning. The TypeScript MCP server runs over stdio and forwards a fixed tool list to the local UserX service. The service owns discovery, workspace writes, saved plans, Playwright execution, and outcome classification. Planning through MCP makes zero UserX model API requests.

For an authorized Windows checkout, start with the [private pilot quick-start](private-pilot.md#start-on-windows) and use **Settings** in the dashboard for connection status.

## Windows setup

From the private checkout, install Node.js 24.12 or later and sign in to the Codex CLI with your existing account. Install the local dependencies and start the synthetic application, dashboard and Codex together.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Start-UserX.ps1 -Setup
```

The launcher checks Node, npm, Codex, Chromium and the loopback ports before starting the dashboard and fixture. It opens the dashboard and runs Codex in the same terminal with the MCP server configured for this session. Omit `-Setup` on repeat starts. Keep the terminal open while using UserX. Press Ctrl+C to stop it.

Use `-DashboardOnly` to start without opening Codex. Copy the connection command printed by the launcher to connect from any PowerShell terminal. For the default port, that command is equivalent to:

```powershell
.\Start-UserX.ps1 -Connect
```

The connection command uses a Windows user-encrypted credential under ignored `.artifacts`. Each launch generates a fresh credential. No shared shell environment or global Codex configuration is required. In Codex, `/mcp` shows the active server.

Use `-Port`, `-FixturePort`, or `-Workspace` to select another local port or workspace. For an already running authorized application, use `-NoFixture` and connect it through Projects. Existing trusted integrations can still use `-ProjectRegistry` and `-Projects`. A workspace uses one local server at a time. UserX automatically recovers a lock whose recorded local process has exited, including the previous PID-only lock format. Active, unknown and foreign-host locks remain in place. Use a local filesystem for the workspace.

### Claude Code

For a manually started UserX service, set its project allowlist and a random 64-character hexadecimal bridge token using `USERX_EXTERNAL_PROJECTS` and `USERX_EXTERNAL_TOKEN`. Use the same token and `USERX_PORT` in the shell that starts an authenticated Claude Code installation. The example below passes them by environment variable reference.

```powershell
$node = (Get-Command node.exe).Source
$entry = (Resolve-Path 'packages/mcp-server/server.ts').Path
New-Item -ItemType Directory -Force '.artifacts' | Out-Null
$mcpFile = Join-Path (Get-Location) '.artifacts/userx-claude-mcp.json'
@{ mcpServers = @{ userx = @{ type = 'stdio'; command = $node; args = @($entry); env = @{
  USERX_EXTERNAL_TOKEN = '${USERX_EXTERNAL_TOKEN}'
  USERX_PORT = '${USERX_PORT}'
} } } } | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $mcpFile -Encoding ascii
claude --strict-mcp-config --mcp-config $mcpFile
```

Use `/mcp` to check the connection. `node.exe` is launched directly. [Official Claude Code MCP configuration](https://code.claude.com/docs/en/mcp)

### Onboard an application from the dashboard

From the UserX checkout, start the dashboard for an already running test application.

```powershell
.\Start-UserX.ps1 -DashboardOnly -NoFixture -Workspace '.artifacts/onboarding/workspace.json'
```

1. Choose **Connect application**, enter the authorized URL, application name and objective, then confirm isolation. Use an anonymous test instance or supply a server-side synthetic cookie through **Synthetic session cookie**.
2. In **Application onboarding**, discover the entry page. Review the listed resources and approve the next read pass. Use **Advanced discovery boundaries** to narrow the pages or paths. A GET route requires the same review as any other resource.
3. Pick a persona, choose which controls may be observed or activated, and approve exact read routes. For a mutation candidate, approve one POST path and enter synthetic text values for its discovered fields.
4. Choose a visible completion signal if one is available. Configure the refreshed UI check with a selector, exact text and expected count. Set up independent saved evidence with an explicitly authorized JSON GET, a synthetic marker, a record count, and comparisons such as `completed=false`. Leave the API path blank when independent evidence is unavailable. The business verdict will be **INCONCLUSIVE**.
5. Review and save the configuration. Enable the local MCP connection for this project, run the launcher's printed `-Connect` command, and share the reviewed adaptive context. Give Codex the displayed project and review ID.

### Draft the configuration with MCP

Once discovery shows the relevant controls, choose **Preview assistant context** and review the projection. Choose **Share reviewed assistant context**, then use **Copy assistant prompt** in the existing connected Codex session. The assistant reads the released snapshot with `get_configuration_context` and submits references through `submit_configuration_proposal`. The release is project-scoped and expires after five minutes. New discovery revokes the previous release.

Choose **Load assistant proposal** and review the goal, exact read routes, synthetic inputs and possible UI checks. Fill any missing route or selector. A potential observer route is a lead for investigation. Set up and verify its credentials, marker and complete response separately using **Test observer connection**. Review the plain-language scope and approve the application configuration. **Configure manually** remains available.

A proposal has no execution permission. A separate journey review authorizes any write. Required observers are preflighted again before execution, and the existing explicit unverified-test control applies when the observer is unavailable. [Measured onboarding comparison](validation/assisted-configuration.md)
6. Open **Manage application permissions** to review newly visible controls. End the current exploration before saving another revision. Share a fresh context to use new permissions.
7. After an approved run, **Share historical evidence with agent** authorizes `get_exploration_history` for the candidate or its exact run ID. The share survives restarts and has its own revocation control.

This workflow supports exact same-origin paths, unique accessible controls, anonymous or server-supplied cookie sessions, text fixtures and one reviewed fetch/XHR POST. Native form navigation submits, redirects, pagination, automatic login and multi-write journeys fall outside this slice. HTTPS staging uses the existing discovery network policy. Developers supply the isolated environment and review authorization, scoping and completeness for observers.

### Reproduce the unfamiliar-app evaluation

The evaluation used the unmodified MIT-licensed Todo app at its pinned revision. [Upstream source](https://github.com/filiporaczewski/claude-todo-app/tree/a34a1564e2d44b675b69dbaba05fcdb604f0db9a)

From the UserX checkout, clone and build the target in an ignored directory.

```powershell
git clone https://github.com/filiporaczewski/claude-todo-app.git .artifacts/generic-target
Set-Location .artifacts/generic-target
git checkout a34a1564e2d44b675b69dbaba05fcdb604f0db9a
npm ci --ignore-scripts
npm run build
```

In the target checkout, start its exported API with in-memory SQLite bound to loopback.

```powershell
@'
import { createApp } from './packages/server/dist/app.js';
import { createDatabase } from './packages/server/dist/db.js';
const db = createDatabase(':memory:');
createApp(db, { corsOrigin: 'http://127.0.0.1:48173' }).listen(48101, '127.0.0.1');
'@ | node --input-type=module -
```

In another terminal in the target checkout, start the compiled frontend.

```powershell
$env:VITE_API_PROXY = 'http://127.0.0.1:48101'
npm run preview --workspace @todo/web -- --host 127.0.0.1 --port 48173 --strictPort
```

In the UserX checkout, run the browser evaluation. Use the Codex CLI's trusted native executable. See **Reproduce the adaptive comparison** below for npm installations that expose a shim.

```powershell
npm --prefix apps/local-dashboard run build
$env:USERX_DASHBOARD_TEST_PORT = '48579'
$env:USERX_GENERIC_TARGET = 'http://127.0.0.1:48173/'
$env:USERX_GENERIC_EVIDENCE = '.artifacts/generic-live'
$env:USERX_GENERIC_LIVE = '1'
$env:USERX_CODEX_BIN = (Get-Command codex.exe).Source
node node_modules/@playwright/test/cli.js test --config=playwright.dashboard.config.mjs generic-onboarding.spec.mjs
```

Unset `USERX_GENERIC_LIVE` for the scripted MCP control. The pinned app has no account system. The disposable instance and database are the isolation boundary. Its dependency install reported audit findings. Keep the evaluation on loopback with synthetic records.

Recorded Windows run on the pinned target:

| Measure | Dashboard onboarding and Codex | Native Playwright |
| --- | --- | --- |
| Setup for the recorded test | 13.99 s of scripted dashboard interaction, excluding target install and build | Hand-authored locators, API checks, and fixture marker in the reproduction test |
| Configuration | Three discovery passes, three approved reads, two authorized controls, one text fixture, and two observers | Browser action locators, exact POST response, refreshed count, and independent GET assertions |
| Execution measured | 3.29 s from dashboard approval to verdict | 0.69 s from the first API check through refreshed UI and saved-state assertions |
| Result | PASS with both sources matching | Both assertions passed |

The harness performed three discovery authorizations, the registration approval, the MCP context release, the execution approval, and historical sharing. Live Codex made six MCP calls and replayed the reviewed **Active** filter followed by one task-creation proposal. The archive was retrieved by the exact run ID over MCP after restarting the UserX service. Native test authoring time and independent developer productivity were not measured.

### Try adaptive exploration

1. Start UserX with the Windows launcher above. Select **Adaptive Tasks (Synthetic)**, open **External AI Agent**, and choose a persona under **Adaptive exploration**.
2. Click **Preview exploration context**. Review the objective, shareable control catalog, and local browser read boundaries. Click **Share reviewed exploration context** and give Codex the displayed project and review ID.
3. Ask Codex to start exploration, try **Quick task setup**, recover from the dead end, and find the task form. Ask it to use the latest revision and action references after each observation. At **Add task**, have it propose the mutation and create a candidate using the observed path and the proposal reference.
4. Click **Review adaptive candidate**. Inspect the replayed interactions, choose **Use Baseline Tasks evidence template**, prepare the approval, and click **Approve and execute** after confirming the exact plan. Ask Codex for the linked evidence with `get_findings_report` and the candidate ID. The adaptive timeline records findings, supporting observations, and the path that led to them.

Try this prompt.

> Use UserX MCP to start exploration for `adaptive-tasks` with review ID `<review ID>`. Investigate Quick task setup and recover through an available action. Observe after each action until the task form is visible. Propose Add task and create a candidate including that proposal. Report observed findings and hypotheses separately.

Each project needs a trusted synthetic integration with an explicit adaptive control, document and read-route catalog. The agent receives the reviewed objective, persona, registered control names, scoped observations and opaque action references. Page content, URLs, selectors, input values and observer credentials stay local. Menus, tabs, and dialogs can reveal new eligible controls from the reviewed catalog. UserX allows one interactive exploration browser per service, up to 10 proposals and 120 seconds per session, with a 45-second idle timeout. Use **Cancel exploration** to close the browser and revoke the released session data. A restart keeps the local timeline and candidate while requiring fresh context review for further browser access.

Registration explicitly declares approved read interactions and routes. UserX checks the control, location, observation revision, and network boundary on each interaction. The offline browser can only use the approved same-origin read transport, which rejects redirects. The selected mutation and registered synthetic text fields are passed to the existing single-write approval flow. Run reports still use the deterministic evidence engine. Adaptive replay is scoped to registered pages and controls with stable roles and names. The current slice uses exact document paths and a bounded request catalog.

### Reproduce the adaptive comparison

Use a free fixture and dashboard test port if the launcher is already running. The test uses an isolated fixture, simulates dashboard review and approval, and writes sanitized comparison data and screenshots into ignored artifacts when the evidence directory is set.

```powershell
npm --prefix apps/local-dashboard run build
$env:USERX_DASHBOARD_TEST_PORT = '46379'
$env:USERX_ADAPTIVE_FIXTURE_PORT = '46397'
$env:USERX_ADAPTIVE_EVIDENCE_DIR = '.artifacts/adaptive-live'
$shim = (Get-Command codex.cmd).Source
$env:USERX_CODEX_BIN = Get-ChildItem -LiteralPath (Join-Path (Split-Path -Parent $shim) 'node_modules/@openai/codex') -Recurse -Filter codex.exe |
  Select-Object -First 1 -ExpandProperty FullName
$env:USERX_LIVE_ADAPTIVE = '1'
node node_modules/@playwright/test/cli.js test --config=playwright.dashboard.config.mjs adaptive.spec.mjs
```

For an installation with `codex.exe` on PATH, use `(Get-Command codex.exe).Source` for `USERX_CODEX_BIN`. The live test uses the existing Codex login. Omitting `USERX_LIVE_ADAPTIVE` runs the scripted MCP regression through the same browser and approval boundaries.

In one Windows evaluation, both planners used the same fixture, reviewed controls, read boundary, and ten-proposal budget. The static planner used the initial observation. The adaptive Codex prompt asked it to try the decoy route first, then find the task form.

| Measure | Static deterministic planner | Adaptive Codex |
| --- | --- | --- |
| Task form reached | No | Yes |
| Proposals | 0 after the initial navigation | 6, including one unexecuted write proposal |
| Invalid / repeated proposals | 0 / 0 | 0 / 0 |
| Dashboard context releases | 1 | 1 |
| Observation findings | Ambiguous control | Ambiguous control, navigation dead end, unexpected dialog |
| Elapsed in the exploration harness | 0.35 s | 27.57 s |

Codex called nine MCP tools in that run. It started the session, made six proposals, created the candidate, and retrieved the timeline. Two separately approved replays used the trusted refreshed UI and independent saved-state observers. The normal replay returned **PASS**, with both sources matching. The seeded duplicate returned **FAIL**, with a matching UI and a saved-state mismatch. The latter finding references the approved run. These are synthetic control results from one evaluation.

### Send a test journey

1. In **External AI Agent**, choose **Structural aliases** or **Reviewed synthetic labels**. Use **Discover and preview context**, inspect the JSON, and click **Share reviewed context**.
2. Ask Codex to use `get_planning_context` for `baseline-tasks` and draft **add one task to the existing project**. Have it use the exact allowed steps, leave evidence expectations empty, call `submit_candidate`, and request human review with the returned ID.
3. Select the candidate and click **Open candidate in editor**. Review the steps, select the registered completion control as needed, and apply **Use Baseline Tasks evidence template**. **Prepare approval** saves the reviewed version under the candidate's journey ID. Review the exact scope and evidence, then click **Approve and execute**.
4. Watch the candidate's status and evidence on the same screen. In Codex, ask for `get_execution_status` and `get_findings_report` with the same `projectId` and `candidateId`. You can also supply a `runId` to retrieve an earlier run for that candidate. Candidate lookups return only explicitly associated executions.

Each execution consumes one human approval. Saved changes are recorded as human edits to the original agent draft. A service restart expires unused approvals and marks unfinished executions interrupted. Completed and cancelled runs remain associated with their candidate. Older reports remain available by run ID with no candidate association.

The create-proposal retry example illustrates the trust boundary. An agent can suggest checking for duplicates, a human supplies the expected record count, and an independent test observer determines whether a duplicate actually exists. A hypothesis, visible confirmation, or unavailable observer gives no basis for a PASS.

## Contract and scope

- The static MCP tools cover project discovery, reviewed context, candidate submission, human-reviewed saving, approval requests, status, report summaries, and run comparison. The dashboard starts browser discovery. Unregistered discovery projects can be enumerated when allowlisted. Plan handoff requires a trusted local registration.
- Context exposes bounded registered actions and synthetic fixture identifiers. Structural mode uses aliases. Semantic mode releases only the reviewed synthetic objective and registered labels and identifiers. The bridge excludes URLs, selectors, fixture values, raw page text, authentication material, traces, environment data and raw observer records.
- `packages/assisted-journey/planning-contract.mjs` defines the portable draft and shared normalization used by the application-map planner, external agents and Anthropic integration. Future providers can produce the same draft envelope. MCP plan evidence stays empty until the human declares it in the existing editor. Proposed findings are bounded hypothesis codes. Free-text model notes are discarded at the bridge.
- Connection status reflects recent tool activity. Shared context lives in the service instance and must be reviewed again after restart. Candidate lifecycle, saved drafts and linked reports are kept in the local workspace. An interrupted save may finish after the client disconnects. Retrying the same reviewed candidate returns the existing saved ID.
- The MCP credential grants only the project-scoped bridge. A client with arbitrary native shell access under the same Windows account has separate capabilities outside that boundary. The bridge runs on loopback and has no tool for approval, arbitrary browser operations, shell, code execution, or filesystem access.

## Evaluation commands

```powershell
npm run typecheck:mcp
npm run test:mcp
npm run test:local-product
node scripts/evaluate-first-time-agent.mjs --fixture
node node_modules/@playwright/test/cli.js test --config=playwright.dashboard.config.mjs external-agent.spec.mjs
```

For one live case, review and share the matching synthetic context as above. On Windows, point `USERX_CODEX_BIN` at the native `codex.exe` if PowerShell resolves `codex` to the npm `.ps1` shim. The evaluator uses an ephemeral CLI session with your existing sign-in and a read-only shell sandbox.

```powershell
$env:USERX_CODEX_BIN = (Get-ChildItem -LiteralPath (Join-Path (npm root -g) '@openai/codex') -Filter codex.exe -Recurse |
  Select-Object -First 1 -ExpandProperty FullName)
node scripts/evaluate-first-time-agent.mjs --external-codex
```

Set `USERX_LIVE_CODEX_FEEDBACK=1` for the end-to-end synthetic test in which Codex drafts a candidate, the dashboard test performs the human approval steps, and Codex retrieves the linked verdict. The normal run uses a scripted MCP client.

Set `USERX_LIVE_CODEX_EVALUATION=1` before running `external-agent.spec.mjs` to run both worksheet cases in both context modes through the real Codex CLI. This opt-in test reviews the synthetic projection, records planning only, and leaves the create-project fixture execution disabled. Supply `USERX_MCP_EVIDENCE_DIR` for local screenshots. The default Playwright run uses a scripted MCP client and the existing trusted task observers for the deterministic verdict matrix.

[Recorded integration evaluation](validation/external-ai-mcp.md)

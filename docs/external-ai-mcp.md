# UserX with an external AI agent

UserX can use an authenticated Codex CLI or Claude Code session for journey planning. The TypeScript MCP server runs over stdio and forwards a fixed tool list to the local UserX service. The service owns discovery, workspace writes, saved plans, Playwright execution, and outcome classification. Planning through MCP makes zero UserX model API requests.

## Windows setup

Use Node.js 24.12 or later and run these commands from the private checkout that contains `packages/mcp-server/server.ts`.

```powershell
Set-Location 'H:\my_project\userx\.cleanup-work'
npm ci --ignore-scripts
npm --prefix apps/local-dashboard ci --ignore-scripts
node node_modules/@playwright/test/cli.js install chromium
npm --prefix apps/local-dashboard run build
```

In a separate PowerShell window, from the same checkout, start the synthetic target.

```powershell
$env:BASELINE_PORT = '4178'
npm run demo
```

In the first window, set up the trusted local service and launch it as a child. This keeps the local bridge credential available to the MCP client in the same PowerShell session. The dashboard continues to work when the external credential and project allowlist are both absent.

```powershell
$env:BASELINE_PORT = '4178'
$env:USERX_PORT = '4179'
$env:USERX_PROJECT_REGISTRY = (Resolve-Path 'examples/local-projects/with-baseline-tasks.mjs').Path
$env:USERX_WORKSPACE = Join-Path (Get-Location) '.artifacts/userx-external/workspace.json'
$env:USERX_EXTERNAL_PROJECTS = 'baseline-tasks'
$env:USERX_EXTERNAL_TOKEN = node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))"
$node = (Get-Command node.exe).Source
$entry = (Resolve-Path 'packages/mcp-server/server.ts').Path
Start-Process -FilePath powershell.exe -ArgumentList '-NoExit', '-Command', 'node packages/local-product/server.mjs'
Start-Process 'http://127.0.0.1:4179'
```

The service runs in its own terminal. Stop it with **Ctrl+C** in that terminal so it releases the workspace lock.

Choose **Baseline Tasks (Synthetic)** and open **External AI Agent**. Select **Structural aliases**, or select **Reviewed synthetic labels** for descriptive application labels. Click **Discover and preview context**, inspect the exact outgoing payload, and click **Share reviewed context**. Discovery operates through the existing registered browser read boundaries. Fresh discovery, revocation, a service restart, or the 30-minute review lifetime removes access to the previous context.

### Codex CLI

Check the existing login with `codex login status`. From the PowerShell window that started UserX, launch the client with the local MCP configuration. Draft submission and approval requests are local planning operations. UserX still requires dashboard approval for execution.

```powershell
codex -c "mcp_servers.userx.command='$node'" `
  -c "mcp_servers.userx.args=['$entry']" `
  -c "mcp_servers.userx.env_vars=['USERX_EXTERNAL_TOKEN','USERX_PORT']" `
  -c 'mcp_servers.userx.required=true' `
  -c "mcp_servers.userx.tools.submit_candidate.approval_mode='approve'" `
  -c "mcp_servers.userx.tools.prepare_approval_request.approval_mode='approve'"
```

Use `/mcp` to check the server in the interactive CLI. The same options can be saved in the `[mcp_servers.userx]` table in your local Codex `config.toml`. Use TOML literal strings for absolute Windows paths and keep the credential in the launching environment. [Official Codex MCP configuration](https://developers.openai.com/codex/mcp)

### Claude Code

Use an already authenticated Claude Code installation. Create a local config file in the ignored artifacts directory and pass it to `claude`. This passes the bridge credential by environment variable reference.

```powershell
$mcpFile = Join-Path (Get-Location) '.artifacts/userx-claude-mcp.json'
@{ mcpServers = @{ userx = @{ type = 'stdio'; command = $node; args = @($entry); env = @{
  USERX_EXTERNAL_TOKEN = '${USERX_EXTERNAL_TOKEN}'
  USERX_PORT = '${USERX_PORT}'
} } } } | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $mcpFile -Encoding ascii
claude --strict-mcp-config --mcp-config $mcpFile
```

Use `/mcp` to check the connection. `node.exe` is launched directly. [Official Claude Code MCP configuration](https://code.claude.com/docs/en/mcp)

### Send a test journey

Ask the client to use `list_projects`, `discover_applications`, `read_application_map`, and `get_planning_context` for `baseline-tasks`. Ask it to draft **add one task to the existing project** using each required field, submit the exact actions with empty `expected`, and call `prepare_approval_request` with the returned candidate ID.

Review the candidate in the dashboard. **Review candidate for saving** allows `save_reviewed_plan` to save that exact version. **Open candidate in editor** lets you check the actions, choose a completion control if needed, and apply **Use Baseline Tasks evidence template**. Review the registered actions and observer contract with **Prepare approval**, then use **Approve and execute**. The dashboard and MCP reports show the verdict from local evidence. Compared runs use the same compatibility logic as the dashboard.

The create-proposal retry example illustrates the trust boundary. An agent can suggest checking for duplicates, a human supplies the expected record count, and an independent test observer determines whether a duplicate actually exists. A hypothesis, visible confirmation, or unavailable observer gives no basis for a PASS.

## Contract and scope

- Ten strict MCP tools cover project discovery, reviewed context, candidate submission, human-reviewed saving, approval requests, status, report summaries, and run comparison. The dashboard starts browser discovery. Unregistered discovery projects can be enumerated when allowlisted. Plan handoff requires a trusted local registration.
- Context exposes bounded registered actions and synthetic fixture identifiers. Structural mode uses aliases. Semantic mode releases only the reviewed synthetic objective and registered labels and identifiers. The bridge excludes URLs, selectors, fixture values, raw page text, authentication material, traces, environment data and raw observer records.
- `packages/assisted-journey/planning-contract.mjs` defines the portable draft and shared normalization used by the application-map planner, external agents and Anthropic integration. Future providers can produce the same draft envelope. MCP plan evidence stays empty until the human declares it in the existing editor. Proposed findings are bounded hypothesis codes. Free-text model notes are discarded at the bridge.
- Connection status reflects recent tool activity. Context and unsaved candidates live in the service instance. Human-reviewed saved drafts and run reports follow existing workspace persistence. An interrupted save may finish after the client disconnects. Retrying the same reviewed candidate returns the existing saved ID.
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

Set `USERX_LIVE_CODEX_EVALUATION=1` before running `external-agent.spec.mjs` to run both worksheet cases in both context modes through the real Codex CLI. This opt-in test reviews the synthetic projection, records planning only, and leaves the create-project fixture execution disabled. Supply `USERX_MCP_EVIDENCE_DIR` for local screenshots. The default Playwright run uses a scripted MCP client and the existing trusted task observers for the deterministic verdict matrix.

[Recorded integration evaluation](validation/external-ai-mcp.md)

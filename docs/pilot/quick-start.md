# Private pilot quick-start

Use the authorized checkout and the revision identified as `private-pilot-v0.1.0-rc.1` by the pilot coordinator. On Windows, install Git and Node.js 24.12.0 with npm. Setup uses the locked dependencies and downloads Playwright Chromium. Manual onboarding runs locally. For AI assistance, use an existing signed-in Codex CLI session.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Start-UserX.ps1 -Setup -DashboardOnly
```

Keep the launcher open and use the printed dashboard URL, normally `http://127.0.0.1:4179`. Omit `-Setup` on later launches. Pass `-NoFixture` when you want to start UserX alongside an already-running app with no sample project server.

## Practice without an agent

1. In **Projects**, select **Baseline Tasks (Synthetic)**. Open **Workflow tools → Author a workflow**, then choose **Discover application** and **Generate draft** with the local deterministic planner.
2. Keep the navigation and title fill. Add **Fill synthetic text** for the `task-marker` field and then **Submit with button → Add task**.
3. Apply **Use Baseline Tasks evidence template**, review the inputs and both sources, and confirm you resolved the draft requirements. Choose **Prepare approval**, confirm the exact actions, and choose **Approve and execute** once. Open **Run history** for the verdict and the separate UI and saved-state assessments.

## Connect one application

1. Use a disposable loopback app with synthetic data, a unique marker, and one testing objective. Under **Projects → Connect application**, enter the local URL and authorize the isolated discovery reads.
2. Choose **Discover with these read boundaries**. Review new resources before approving the next pass. Use **Advanced discovery boundaries** when you need to narrow the list.
3. For **manual onboarding**, choose **Configure manually**. Select the goal control, exact reads, at most one write control and its POST path, and the synthetic inputs. Supply an exact refreshed UI selector and expected text.
4. For **AI-assisted onboarding**, run the launcher’s printed `-Connect` command in a separate PowerShell. Choose **Preview assistant context**, review the projected data, and **Share reviewed assistant context**. Paste **Copy assistant prompt** into the connected Codex session. Load the proposal and check its routes, controls, inputs, and evidence. Supply anything missing or incorrect.
5. Configure the independent saved-state observer. Supply the authorized GET path, marker, expected count and fields. Provide separate cookie credentials in a server-side environment variable if needed. Verify that the read is independent of the write and returns the complete scoped set. Choose **Test observer connection**, then review and approve the full configuration.
6. Author a workflow locally or share a separate reviewed exploration context in **Testing sessions**. Review the steps and sources before approving one execution. Use **Run history** for a manual run or **Findings** for a linked agent session. A missing required observation can leave the verdict `INCONCLUSIVE`. A journey that never ran remains `UNTESTED`.

## Supported paths and limits

| Application | What the pilot can exercise |
| --- | --- |
| Built-in Baseline Tasks and Adaptive Tasks | Local synthetic starter projects with registered checks. Use Baseline Tasks for the no-agent practice. |
| Pinned Chhoto URL, Todo, and Notes | Reproduced with synthetic local fixtures. Follow the Chhoto recipe or engineering controls for exact versions and setup. [Chhoto recipe](../pilot-chhoto.md) · [Todo and Notes controls](../private-pilot.md#engineering-controls-and-reproduction) |
| Your loopback app | One same-origin flow with reviewed read paths, identifiable controls, synthetic text inputs, and one fetch/XHR POST. Bring a separately authorized observer for scoped persisted state. |

Automated login, native form navigation, uploads, multiple writes, third-party redirects, and staging execution are outside this pilot’s supported matrix. Use a fresh fixture or marker between runs. If a write timed out or was interrupted, inspect the target before retrying. The request may have reached the app.

## Troubleshooting

| Symptom | What to do |
| --- | --- |
| Setup cannot find Node.js, dependencies, or Chromium | Check the Node version and access to npm and the Playwright download service. Run the same launcher with `-Setup -Check -DashboardOnly` to verify prerequisites. |
| Port or workspace is busy | Use different `-Port` and `-FixturePort` values, or a new `-Workspace` path. Leave existing workspace and lock files intact. |
| Codex cannot see UserX or its context expired | Run `codex login status`, use the printed connection command, check `/mcp`, and preview and share a fresh context. Enable the local MCP connection in the reviewed configuration to use journey tools. |
| A route or control is missing | Review local discovery proposals and approve only the required changes. Share fresh context after saving a new revision. |
| Observer preflight fails | Follow the displayed diagnostic. Check the server-side credential, direct JSON path, collection, and marker field. An existing marker needs a fresh fixture. Record an unavailable observer if it cannot be verified. |
| A successful page shows an inconclusive outcome | Open the source assessments. Correct the refreshed UI check or independent observer before a new approval. |

Share a sanitized Markdown or JSON report only through the channel the coordinator approved and only with your consent. Review labels and the objective before sharing or pasting into an agent. Keep the workspace, raw traces, credentials, and customer data local. [Session record and feedback](session-template.md)

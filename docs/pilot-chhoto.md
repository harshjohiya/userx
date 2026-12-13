# Founder evaluation with Chhoto URL

Act as a first-time public submitter preparing a release handoff link. Create `launch-handoff` pointing to `https://example.com/product/release-notes`. After refresh, verify that the page is still public and that a separate private read finds exactly one stored link with the expected destination.

This uses [Chhoto URL 7.11.13](https://github.com/SinTan1729/chhoto-url/tree/e06a46f79499d3e7d3b5f4304b5a1ce28725faa5), its upstream public mode, and an empty SQLite database. The target is built from its locked dependencies and runs on loopback. The link is test data. Leave it unopened so the evaluation neither follows the external destination nor records a visit.

## Start on Windows

Use the updated `feat/private-mvp-pilot` checkout with Git, Node.js 24.12 or later, and Chromium from [UserX setup](private-pilot.md#start-on-windows). The first target build needs Rust 1.100 or later with the Windows MSVC toolchain and Visual C++ Build Tools. The launcher reuses the build on subsequent runs.

From the UserX checkout:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\Start-ChhotoPilot.ps1
```

Add `-Setup` if UserX's Node dependencies or Chromium need installation. Keep this window open. Each launch gets a new database, synthetic observer session and UserX workspace under `.artifacts`. Open UserX at `http://127.0.0.1:49452`. Chhoto URL runs at `http://127.0.0.1:49451/`. If a port is busy, pass `-AppPort` or `-DashboardPort` and use the printed URLs.

Use a separate PowerShell in the same checkout for Codex. The launcher keeps the synthetic observer credential local to UserX. It requests Chhoto's remembered administrator session for the disposable server instead of the 15-minute session issued by a plain-text login. UserX uses it only for the configured `GET /api/all` evidence read.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Start-UserX.ps1 -Connect -Port 49452
```

Check `/mcp` in Codex if the UserX tools are missing. `Ctrl+C` in the launcher stops the local services. Start a fresh launch to reuse the same synthetic alias.

## Review permissions and evidence

1. In **Projects**, click **Connect application**. Enter `Chhoto Pilot`, `http://127.0.0.1:49451/`, and `Create the launch handoff short link as a public submitter and verify the saved destination.` Tick **I authorize these reads** and choose **Create discovery project**. Leave **Synthetic session cookie** empty for browser discovery.
2. Under **Application onboarding**, click **Discover with these read boundaries**. Review and approve the listed resources as they appear. Use **Advanced discovery boundaries** to enter exact paths manually. The public page uses `/static/script.js`, `/static/styles.css`, `/assets/favicon.svg`, `/api/whoami`, and `/api/getconfig`. Keep the document list at `/`.
3. Choose **Preview assistant context** to draft the configuration with [MCP assistance](external-ai-mcp.md#draft-the-configuration-with-mcp), or choose **Configure manually**. Keep **First-time user** and **Shorten! (/)** as the goal. Review **Shorten!** as a **Single write proposal** and enable the local MCP connection. Approve the public resource paths from step 2. Discovery can mention an authorization boundary because the page contains a sign-in form. Keep the browser session public.
4. Complete the settings below in the same review form. You can keep the assistant's synthetic URL and alias if you use the same values in the independent comparison. Leave the **Visible completion signal** on **Use the refreshed result check**. The visible check confirms public mode survives refresh. The independent read verifies the link and destination.

| Field | Value |
| --- | --- |
| Approved POST path | `/api/new` |
| Synthetic input for Long URL | `https://example.com/product/release-notes` |
| Synthetic input for Short URL (optional) | `launch-handoff` |
| Visible result selector | `#loading-text` |
| Exact visible text | `Using public mode.` |
| Expected UI count | `1` |
| Read-only API path | `/api/all` |
| JSON array property | Leave blank |
| Synthetic marker field | `shortlink` |
| Synthetic marker value | `launch-handoff` |
| Expected saved record count | `1` |
| Field comparisons | `longlink="https://example.com/product/release-notes"` |
| Observer cookie name in **Separate read-only credentials** | `chhoto-url-auth` |
| Observer environment variable | `USERX_DISCOVERY_CHHOTO_OBSERVER` |

The disposable database starts empty and the approved run adds at most one record, so the private list response covers the full synthetic scope. Tick the authorized complete read and isolated application confirmations. Choose **Test observer connection** to check that the private endpoint returns the configured JSON collection and that the synthetic marker is absent. Resolve any diagnostic, then choose **Review application configuration**, inspect revision 1 and choose **Approve and save application**.

## Explore, approve, and verify

1. Choose **Preview exploration context** under **Testing sessions**. Review the controls and click **Share reviewed exploration context**. Copy the project and review ID shown there. Give Codex this prompt:

   > Use the UserX MCP tools for project `chhoto-pilot` and review ID `<review ID>`. Explore as a first-time public submitter. Observe the current page, propose Shorten! using its current action reference, and create a candidate including that proposed action. Stop at the candidate and report its ID. Use UserX MCP only.

2. In UserX, open **Review adaptive candidate**, click **Use configured evidence**, verify both synthetic values and the one write, check the draft requirements, and click **Prepare approval**. Check the observer result and the exact approval statement, then click **Approve and execute** once. UserX checks the observer again before starting the run. An existing marker requires a fresh fixture. For a connection failure, resolve the diagnostic or explicitly authorize an unverified test. An unverified write gives an `INCONCLUSIVE` result when the saved-state source is the only unknown.
3. In **Findings**, open the matching testing session. Expect `completed` and `PASS`, with `MATCH` for both **Refreshed UI** and **Saved state**. Verify that the linked run refers to the same candidate. Ask Codex to use `get_findings_report` with that candidate ID. Export Markdown, export JSON and try **Copy for coding agent**.
4. Record total setup time, places where the instructions were unclear, and any confirmed findings with steps to reproduce. A successful run can have no direct findings. For `INCONCLUSIVE`, check the source assessment and use **Test observer connection** to diagnose the current connection. A saved `launch-handoff` requires a fresh fixture before another write with that marker.

## Founder evaluations and observer fix

On 2026-12-12, two manual evaluations using fresh databases completed with refreshed UI `MATCH` and saved state `UNKNOWN` (`SOURCE_UNAVAILABLE`). Both SQLite databases contained exactly one `launch-handoff` row with the intended destination. The matching saved configurations used the separate observer cookie, the top-level JSON array at `GET /api/all`, and `shortlink` and `longlink` for the marker and comparison.

Both executions started after the 15-minute observer login expired. Chhoto returns HTTP 401 for that session. The initial freshness read failed, so UserX skipped the post-write read and reported saved evidence as unavailable. The earlier scripted rehearsal finished within one minute of fixture start and both checks matched. The original manual reports retain their `INCONCLUSIVE` verdicts.

Validation with the updated launcher used a new database and a new synthetic marker. The onboarding probe reported a missing credential when configured with a deliberately absent variable, then succeeded with the configured observer. The approved run returned `PASS` with two `MATCH` assessments. A read-only SQLite check confirmed exactly one matching row and the public requester received HTTP 401 from the private list API.

## Rehearsal results

On 2026-12-12, a scripted MCP client exercised the launcher, the three discovery passes, the reviewed candidate, the dashboard approval, and the linked JSON export against the pinned upstream app. The run returned `PASS` with `MATCH` for refreshed public UI and the independently read saved record. An unauthenticated request to `/api/all` was denied both before and after execution. The first Rust build took about 5 minutes 40 seconds on this machine.

The dashboard regression suite passed 15 tests. Three optional external-app cases (Todo, Notes and Docker-backed Vikunja) were skipped for this invocation. Local product (7), authoring (9), MCP (1), and outcome core (91) tests passed.

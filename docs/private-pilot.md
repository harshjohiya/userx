# UserX private pilot

Start with the [participant quick-start](pilot/quick-start.md) and [session worksheet](pilot/session-template.md). Engineering evidence and maintainer gates are in the [private release candidate record](pilot/release-candidate.md).

## Founder acceptance of PR #42

Recorded 2026-12-12. The founder confirmed completing the manual workflow in [PR #42](https://github.com/harshjohiya/userx/pull/42). Adaptive exploration produced a candidate, the founder approved execution, and the resulting run and evidence were linked in Findings. Markdown download, JSON download, and **Copy for coding agent** all worked. This is maintainer acceptance of the product workflow. Independent pilot sessions remain pending.

The founder also ran two public-submit evaluations against an unmodified link-management app. Both completed with saved evidence unavailable after the observer session expired. The fix was validated on a fresh instance. [Chhoto URL manual evaluation and observer fix](pilot-chhoto.md)

## Start on Windows

Use an authorized checkout, PowerShell, and Node.js 24.12 or later with npm. Allow the setup to download the locked dependencies and Playwright Chromium. Sign in to an existing Codex CLI session if you want to use agent exploration. UserX does not require its own model API key.

From the checkout, run:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Start-UserX.ps1 -Setup -DashboardOnly
```

The browser opens the Projects screen at `http://127.0.0.1:4179`. Keep the launcher open. For repeat starts, omit `-Setup`. To start against your already-running test app and skip the sample fixture, add `-NoFixture`. `-Check -DashboardOnly` checks dependencies without starting servers. The launcher prints the connection command for the active port. For the default port, run it from the same checkout in PowerShell:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Start-UserX.ps1 -Connect -Port 4179
```

### Practice with the sample

1. In **Projects**, choose **Adaptive Tasks (Synthetic)** and click **Continue with this project**. Use **Settings** to check whether UserX has received an agent call.
2. In **Testing sessions**, preview the exploration context. Review the objective, persona and approved controls before sharing. Use the project and review ID shown by the dashboard when asking Codex to explore.
3. Ask Codex to investigate Quick task setup, recover using a permitted action, and propose adding one synthetic task when the task form appears. Ask it to create a candidate and report direct observations separately from hypotheses.
4. Open **Review adaptive candidate**. Use the Baseline Tasks evidence template, review the steps and sources, and approve one execution. **Findings** combines the exploration, linked execution and business verdict. **Run history** retains the detailed evidence assessments.

### Connect your own application

1. Start an authorized local or staging instance with a disposable database or tenant. Use synthetic data and credentials. In **Projects**, choose **Connect application**, enter its URL, give it a name and describe one concrete outcome. Confirm the isolation and select the intended persona during review.
2. Begin discovery with the entry page. Review proposed scripts, styles and data reads before enabling them. Grant **Approved read interaction** only for controls you have independently reviewed. If an interaction exposes new controls, end the session, refresh proposals under **Manage application permissions**, and approve a new revision before using them.
3. Configure a stable refreshed UI check. For an outcome that depends on saved state, supply an independent read-only endpoint, synthetically scoped marker, expected count and field comparisons. Confirm that the endpoint returns the complete matching set and choose **Test observer connection**. Use a reviewed visible completion signal when appropriate.
4. Enable the local agent connection, approve the configuration, and use the sample's review and execution steps. The agent proposes a write. A fresh dashboard approval authorizes one execution. To share findings, inspect the report and use **Export Markdown**, **Export JSON**, or **Copy for coding agent**. Choose separately whether to allow the MCP agent to read historical evidence.

Choose **Preview assistant context** after discovery to draft the application configuration through an existing MCP client. Review the released scope, load the proposal, and supply the remaining evidence settings before saving. [Assisted configuration](external-ai-mcp.md#draft-the-configuration-with-mcp) · [Measured comparison](validation/assisted-configuration.md)

### Supported application requirements

- Use a reviewed same-origin browser entry point, bounded read routes and unique accessible control names. Applications should work with the explicitly reviewed paths and without third-party redirects.
- The first write should be one fetch/XHR POST with synthetic text fields. Bring a scoped anonymous test instance or an operator-configured synthetic session cookie. Login automation, native form navigation, file uploads, multi-write transactions and arbitrary script actions are outside the pilot.
- For saved-state verification, use an explicitly authorized, independently scoped read-only endpoint and stable data. Missing independent evidence produces `INCONCLUSIVE` for an outcome that requires it. An approved execution, a business verdict and an exploration state are shown separately.
- Session exports are designed for sharing reviewed synthetic work. They exclude raw browser content, URLs, action references, inputs and credentials. Reviewed labels and the testing objective remain visible. Review the export before sending it outside your team.

## Troubleshooting

| Symptom | Recovery |
| --- | --- |
| Node, packages or Chromium are missing | Install Node.js 24.12 or later and reopen PowerShell. Run the launcher with `-Setup -Check -DashboardOnly`. The installer names the step to retry. |
| A loopback port is occupied | Pass a free `-Port` and, if using the fixture, a different free `-FixturePort`. Use the connection command printed for that run. |
| Workspace reports a lock | Stop the launcher using that workspace, or start on a different `-Workspace`. A verified stopped local owner is recovered automatically. Keep the workspace and lock files intact. |
| Codex has no UserX tools | Keep UserX open, check `codex login status`, run the launcher’s connection command again, and check `/mcp` in that Codex session. In UserX, enable MCP in the reviewed project and check Settings. |
| The agent cannot see a newly displayed control | Open **Manage application permissions** and refresh local proposals. Approve only the needed changes and share a fresh exploration context. |
| Browser shows success but UserX reports `INCONCLUSIVE` | Open the run details. Confirm that the refreshed UI check points to the persisted result and that the independent read returned the complete synthetic scope. Prepare a fresh approval for any rerun. |

## Independent pilot protocol

Invite three to five independent solo developers or early-stage SaaS founders after the owner approves the participants and private distribution route. Each participant uses an application they are authorized to test. Ask them to start with the quick-start and one synthetic goal. Let them try the setup unaided, record when help was requested and what resolved it, and ask permission before collecting a sanitized report or screenshot. Record failures and dropouts. Keep raw traces, credentials, private source and customer data out of the collected material.

For each participant record checkout-to-ready time, onboarding steps and time, human review gates and troubleshooting interventions, agent and tool usage, unsupported actions, time to first meaningful finding, and whether the participant could reproduce that finding. If they produce an equivalent Playwright test, time its authoring, fixture/observer setup and execution separately. A missing measurement stays blank. The automated Todo and Notes controls below are engineering evidence.

Ask each participant:

1. What were you trying to verify, and did you get an answer you could act on?
2. Which finding could you reproduce, and what did you do with it?
3. Where did setup, permission review, or evidence configuration become unclear?
4. Compared with how you would usually test this journey, where did you save or spend extra time?
5. Would you use UserX for another workflow? What would influence that choice?

### Readiness checklist

- [x] Private checkout stays local. Engine, agent and target-app boundaries remain separate.
- [x] Guided projects, connection diagnostics, independent evidence, and exports share one dashboard.
- [x] Founder manually accepted the exploration, execution, linked evidence and export workflow in PR #42.
- [ ] Review local regression and synthetic validation evidence with the maintainer.
- [ ] Confirm required checks for open PRs before any merge.
- [ ] Approve the recipients, delivery route and consent process before distribution.
- [ ] Run the independent sessions, record the results and review whether to continue the experiment.

## Engineering controls and reproduction

A clean archive of the pilot branch installed both lockfiles and downloaded Chromium to an empty browser directory in **105.38 s** on Windows with Node 24.12. The npm cache was available. A check before installation named the missing dependencies and printed the recovery command. After installation, the launcher opened Projects, Settings reported no prior agent activity, and the fixture returned HTTP 200. A second launch on the same port gave an actionable port error.

| Measure | Pinned Todo | Pinned Notes |
| --- | --- | --- |
| Target setup | Prebuilt checkout reused | 13.23 s to create a Python environment and install requirements |
| Dashboard onboarding to first save | 4.03 s | 3.66 s |
| Configuration | Three discovery passes, three read routes, one permission revision | Three discovery passes, five read routes, two permission revisions. Applying the second revision took 0.49 s. |
| Review decisions exercised by the tests | Isolate, approve configuration, share context, approve a run, share history | Isolate, approve two configurations, share each exploration context, approve a run |
| Agent and usage | Live Codex, five tool calls through candidate creation. The separate harness verified the linked run and archive. | Scripted MCP, seven successful calls through candidate creation, five status polls and one report retrieval |
| Approved execution | 1.97 s, `PASS`, refreshed UI and saved state matched | 1.96 s, `PASS`, one refreshed title and one independently observed record with `priority=medium` |
| Equivalent Playwright runtime | 0.21 s, refreshed UI and saved-state assertions | 0.99 s, same outcome checks plus two markup checks |
| First confirmed target-app finding | None recorded | Native Playwright confirmed the modal finding 0.66 s after starting its direct check. UserX recorded the permission-gated journey and outcome. |

These are scripted timing samples on one machine. They omit human decision time and native Playwright authoring, including time to choose selectors or prove observer completeness. Todo historical evidence was retrieved after a service restart. Notes required an additional review because Save only became visible after opening New Note. An attempted comparison on `note_text` hit the generic field-name limit. `priority` was used for the equivalent verified comparison. File uploads, edit/delete requests and filtered list reads were outside the approved Notes scope.

**Reproduce the Notes finding**. Create one synthetic note. Open **+ New Note** again. The visible panel has no `dialog` role. The panel's dismiss control and the table's delete control share the accessible name `×`. The assertions check accessibility semantics. A suggested fix is to give the modal dialog semantics and name the controls by function, then verify focus and dismissal with an assistive technology user.

To repeat Todo, use the pinned application and live Codex test in the [external agent guide](external-ai-mcp.md#reproduce-the-unfamiliar-app-evaluation). For Notes, use Python 3.11 and `uv` to start the pinned, unmodified app. It has no pilot accounts. Loopback and a disposable database isolate the synthetic records.

```powershell
git clone https://github.com/pravinpardeshi/007_Notes_Application_SQLite.git .artifacts/pilot-notes
Set-Location .artifacts/pilot-notes
git checkout 117304e77f114ded2cd8da94c631c33f56d967f8
uv venv --python 3.11 .venv
uv pip install --python .venv/Scripts/python.exe -r requirements.txt
$env:DATABASE_URL = 'sqlite:///./pilot-' + [guid]::NewGuid().ToString('N') + '.sqlite'
.venv/Scripts/python.exe -m uvicorn main:app --host 127.0.0.1 --port 49073
```

From another PowerShell at the UserX checkout, run:

```powershell
npm --prefix apps/local-dashboard run build
$env:USERX_DASHBOARD_TEST_PORT = '49202'
$env:USERX_PILOT_NOTES_URL = 'http://127.0.0.1:49073/'
$env:USERX_PILOT_EVIDENCE = '.artifacts/pilot-evidence'
$env:USERX_ADAPTIVE_EVIDENCE_DIR = $env:USERX_PILOT_EVIDENCE
node node_modules/@playwright/test/cli.js test --config=playwright.dashboard.config.mjs pilot-notes.spec.mjs adaptive.spec.mjs
```

Screenshots in that output directory include `notes-permissions-1.png`, `notes-permissions-2.png`, `notes-session-report.png`, `notes-native-finding.png`, and `pilot-session-report.png`. The Notes harness writes `pilot-notes.json` with actual tool counts and timings. Synthetic artifacts stay local.

## Regression results and current gates

- Chromium dashboard suite with both pinned upstream applications enabled: 17 passed. The Docker-backed Vikunja case was skipped on this machine, which has no Docker command.
- Local product 7, authoring 9, MCP 1, CLI 10, outcome core 91, outcome helper 11, baseline checker 10, and browser-based outcome example 17 passed. The helper versus native comparison reproduced its six expected outcomes, including the three seeded native failures. Type checks passed for the product, MCP, outcome core, helper and Vikunja test types.
- GitHub Actions for PR #40 and PR #41 failed before the jobs started with an account payment or spending-limit annotation. Independent pilot sessions and distribution approval remain pending.

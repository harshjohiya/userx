# Assisted Trace journey authoring

UserX discovers an authorized page in a read-only Chromium session and proposes a structured plan. Review the proposed actions and add the business contract before approval. The CLI runs the approved steps through the existing workflow SDK and saves a redacted report for the local dashboard.

## Reproduce the founder run

Run these commands from the UserX worktree with Node.js 24. The Trace reproduction requires the existing private founder harness at `.artifacts/founder-evaluation`, its isolated Trace snapshot at `runtime/trace`, locked frontend dependencies, an authorized Python environment and FFmpeg. The harness starts new loopback servers, provisions synthetic accounts with short-lived sessions, and keeps its reports and state in the ignored runtime directory. Avoid using a production Trace checkout or credentials.

```powershell
npm ci --ignore-scripts
npx playwright install chromium
$env:TRACE_FOUNDER_PYTHON = 'H:/my_project/Trace/venv/Scripts/python.exe'
node examples/assisted-trace/founder/run.mjs discovery assisted-local
$run = '.artifacts/founder-evaluation/runtime/assisted-local'
Get-Content "$run/candidate.json"
Get-Content examples/assisted-trace/evidence/reviewed.json
Copy-Item examples/assisted-trace/evidence/reviewed.json "$run/reviewed.json"
node examples/assisted-trace/founder/run.mjs baseline assisted-local
node examples/assisted-trace/founder/run.mjs fault assisted-local
node examples/assisted-trace/founder/run.mjs recovery assisted-local
```

The reproduction submits the confirmation only for the exact checked-in review. For interactive authoring against an already running isolated fixture, use new output paths and set `USERX_TRACE_APPROVAL` to your local approval file. The example fixture reads the synthetic password from `TRACE_FOUNDER_PASSWORD`, supplied by the isolated fixture operator.

```powershell
$run = '.artifacts/founder-evaluation/runtime/assisted-interactive'
New-Item -ItemType Directory -Force $run | Out-Null
node packages/cli/userx.mjs propose examples/assisted-trace/session.json "$run/candidate.json"
# Review the candidate and write reviewed.json with the supported actions and expected evidence.
node packages/cli/userx.mjs approve examples/assisted-trace/session.json "$run/reviewed.json" "$run/approval.json"
# At the prompt, enter: approve assisted-meeting-processing r1
$env:USERX_TRACE_APPROVAL = (Resolve-Path "$run/approval.json").Path
node packages/cli/userx.mjs --config examples/assisted-trace/registry.json run assisted-meeting-processing --report "$run/run.json"
```

To view reports, start the dashboard and open the loopback URL it prints. Import [labels.json](evidence/labels.json) as the local label map and import the report files. The checked-in reports also work without the Trace fixture. Select the failed run and **Compare runs** to see recovery.

```powershell
npm --prefix apps/local-dashboard ci --ignore-scripts
npm --prefix apps/local-dashboard run dev
```

## What the author still supplies

- Declare the authorized URL, exact pages and API paths, known-safe control labels and synthetic asset slots in [session.json](session.json). Put staging endpoints behind the explicit staging flag and use HTTPS. The Trace example declares the exact non-sensitive upload query `?diarization_enabled=false`.
- Supply a trusted local fixture module for synthetic authentication, file buffers and independent observation. The browser discovery session permits declared reads. Setup provisions the synthetic session separately. Independently registered saved-state reads use a distinct token. Caller-owned observers establish trust, freshness, scope and completeness.
- Review the plan and register its workflow ID and contract revision. Change the contract revision when the evidence declaration changes. Treat approval files and fixture modules as trusted local inputs, and review them before running. Keep authoring files private if the approved strings contain internal information. CLI execution reports use redacted source references.

The supported actions are exact-path navigation, attaching a declared synthetic buffer, clicking one approved named button with one declared POST route, and waiting for a named control. Browser routes reject redirects, cross-boundary requests and WebSockets. Discovery trusts the operator’s designation of safe read routes. The browser restriction is a route guard for an authorized fixture, so use a separately isolated local or staging environment. Cancellation closes the browser cooperatively and cannot roll back a request the application has already accepted.

A submit requires one matching successful request in the bounded window opened after the button becomes actionable. A missing request, failed response or duplicate detected before the journey finishes is an execution failure. The guard cannot prove the click caused a matching request. A competing script on the authorized page could consume the slot, and later requests can only be blocked while the context is alive. Trusted fixture code runs outside this browser guard. Approval files contain an unkeyed checksum of the reviewed scope, actions and expected evidence. It detects accidental edits. Local code or a user with write access can regenerate it. Older approval files require a fresh review.

The planner function accepts a bounded object with the objective, allowlisted control metadata, permitted links and form method/count summaries. It returns a strict JSON plan. `propose(scope, discovery, provider)` supports another trusted provider function with the same input and output; the CLI uses the deterministic planner and never contacts a model. Provider fixtures tested plan validation and privacy. Real-model generation, live staging and independent participant usability remain untested.

## Founder evidence

Trace revision `8ecb1ca2db422a28502f25072fd72403976896d4` ran on Windows with Chromium, real Trace frontend and backend routes, and deterministic local transcription, extraction and embedding providers. No production data or real model was used.

The [actual candidate](evidence/candidate.json) proposed navigating to `/dashboard` and attaching the synthetic WAV. Review added **Process with Trace**, a bounded wait for **Processing complete**, one refreshed meeting record, and one independently read saved meeting with a matching title, owned extraction and transcript, and expected synthetic summary. The [reviewed plan](evidence/reviewed.json) retains both original steps. Credential setup, separately authenticated reads, field normalization and trust attestations remain application code.

| Fixture | CLI | Refreshed list | Saved state | Native Playwright |
| --- | --- | --- | --- | --- |
| [Clean](evidence/baseline.json) | PASS (0) | MATCH | MATCH | Pass |
| [Controlled wrong saved summary](evidence/fault.json) | FAIL (1) | MATCH | MISMATCH | Failed the expected summary |
| [Restored write, fresh fixture](evidence/recovery.json) | PASS (0) | MATCH | MATCH | Pass |

The harness confirmed the saved summary in isolated storage before running the separate native comparison. Trace successfully showed job completion during the fault. The CLI identified the saved-state source as `source-2` with `SOURCE_FIELD_MISMATCH`. [Dashboard comparison screenshot](evidence/trace-recovery.png)

The native comparison wrote all four browser steps and the outcome assertions directly. The assisted plan drafted two of those steps and let the SDK classify the observations. It still required two manual steps, a route allowance for Trace’s exact upload query, the evidence contract and both readers. The native test needed neither the structured plan nor an approval file. This run measures neither developer time nor a productivity advantage. The plan did not cover meeting detail navigation, AI-semantic quality, duplicate uploads or deletion. RiskLens remains blocked on its actual backend checkout.

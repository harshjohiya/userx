# UserX private pilot v0.1.0-rc.1

The version identifies a pinned source checkout for the Windows loopback pilot. It is separate from the outcome-core package versions. The executable changes are frozen at `d0971dc` on the private PR #42 branch. The candidate tag also includes this release record. Use the [participant quick-start](quick-start.md) and [session worksheet](session-template.md) only for the explicitly authorized cohort. [PR #42](https://github.com/harshjohiya/userx/pull/42)

The owner must approve recipients, checkout access, the collection channel and retention. Each participant must consent before the coordinator collects notes, reports, or screenshots. The maintainer still needs to review the evidence and approve starting the pilot. Product assessment remains **NEEDS CLARIFICATION**. This candidate supports the independent pilot on the verified Windows loopback matrix.

## Focused security and reliability review

| Area | Finding and disposition |
| --- | --- |
| Application isolation | The generic manual authoring discovery path used legacy static-resource allowances. It now uses the same bounded reviewed reads as exact replay, with a browser regression proving that an unreviewed same-origin resource stays blocked. Reviewed browser replay permits one exact synthetic write after approval. Redirects and WebSockets are blocked, service workers are disabled, and the test app and database must be disposable. |
| MCP permissions | The dashboard binds releases to a project and a fresh reviewed context. Stale and foreign references, unsupported tools, and attempts to execute directly through MCP were rejected. The assistant can submit a proposal. The dashboard grants configuration and execution approvals separately. Historical MCP sharing requires a separate choice. |
| Credential handling | The Codex launcher inherited server-only observer variables. It now removes `USERX_DISCOVERY_*` values from the Codex child environment, including differently cased names on Windows. The launcher keeps the MCP credential in a user-encrypted local connection descriptor. The MCP credential grants scoped tool access. A trusted local CLI process also has its ordinary same-user rights, so use only trusted agent and fixture code. |
| Observer preflight | Tests verified missing and malformed credentials, authentication denial, content-type and collection errors, exact marker matching and response timeout. A failed required check blocks the run unless a separate unverified run is authorized. A reused marker blocks the write. An override leaves missing evidence unavailable. The operator still owns app isolation, read authorization and completeness. |
| Report sanitization and reliability | The report parser and privacy controls passed. The shared session export uses projected observations, verdicts and diagnostics. Reviewed labels and objectives can still contain sensitive words and require inspection. Keep raw traces and the full local workspace private. A stopped or timed-out write may already have reached the application. Inspect its state before retrying. |
| First Windows launch | A clean Chromium download completed, and the original five-second launch probe timed out afterward. The bounded startup probe now allows 20 seconds. |

The verified pilot scope is local loopback with trusted checkout code and disposable synthetic fixtures. The Playwright request policy is narrower than an operating-system sandbox. Optional staging discovery uses validated read destinations, while staging write transport has different network handling. Staging execution stays outside the pilot matrix. Restrict test accounts and application privileges even on loopback.

## Verification

| Check | Result |
| --- | --- |
| Windows setup | Node 24.12.0 and npm 11.6.2. Both locked dependency installs reported zero npm audit findings. Chromium downloaded into an isolated checkout-local directory. A setup check at `d0971dc` reusing those browser components completed in 41.414 seconds. |
| Windows startup and manual practice | From the same executable revision with installed dependencies, the dashboard reported readiness in 38.326 seconds. Projects opened, the fixture returned HTTP 200, and the manual Baseline Tasks run returned PASS with UI and saved state both MATCH. Unauthenticated bridge access returned 403, authenticated MCP listed the two sample projects, and a second launcher exited 1 with the actionable port collision message. |
| Product and privacy | Local product 9, MCP 3, authoring 10, CLI 10, dashboard report 9. Root, helper, Vikunja, outcome-core and MCP type checks passed. |
| Dashboard Chromium | 15 passed and seven opt-in cases skipped in the default suite. |
| Pinned application controls | Four Chhoto and Todo manual/scripted MCP replays passed with refreshed UI and independent saved state matching. Separate Todo history and Notes permission-revision controls passed. |
| Outcome and research gates | Outcome core 91, helper unit 11, baseline checker 10, outcome-core browser 17. Native and helper verdicts matched on the six declared controls. The native runner recorded one pass, three intentional failures and two skips. The checker accepted that exact matrix. The Vikunja source audit passed. |
| Docker-backed Vikunja | Docker was unavailable on this Windows host. Real-app and controlled-fault suites remain a hosted or Docker-enabled verification task. |

The founder's two Chhoto runs remain `INCONCLUSIVE`. The earlier blocked live configuration trial remains `UNTESTED`. Engineering controls are synthetic measurements. Independent sessions and participant timings remain unrecorded. [Chhoto observer findings](../pilot-chhoto.md#founder-evaluations-and-observer-fix) · [Assisted configuration evidence](../validation/assisted-configuration.md) · [Historical research ledger](../validation/pilot-measurements.csv)

## PR dependencies and merge plan

All three PRs target `main`. Git ancestry confirmed the #40 head is in #41 and the #41 head is in #42. The other open PRs (#5, #6, #7, #23, #25) are standalone dependency updates outside this stack.

| Order | PR and reviewed base point | State at audit |
| --- | --- | --- |
| 1 | [#40](https://github.com/harshjohiya/userx/pull/40), onboarding `3807fb4` | Open, non-draft. [Dashboard workflow](https://github.com/harshjohiya/userx/actions/runs/48497184632) |
| 2 | [#41](https://github.com/harshjohiya/userx/pull/41), adaptive agent `03d9085` | Open draft. [Dashboard workflow](https://github.com/harshjohiya/userx/actions/runs/48938411911) |
| 3 | [#42](https://github.com/harshjohiya/userx/pull/42), private pilot candidate | Open draft. [Pre-candidate dashboard workflow](https://github.com/harshjohiya/userx/actions/runs/48993072138) |

The three dashboard jobs were blocked before any steps ran. GitHub annotations identify account payment or spending-limit issues. GitHub reported no active branch ruleset for `main` and marked the branch unprotected. The maintainer review and required project checks still govern this plan.

1. Restore hosted Actions. Review #40 and run its applicable checks on the exact head, including the Docker-backed gates. A maintainer may merge it only after successful verification and approval.
2. Refresh #41 against the resulting `main` and review its agent-only diff. If #40 was squash-merged, carry forward only #41's unique changes. Run the checks on the updated head and obtain maintainer approval before any merge.
3. Refresh #42 after #41 using the same approach. Re-run the clean-start and applicable regression checks on the updated revision. Require green checks and human approval before merging. Keep the pilot tag pinned to the verified candidate and use a new candidate version for code changes.

Local verification can support the explicitly authorized private pilot on this pinned revision. Hosted verification and maintainer review remain the merge gates.

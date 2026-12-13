# Assisted configuration comparison

This private control compares manual onboarding at commit `2f6c33f` with MCP-assisted onboarding on the pinned Chhoto URL 7.11.13 and Todo applications. The Playwright harness performs the dashboard review decisions using synthetic data on loopback. The clock starts at **Connect application** and stops after the reviewed configuration is saved. App startup, builds, and subsequent journey execution are outside that interval.

One step is a recorded dashboard action such as filling a field, choosing a control, or clicking a button. Manual configuration values count typed or selected configuration values, including exact paths and evidence fields. A correction changes a non-empty proposed value during review. A human review action is a dashboard action that authorizes a boundary, shares context, confirms isolation or observer scope, or approves the configuration. The counts reflect harness actions and exclude the assistant's MCP calls. A developer copying a prompt into a separate agent may have additional interactions.

| Application and mode | Dashboard steps | Manual values | Configuration review actions | Corrections | Time to save | Assistant time | Verified result |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Chhoto manual | 39 | 16 | 9 | 0 | 4.188 s | — | PASS |
| Chhoto scripted MCP | 28 | 7 | 10 | 0 | 3.893 s | 0.063 s | PASS |
| Chhoto live Codex | 30 | 9 | 10 | 1 | 30.903 s | 27.003 s | PASS |
| Todo manual | 31 | 12 | 8 | 0 | 2.859 s | — | PASS |
| Todo scripted MCP | 25 | 6 | 9 | 0 | 2.839 s | 0.060 s | PASS |
| Todo live Codex | 25 | 6 | 9 | 0 | 27.522 s | 24.486 s | PASS |

Each assisted arm exercised two successful stdio calls. Chhoto needed four discovery passes and Todo needed three in both modes. Each assisted arm added explicit approval to share the scoped assistant context. The assistant supplied the goal, synthetic inputs and reviewed reads. The scripted Chhoto draft used the discovered public-mode UI signal. The final live Chhoto trial needed one correction to expected UI text. Todo still needed a selector for the future result row. An operator supplied missing POST paths and independently configured, authorized and tested the saved-state observer in every arm.

The first live Chhoto drafts reached configuration save but offered no eligible replay action before approval. The measured blocked trial took 48.817 s to save and remained UNTESTED. Discovery then excluded controls and fields inside collapsed disclosures. The final live trials passed.

Each successful run shared a separate exploration context, resolved the draft requirements, and approved a single write. Refreshed UI and independent saved state both matched. The harness checked candidate provenance and confirmed two synthetic records per target for the four-arm scripted comparison. Chhoto rejected the public request for its private list. These are automated operator actions on one machine. Live inference increased wall-clock time in these samples. Human decision time and independent developer usability remain unmeasured.

## Reproduce locally

Build the pinned [Chhoto target](../pilot-chhoto.md) and [Todo target](../external-ai-mcp.md#reproduce-the-unfamiliar-app-evaluation) in their documented ignored directories. Close any fixture instances after building. From the UserX checkout on Windows, archive the manual comparison commit into a new local directory and use the installed dashboard dependencies.

```powershell
$manual = Join-Path (Resolve-Path .artifacts) 'onboarding-baseline-2f6c33f'
New-Item -ItemType Directory -Path $manual
git archive --format=zip --output="$manual/source.zip" 2f6c33f
tar.exe -xf "$manual/source.zip" -C $manual
New-Item -ItemType Junction -Path "$manual/apps/local-dashboard/node_modules" -Target (Resolve-Path apps/local-dashboard/node_modules).Path
npm --prefix "$manual/apps/local-dashboard" run build
npm --prefix apps/local-dashboard run build
node scripts/run-configuration-evaluation.mjs
```

Set `USERX_CONFIG_CODEX_BIN` to the authenticated native Codex executable for the optional live assisted comparison. It uses the existing ChatGPT login and the two scoped MCP tools. The runner keeps measurements in a new ignored directory, binds both targets to loopback, and opens a fresh database per target. The benchmark does not require a UserX model API key.

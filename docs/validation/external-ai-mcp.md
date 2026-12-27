# External AI MCP evaluation

The December 11, 2026 Windows evaluation used the existing authenticated Codex CLI, two synthetic Baseline Tasks worksheet cases, and the private UserX service. Codex accessed the service through its official stdio MCP client. UserX made no model API calls. The first live attempt completed the read tools without submitting drafts. After adjusting the draft schema and configuring Codex to allow the two draft-only calls, the four scored cases below completed.

## Live Codex planning

| Case | Reviewed context | Codex in worksheet order | Deterministic in worksheet order | Invalid | Missing | Extra | Corrections |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Create project | Structural aliases | 3/3 | 3/3 | 0 | 0 | 0 | 0 |
| Create project | Synthetic labels | 3/3 | 3/3 | 0 | 0 | 0 | 0 |
| Add task | Structural aliases | 4/4 | 4/4 | 0 | 0 | 2 | 0 |
| Add task | Synthetic labels | 4/4 | 4/4 | 0 | 0 | 0 | 0 |

Each successful session made seven recorded UserX MCP calls and submitted one accepted draft. Each requested human approval and queried execution status. The structural add-task draft added two registered visible waits after its submit. Removing them gives the worksheet's action sequence. The CLI's `turn.completed` events supplied usage. Input token counts include cached tokens. These counts describe entire CLI turns, including their tool context. [Recorded calls, action scores, and usage](external-agent-evidence/codex-planning.json)

The live runs ended with the approval request and execution status UNTESTED. The synthetic create-project worksheet registration is planning-only. The dashboard screenshot captures the real Codex add-task draft after validation. [Live Codex candidate screenshot](external-agent-evidence/codex-candidate.png)

## Deterministic execution through the MCP and dashboard workflow

An independent scripted MCP client submitted a fixture-authored task draft. The Playwright dashboard regression reviewed and saved the draft, chose the local Baseline Tasks evidence template, exercised the dashboard approval controls, and read the resulting reports through MCP. Each run used a fresh synthetic account and project.

| Scenario | Trusted refreshed UI | Independent saved-state check | Verdict |
| --- | --- | --- | --- |
| Baseline | Matched | Matched | PASS |
| Seeded duplicate | Matched | Count mismatch | FAIL |
| Fresh recovery | Matched | Matched | PASS |
| Observer unavailable | Matched | Unavailable | INCONCLUSIVE |

The duplicate and fresh recovery reports shared a compatible evidence contract. The observer returned `SOURCE_COUNT_MISMATCH` for the duplicate and `SOURCE_UNAVAILABLE` for the missing read. [Fixture outcomes and comparison](external-agent-evidence/fixture-outcomes.json) · [Dashboard outcome screenshot](external-agent-evidence/deterministic-outcomes.png)

## Boundaries and checks

The local MCP regression covered malformed input, project isolation, unreleased and stale context, unregistered application text, free-text notes in agent output, unknown actions, a second submit, attempts to approve with the bridge credential, concurrent draft saves and client cancellation before submission. The local product regression exercised cancellation of an approved run. The inherited discovery regression exercised trusted registration and its own baseline, duplicate, recovery, and observer failure cases.

The results describe two synthetic planning tasks. Claude Code configuration is documented and live Claude Code execution remains unverified. The live Codex evaluation used the owner's existing ChatGPT sign-in through the CLI. These sessions do not establish independent developer validation or product demand. [Reproduction and Windows setup](../external-ai-mcp.md)

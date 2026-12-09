# UserX local CLI

Node.js 24 runs the private CLI directly from the checkout. These commands use a synthetic in-memory fixture to show registration, execution and the report.

```sh
npm run --silent userx -- --help
npm run --silent userx -- --version
npm run --silent userx -- --config examples/local-cli/userx.config.json list
npm run --silent userx -- --config examples/local-cli/userx.config.json run verify-fixture
```

From an existing Playwright project, use `node /path/to/userx/packages/cli/userx.mjs list` and `node /path/to/userx/packages/cli/userx.mjs run meeting-deletion`. The default configuration is `userx.config.json` in the working directory. Pass `--config <file>` before the command to select another registry.

```json
{
  "schemaVersion": 1,
  "workflows": [{ "id": "meeting-deletion", "module": "./meeting-deletion.mjs" }]
}
```

Use a non-sensitive workflow ID containing lowercase letters, digits and hyphens. `list` reads the registry without importing workflow modules. `run` imports only the selected local ESM module. Keep it inside the registry directory, including after resolving symlinks. The module is trusted project code that runs with your process permissions. Keep top-level code free of mutations and keep callback logging off stdout when capturing the JSON report.

Default-export the [workflow options](../outcome-core/README.package.md#run-a-workflow-with-required-observers) from the module. Use one observer callback per declared source. The CLI checks for missing registrations and delegates validation and execution to `runWorkflow`. Your callbacks own browser setup, authorization, evidence trust and resource cleanup. On Ctrl+C the CLI signals cooperative cancellation. A mutation may already have reached the app, so inspect its state before deciding whether to rerun.

A run writes one JSON report with `schemaVersion`, `workflowId`, `configuration`, `journey`, `collection`, and `decision`. Source references such as `source-7` refer to one-based declaration order. The CLI report excludes source labels, observations and exceptions. Errors before execution print a fixed configuration diagnostic to stderr.

Append `--report <new-file>` to save a UTF-8 JSON file for the [local dashboard](../../apps/local-dashboard/README.md). It also records a run ID, timestamp, CLI version, and SDK version. Stdout keeps its existing shape. The CLI reserves the destination before the journey and preserves existing files. If saving fails after execution, stdout still carries the outcome.

Set an optional `contractRevision` such as `r1` on a workflow registry entry to record its developer-assigned evidence revision in saved reports. Increment it when source order, roles, counts or expectations change. Omit it when identity is unknown. The revision is a short counter independent of fixture records and credentials.

| Exit | Meaning |
| --- | --- |
| `0` | `PASS`, or successful help, version or list |
| `1` | `FAIL` |
| `2` | `INCONCLUSIVE`, including a cancelled or failed journey |
| `3` | Invalid command, registry, module or workflow configuration |

Use the CLI when you want a named workflow, stable exit status, and a report to save or pass to another local program. Existing Playwright tests retain their own runner, fixtures and assertions.

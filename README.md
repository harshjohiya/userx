# UserX

UserX investigates whether reusable outcome checks make important SaaS workflows easier to test and diagnose than native Playwright.

**Private experimental repository. Product hypothesis unvalidated; NEEDS CLARIFICATION.** The tools run locally.

For first-time Windows setup, connect an authorized test application or start with the included synthetic demo. The [private pilot quick-start](docs/private-pilot.md#start-on-windows) covers installation, Codex, an approved run, and sharing the findings.

Try the [private local CLI](packages/cli/README.md) from this checkout to list registered workflows and run one with a redacted JSON report.

Open the [local dashboard](apps/local-dashboard/README.md) to import saved CLI reports, inspect evidence, and compare runs. The dashboard includes six sanitized reports from the isolated Trace evaluation.

Try the [private assisted-authoring experiment](examples/assisted-trace/README.md) to draft a Trace journey from an objective, review it, and view the resulting CLI reports.

Start the [unified local product](apps/local-dashboard/README.md#unified-local-product) to discover, draft, edit, approve and run an isolated Trace journey in one interface.

## What works today

TypeScript/Node research tests sign in, create a project and task, refresh, and compare UI with a separate authorized state read. Main includes a task-specific classifier, native Playwright comparison, Vikunja controls, and a prepared participant study kit. Controlled missing/duplicate records are injected research conditions, not discovered Vikunja bugs.

The generic outcome core under `packages/outcome-core/` was merged in [PR #20](https://github.com/harshjohiya/userx/pull/20) as a private experimental alpha. Technical parity is evidence of feasibility, not developer-time savings. Real developer studies remain incomplete.

## Try the private package

With an authorized tarball in your Playwright project, run `npm install --ignore-scripts ./userx-outcome-core-0.1.0-alpha.1.tgz` and import `classifyOutcome` from `@userx/outcome-core`. The [package README](packages/outcome-core/README.package.md) covers checking the archive, observing your app, and diagnosing a failure. The [MIT license](packages/outcome-core/LICENSE) covers the outcome-core implementation and approved package materials.

The private alpha.2 candidate adds [`classifyEvidence`](packages/outcome-core/README.package.md#multiple-required-sources) for multiple independent observations with redacted diagnostics. The accepted alpha.1 archive remains frozen. [Trace founder evaluation](docs/development.md#trace-founder-evaluation)

## Run the existing experiment

With repository access, Node 24 or newer and npm:

```sh
git clone https://github.com/harshjohiya/userx.git
cd userx
npm ci
npx playwright install chromium
npm run typecheck
npm run test:helper-unit
npm run compare:outcome
npm run test:checker
```

Linux may need `npx playwright install --with-deps chromium`. The comparison starts the local fixture server on port 4178; leave that port free. Negative native tests intentionally fail; the comparison validates their evidence and expected verdicts. Green helper tests can mean a correctly detected FAIL, not a healthy application.

## Read next

- [Private Playwright developer preview](examples/developer-preview/README.md)
- [Product and decision gates](docs/product.md)
- [Architecture and classifier boundaries](docs/architecture.md)
- [Developer/user workflow](docs/user-workflows.md)
- [Development roadmap](docs/roadmap.md)
- [Task tracker and current focus](docs/task.md)
- [Development commands and contribution process](docs/development.md)

Evidence: [research index](docs/research/evidence-index.md), [native results](docs/validation/playwright-baseline-results.md), [B/C results](docs/validation/outcome-helper-vs-native-results.md), [Vikunja results](docs/validation/real-app-vikunja-results.md), [controlled faults](docs/validation/vikunja-controlled-faults-results.md), [developer study](docs/validation/vikunja-asynchronous-study-kit.md).

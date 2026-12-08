# UserX

UserX investigates whether reusable outcome checks make important SaaS workflows easier to test and diagnose than native Playwright.

**Private experimental repository. Product hypothesis unvalidated; NEEDS CLARIFICATION.** No released package, CLI, dashboard or hosted service. Open source is a goal; no license is finalized.

## What works today

TypeScript/Node research tests sign in, create a project and task, refresh, and compare UI with a separate authorized state read. Main includes a task-specific classifier, native Playwright comparison, Vikunja controls, and a prepared participant study kit. Controlled missing/duplicate records are injected research conditions, not discovered Vikunja bugs.

The generic outcome core under `packages/outcome-core/` was merged in [PR #20](https://github.com/harshjohiya/userx/pull/20) as a private experimental alpha. Technical parity is evidence of feasibility, not developer-time savings. Real developer studies remain incomplete.

## Try the private package

With an authorized tarball in your Playwright project, run `npm install --ignore-scripts ./userx-outcome-core-0.1.0-alpha.0.tgz` and import `classifyOutcome` from `@userx/outcome-core`. The [outcome core guide](packages/outcome-core/README.md#install-the-private-tarball) covers obtaining and checking the archive, using observations from your app, and reproducing a failure and fresh-fixture rerun.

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

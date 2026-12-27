# UserX landing redesign preview

An isolated, unpublished replacement for the existing distribution landing page. This directory does not change the testing engine, Windows candidate, package scripts, or deployment configuration. Branch: `design/landing-evidence-story`, based on `main` at `8f1692e`.

## Preview

Run `node preview/landing-redesign/tools/serve.mjs` from the repository root, then open http://127.0.0.1:4321. The website also works directly from `index.html`; it needs no runtime dependencies, external fonts, analytics, API, or hosted services.

Public downloads stay unavailable. The page offers candidate metadata and checksum verification instructions without distributing an executable. Publishing, replacing the frozen distribution landing directory, and release clearance require a separate maintainer decision.

## Review materials

- [Reference study and claim provenance](review/reference-study.md)
- Reference screenshots are captured before implementation under `review/reference/` and kept local as review materials; they are not production assets.
- Implementation captures and test results will be stored under `review/screenshots/` and `review/qa-results.json`.

The founder section uses an original typographic composition because no approved photograph has been supplied. Social URLs were supplied by Harsh in this task.

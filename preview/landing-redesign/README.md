# UserX landing redesign preview

An isolated, unpublished replacement for the existing distribution landing page. This directory does not change the testing engine, Windows candidate, root package scripts, or deployment configuration. The sky-theme revision is on `design/sky-theme-reference`, based on `main` at `5cec7be`, following merged redesign PR #48 and coding-harness copy PR #49.

The liquid-glass action-button follow-up is on `design/liquid-glass-buttons`, based on `main` at `cdd229b` after the sky theme merged in PR #50. Its shared `glass-control` class lives in `theme.css` and retains solid fallbacks, keyboard focus and reduced-motion behavior.

The supplied-wordmark update is on `design/user-supplied-wordmark`, based on `main` at `ffd3f03` after PR #51. It replaces the first-pass square mark with the maintainer's transparent `userx.` artwork throughout the preview. [PNG, display-wrapper details and edit prompt](assets/README.md#supplied-userx-wordmark).

## Preview

Run `node preview/landing-redesign/tools/serve.mjs` from the repository root, then open http://127.0.0.1:4321. The website also works directly from `index.html`; it needs no runtime dependencies, remote font requests, analytics, API, or hosted services. The server binds only to loopback.

Public downloads stay unavailable. The page offers candidate metadata and checksum verification instructions without distributing an executable. Publishing, replacing the frozen distribution landing directory, and release clearance require a separate maintainer decision.

## Review materials

- [Reference study and claim provenance](review/reference-study.md)
- Reference screenshots are captured before implementation under `review/reference/` and kept local as review materials; they are not production assets.
- [Side-by-side visual comparison](review/comparison.html), including desktop and mobile reference captures.
- [QA report](review/qa-report.md) and machine-readable `review/qa-results.json`.
- Full-page captures at desktop, laptop, tablet and mobile widths under `review/screenshots/`. Representative artifacts are committed for PR review; other section and interaction captures can be regenerated.

The founder section uses an original typographic composition because no approved photograph has been supplied. Social URLs were supplied by Harsh in this task.

## Reproduce browser checks and screenshots

The development dependencies are isolated from the UserX engine. From this directory:

```powershell
npm ci
npx playwright install chromium
npm test
npm run capture:reference
npm run capture
```

`capture:reference` opens the live reference site and saves attributed screenshots for review. It imports no reference assets into the landing page. Run it before `capture` to regenerate the comparison images.

An existing Chromium executable can be selected with `USERX_CHROMIUM`. `USERX_PLAYWRIGHT_MODULE` can select an existing Playwright installation. Neither override is necessary after the ordinary installation above. The screenshot scripts create their own temporary loopback servers and close them afterward.

## File map

- `index.html`, `styles.css`, `theme.css`, `app.js`, `logo.svg`: the complete static replacement landing page.
- `assets/`: original coastal-sky background, locally hosted Inter and Instrument Serif, and their [provenance, prompt and licenses](assets/README.md).
- `docs.html`, `evidence.html`, `checksums.txt`: offline documentation, claim provenance and gated candidate metadata.
- `tools/`: loopback preview server, reproducible QA and screenshot capture.
- `review/`: design study, review screenshots, visual comparison and validation results; not runtime landing assets.

No deployment configuration is added. The preview remains `noindex, nofollow`. Candidate executables are neither copied nor linked. To replace the existing distribution landing page later, review this directory and obtain release clearance first; do not overwrite the frozen candidate in place.

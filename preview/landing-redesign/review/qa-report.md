# Landing redesign validation

Verified on Windows, 2026-12-27, with Node 24.12.0, the preview's pinned Playwright 1.65.1 and the installed Chromium executable. `USERX_CHROMIUM` selected the existing browser; no engine dependency or source was changed.

**Result: PASS.** The machine-readable [QA record](qa-results.json) contains the exact checks, viewport observations, accessibility findings and nine-stage captions. These checks validate the landing preview and its simulation, not a fresh execution of the UserX testing engine.

## Browser behavior

- All nine manual demo stages matched their expected visible state. A single visible task plus two independently illustrated saved rows produced FAIL; developer repair and a fresh one-record retest produced PASS under `create-task.v1`.
- Real-time playback ran through the complete authored sequence. Typing, pause/resume, progress, replay and fresh evidence reset passed. No time acceleration or hidden test-only stage API was used.
- Reduced-motion preference starts paused with a complete objective, no active animations and no cursor motion. Manual controls remain available.
- The three use cases, UI-only/evidence toggles, arrow/Home/End tab navigation and native keyboard-operated FAQ disclosures passed.
- Mobile menu opens, closes after navigation, and closes on Escape with focus returned to the toggle.
- The Windows download remains disabled, with no executable or ZIP URL in a link. Candidate checksum metadata and asynchronous clipboard copy passed.
- Direct-file offline playback passed. With JavaScript disabled, the page provides a static explanation and an evidence-walkthrough link.
- No external landing-page network requests, broken local links, missing image resources, console errors or runtime errors were observed.

## Responsive inspection

| Width | Inspection | Result |
| --- | --- | --- |
| 320px | Narrow mobile; layout and menu controls | PASS |
| 390px | Mobile; full-page, hero, stacked demo and section captures | PASS |
| 768px | Tablet; full-page and side-by-side product demo | PASS |
| 1280px | Laptop; full-page and hero | PASS |
| 1440px | Desktop; full-page, hero, sections and demo states | PASS |
| 1920px | Wide desktop; layout containment | PASS |

Every tested width had `scrollWidth === viewport width`, complete images and the saved-state readout contained within the application pane. Visual review identified and corrected a tablet readout/control overlap before the final run. Desktop, mobile and process typography and small-label contrast were refined after comparing rendered screenshots.

## Accessibility

axe-core reported **zero violations** with WCAG 2 A/AA, WCAG 2.1 AA, WCAG 2.2 AA and best-practice tags in five rendered views: desktop FAIL, desktop PASS, mobile PASS, documentation and evidence pages. Keyboard behavior and reduced motion were additionally exercised directly.

The automated report retains manual-review entries for contrast over the scenic background and around text glyphs such as decorative return arrows, flow arrows and redundant checkmarks. Hero text was visually reviewed against the rendered artwork at desktop and mobile sizes, with dark navy body copy and large blue display type; evidence and verdicts also retain explicit text labels. An automated result is not a complete accessibility certification or a screen-reader conformance claim.

## Reference review and visual artifacts

[Open the visual comparison](comparison.html). The live reference was inspected in a real Chromium browser at desktop and mobile sizes. Interactions included play/pause/restart, three browser-demo tabs, both use-case views, process illustrations, FAQ, mobile navigation and footer. Initial captures preceded implementation; the final reference captures settle lazy-loaded content.

The comparison uses attributed reference screenshots only as review materials. None is requested or loaded by the UserX landing page. UserX's logo, diagrams, simulation, visual identity and copy are original to this redesign.

## Release boundary

The diff is confined to `preview/landing-redesign/`. No UserX engine, existing root package files, release tags, deployment workflows or frozen distribution files were changed. Public downloads remain gated. No site was deployed, no package was published and no paid service was introduced.

The existing Windows candidate ZIP was read and hashed after implementation. Its SHA-256 matches the pre-existing release manifest:

```text
cc13bbbb5f547972e88448edaba11cfff16d5104aabc1f11f16bb173ca58650f
```

The installation guide and dependency inventory also match their companion recorded checksums. The broader UserX product, pilot review and public-release gates remain separate from this landing-page work.

## Reproduce

From `preview/landing-redesign/`, run `npm ci`, install Chromium with `npx playwright install chromium`, then run `npm test`. `npm run capture:reference` followed by `npm run capture` regenerates the reference study and responsive comparison screenshots. The server and test dependencies are local development tools; the website itself has no runtime dependencies.

## Coding-harness copy follow-up

The developer heading, hero metadata and handoff diagram now describe the developer's preferred coding harness. Copy names Codex, Claude Code, Antigravity and Gemini as development tools used alongside UserX. The guide retains the current candidate's specific built-in Codex setup instructions.

Focused Chromium checks passed at 320, 390, 768, 1280 and 1440px, including the revised text, diagram label, layout containment and guide anchor. Landing-page and documentation axe checks reported zero WCAG A/AA violations, with no runtime errors. Responsive full-page and developer-section screenshots were refreshed. This copy follow-up did not change animation behavior, engine code or release gating.

## Sky-theme follow-up

The requested theme revision uses locally hosted Inter and Instrument Serif italic, a navy-and-blue palette, white/pale-blue sections and an original generated coastal-sky background. The background's provenance and complete built-in image-generation prompt are recorded in [asset notes](../assets/README.md); unmodified font binaries ship with their original OFL license texts.

The complete QA suite was rerun for the theme, adding a local-font and background-loading check. All 14 check groups passed, including the nine-stage simulation at real timing, reduced motion, offline behavior, navigation, checksum controls and release gating. Zero axe violations were reported in the five tested views. Background-image contrast entries remain explicitly identified for visual review. No external asset requests or runtime errors were observed. Captures at 390, 768, 1280 and 1440px, and overflow checks through 1920px, were refreshed.

## Liquid-glass button follow-up

Action controls now share the `glass-control` class: translucent backdrop blur, tinted blue/navy fills, a bright rim, layered inner reflections and a short hover lift. The effect is confined to buttons and action links. Disabled controls stay muted and inactive; reduced motion removes the hover movement. A solid-colour fallback remains available when backdrop blur is unsupported.

The complete 14-group QA suite passed after the button revision, with zero axe violations in the tested views and no runtime errors or external requests. Focused Chromium checks additionally exercised the tinted primary fill, pointer hover, keyboard Tab focus and visible outline, reduced-motion behavior, disabled download and a forced solid fallback. Responsive and comparison captures were refreshed; close-ups record [hover](screenshots/liquid-glass-hover.png) and [keyboard focus](screenshots/liquid-glass-focus.png). The testing engine, simulation logic and release boundary remain unchanged.

## Supplied wordmark follow-up

The supplied lowercase wordmark replaces the first-pass U/check mark across the landing page and documentation. A transparent PNG is retained as the downloadable edited asset; a self-contained SVG viewport embeds it for consistently cropped display. PNG inspection confirmed an alpha range of 0–255, fully transparent corners and no opaque white pixels. The small browser favicon uses the logo's blue-dot motif.

Desktop and mobile captures were visually reviewed on the scenic and pale-blue backgrounds. Wordmark widths adapt in the header, footer, test panel, diagrams and Windows section, without duplicate adjacent UserX text. The existing 14-group browser suite passed, including responsive image loading through 1920px, accessible navigation and the unchanged simulation and download boundary. Updated screenshots are included.

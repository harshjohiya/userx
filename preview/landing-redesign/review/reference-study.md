# Design study and evidence boundaries

Reference inspected live in Chromium on 2026-12-27: https://openbua.com/. Desktop viewport 1440 × 1000; mobile 390 × 844. Full-page and hero screenshots were captured before any website implementation, along with use-case, process, founder and FAQ views.

## Observations

The desktop reference combines a broad centered hero, a compact top navigation, and an oversized browser demonstration extending below the hero. The browser tells a concrete story through an application and adjacent automation panel. A three-column use-case row precedes a two-column process section, a personal founder introduction, restrained FAQ disclosures and a clear final action.

Typography observed: Inter, with a 92.88px desktop hero at weight 570, 64px principal section headings and a 42px founder heading. The reference pairs these with expressive italic display text. The initial rendered hero uses a pale blue landscape behind dark navy text; lower sections alternate white and very pale blue. The page body's computed dark base does not describe the visible hero; rendered screenshots are the source of the visual assessment.

Transitions observed in computed styles range from 150–300ms. Local illustration animations include 320–550ms entrances and several repeating sequences of 3.2–14 seconds. Its demo has restart/pause controls and carrier, spreadsheet and chat views. The mobile version stacks the product panel beneath the browser and condenses navigation into a menu.

The follow-up rendered interaction study exercised play/pause, restart, each browser-demo view, the use-case comparison, process steps two and three, a FAQ disclosure, the footer and the mobile menu. A final capture pass scrolled through the page first to settle lazy-loaded artwork. The initial screenshots preceded implementation; these settled captures are the review artifacts returned with the final design.

## First-pass UserX direction (superseded by the requested theme revision)

- Warm off-white paper, charcoal ink, muted forest green, and clay red reserved for contradictions.
- An original U/check logo, strong sans-serif typography and compact monospace evidence labels.
- Central browser demonstration with a task application, approval, independent evidence and a developer-authored repair. No landscape, copied logo, reference illustrations or reused marketing copy.
- Editorial rules and generous spacing instead of a grid of decorative cards. Original HTML/CSS diagrams remain legible and interactive on mobile.
- One state machine for playback and stepping, readable evidence, explicit simulation labels, semantic controls, and a static initial view for reduced motion.

## Current sky-theme revision

The maintainer requested a closer visual reference for the theme, fonts and background after merging PR #49. A fresh Chromium inspection confirmed Inter variable for primary text, Instrument Serif 400 italic for display accents, navy `#0b1629`, vivid blue `#1955e9`, white and very pale blue section surfaces.

UserX now uses those font families from independently obtained, locally hosted OFL font files, navy-and-blue typography, rounded actions and white/pale-blue sections. Its original coastal-garden illustration supplies the scenic hero atmosphere; no background artwork is copied from the reference. [Asset provenance, exact generation prompt and font licenses](../assets/README.md).

The verification simulation, evidence diagrams and coding-harness wording remain. FAIL retains a distinct red treatment, PASS remains labeled in text, and all execution and download approval boundaries stay unchanged. A subsequent maintainer-supplied branding update replaces the first-pass U/check mark with the black lowercase `userx` wordmark and blue dot, using a transparent background-extraction asset.

## Verified claim sources

| Story | Evidence / boundary |
| --- | --- |
| One visible task, two saved records, then recovery | Existing private candidate installation guide, `C:/Users/Asus/UserX Distribution/v0.1.0-rc.1/INSTALL.md`, steps 3–4. The included demo deliberately enables a duplicate mode. The new website is a simulation, not a new live test or an upstream bug discovery. |
| Count and saved-field verification | `tests/outcome-core/compare.spec.ts`, `docs/validation/outcome-helper-vs-native-results.md`, `examples/local-projects/evidence/`. Real Vikunja count controls deliberately mutate state and may show two refreshed UI rows; the website must not falsely attribute its hidden-duplicate visual to that Vikunja control. |
| Incorrect saved meeting summary | `README.md` validation table and `apps/local-dashboard/README.md` Trace founder results. Controlled local fault; deterministic substitutes for AI processing; no semantic AI quality claim. |
| Codex-assisted preparation and reviewed source excerpts | Frozen distribution `INSTALL.md`, unfamiliar-app onboarding and optional Codex sections. Related reviewed pilot work: PR #42 and `docs/validation/assisted-configuration.md` on branch `feat/private-mvp-pilot`. Not a claim that the pilot is already merged into main or supports arbitrary coding agents. |
| Approval, independence, incomplete evidence | `README.md`, `docs/architecture.md`, outcome-core documentation. PASS only for declared valid checks; missing required observer is INCONCLUSIVE; a journey that did not run remains UNTESTED. |
| Windows candidate | Read-only `release.json`: `0.1.0-rc.1`, win-x64, private-candidate, source `b99ec1e37e4efe050bfaf7ee4f137553505af66f`, archive 173676506 bytes, SHA-256 `cc13bbbb5f547972e88448edaba11cfff16d5104aabc1f11f16bb173ca58650f`. This is metadata, not public release clearance. |

## Compatibility language

Current guided candidate scope: an authorized, disposable loopback application; one anonymous same-origin form POST with text inputs; refreshed UI and a complete separately authorized JSON GET observer. Authentication, uploads, asynchronous processing and cross-origin flows need a reviewed developer integration; Trace is a separate bounded integration. The included deterministic demo needs no AI account. Optional preparation uses the developer's existing signed-in Codex client with reviewed sharing and separate execution approval.

No claims of unrestricted application compatibility, autonomous repairs, measured productivity gains, security certification, production testing or bug-free software. Independent developer validation and broader release remain pending.

# UserX sky-theme assets

`coastal-sky.png` is an original decorative background generated for this UserX theme revision with the built-in `image_gen` tool. It is copied into this project from the generated result, not fetched from OpenBUA. The illustration contains no branding, text, founder likeness or embedded music.

Final generation prompt:

> Use case: illustration-story. Asset type: wide 16:9 landscape background for an original UserX developer-tool landing page. Create a polished hand-painted editorial illustration of a serene open coastal garden on a bright clear morning. Expansive pale powder-blue sky should occupy the upper 65% of the image as smooth quiet negative space for dark website headline text and a large product demo. Soft fluffy white cumulus clouds drift only at the far left and far right edges, leaving the center open and calm. Lower third: a gentle blue inlet and low rolling green coastal headlands, with soft grasses and a few tiny white wildflowers in the foreground corners. Coastal garden landscape, no alpine mountains, no village, no boats, no cypress trees. Restrained natural sky blue, sea blue, muted leaf green and warm white. Atmospheric painted gouache with delicately detailed edges and a warm approachable mood; premium website backdrop rather than cartoon clipart. Landscape continues naturally to all edges. No people, no characters, no buildings, no product mockup, no UI, no typography, no symbols, no logo, no text or watermark. This is original scenery for UserX, not a reproduction of another website illustration. Generate a wide high-resolution background.

## Locally hosted fonts

The rendered reference's font families were inspected directly in Chromium. The same open-license typefaces are obtained independently through Fontsource and served locally:

| Project asset | Upstream package | License |
| --- | --- | --- |
| `fonts/inter-latin-variable.woff2` | `@fontsource-variable/inter` 6.0.1, `inter-latin-wght-normal.woff2` | [SIL Open Font License 1.1](fonts/Inter-LICENSE.txt) |
| `fonts/instrument-serif-latin-italic.woff2` | `@fontsource/instrument-serif` 6.0.0, `instrument-serif-latin-400-italic.woff2` | [SIL Open Font License 1.1](fonts/Instrument-Serif-LICENSE.txt) |

The binary fonts are unmodified. Their original license texts are included. No font requests go to Google, Fontsource or OpenBUA when the landing page runs. No additional runtime package or paid service is required.

## Supplied UserX wordmark

The maintainer supplied the black lowercase `userx` wordmark with a blue dot in `codex-clipboard-991910a9-aa7c-49e2-b70b-31534df01c7d.png` and requested background removal and website integration.

- [Transparent PNG](userx-logo-transparent.png): background-extraction output from the built-in `image_gen` tool. Its alpha channel includes full transparency, all corners are transparent, and there are no remaining opaque white pixels.
- `../logo.svg`: a self-contained SVG display wrapper embedding that PNG. Its viewBox trims transparent outer padding without repainting or resampling the edited PNG. This is a raster-backed display asset, not a traced vector font or redrawn SVG logo.
- `../favicon.svg`: a compact blue-dot favicon based on the wordmark's punctuation.

The former U/check mark is replaced in the landing header/footer, documentation headers, testing panel, process illustration, integration diagram and Windows candidate section. Product and workflow text continues to use the name UserX.

Exact background-extraction prompt (built-in image editing mode):

> Use case: background-extraction. Edit target: the supplied userx. logo image. Remove ONLY the solid white background, leaving a genuinely transparent alpha channel. Preserve the exact existing lowercase black 'userx' lettering and the bright blue dot after the x: identical letter shapes, weight, spacing, proportions and colours. Do not redesign, redraw, stylize, add effects, shadows or outlines, or substitute a font. Keep the edges sharp and clean with no white halo. Crop the transparent canvas tightly around the complete wordmark, with a small even transparent safety margin, so it is ready to use as a horizontal website logo. No additional content, no fake checkerboard background. Return a transparent PNG.

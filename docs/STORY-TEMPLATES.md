# Cinematic story templates and layered export

ReelStory renders one `StoryDocument` into the editor preview and every export. The document keeps the TMDB backdrop and poster as separate elements; nothing is flattened into a background image.

## Templates

The four cinematic compositions live in `packages/templates/src/cinematic-templates.ts` and are selectable from the editor and the template gallery.

| Layout ID       | Template    | Composition                                                               |
| --------------- | ----------- | ------------------------------------------------------------------------- |
| `poster`        | Poster      | Full-bleed backdrop, contained poster, title, meta, stars, reviewer.      |
| `side-review`   | Side Review | Centered poster on paper, stars and serif review underneath.              |
| `half-and-half` | Half & Half | Full-width poster on top, warm cream editorial review panel underneath.   |
| `review-card`   | Review Card | Full-bleed backdrop, peeking poster, floating paper card with the review. |

The legacy layouts (`spotlight`, `cinematic`, `review`, `minimal`) and palettes (`noir`, `film-stock`, `midnight`, `poster-glow`) remain available and unchanged.

`templateId` still means palette. New documents store their composition in `layoutId`. Saved documents without `layoutId` keep the legacy behavior.

## Artwork rules

Each cinematic layout declares its primary artwork in `metadata.primaryArtwork`, mirrored by `primaryArtwork` on the layout preset.

| Layout      | Primary artwork | Poster treatment                                      | Backdrop   |
| ----------- | --------------- | ----------------------------------------------------- | ---------- |
| Poster      | backdrop        | Contained, secondary layer                            | Full-bleed |
| Side Review | poster          | Centered, natural ratio, visible side margins         | None       |
| Half & Half | poster          | Full-width top half, `fit: "cover"`, no border/shadow | None       |
| Review Card | backdrop        | Peeking, secondary layer                              | Full-bleed |

- Backdrops are full-bleed and painted with `preserveAspectRatio="xMidYMid slice"`. Poster and Review Card use a top and bottom gradient scrim; Review Card keeps the lower scrim.
- Posters use `preserveAspectRatio="xMidYMid meet"` (`fit: "contain"`) unless the layout explicitly covers a frame. Half & Half uses `fit: "cover"` so the top panel fills the width without stretching, and removes the poster border and drop shadow.
- Preview builds resolve TMDB artwork at `w1280` for backdrops and `w780` for posters.
- Export swaps TMDB artwork to the original size through `metadata.posterPath` and `metadata.backdropPath`.
- Poster is never substituted for a missing backdrop, and a backdrop is never substituted for a missing poster.
- Missing backdrops fall back to the palette surface or gradient while the contained poster stays visible. Missing posters fall back to a typographic placeholder with title, year, and director. The export panel names the missing artwork source.

## Safe zones

`packages/ui-tokens/src/safe-zones.ts` is the single source for the 1080 × 1920 canvas and the approved safe area:

- top: 269px
- bottom: 340px
- left / right: 65px

New cinematic documents store these values. The legacy templates keep their existing positions, including the diary eyebrow at `y = 180`, so existing golden exports stay pixel-stable.

## Text fitting

Cinematic text elements can opt into renderer metadata:

- `uppercase` renders edited text in uppercase without changing the stored content. Half & Half uses it for the title.
- `lineHeightRatio` multiplies the author size for line spacing. Legacy templates do not set it, so their spacing stays unchanged.
- `autoFit` steps the font size down toward a floor until the wrapped text fits `rect.height`, then truncates with an ellipsis if it still cannot fit. Preview and export share this renderer, so they match.

Half & Half, Side Review, Poster, and Review Card set `autoFit` on their long text so short and long reviews both stay inside the composition.

## Render modes

`renderStoryDocumentToSvg(document, options)` supports three modes:

- `complete` — every element.
- `background` — every element except posters. Positioning and text stay intact.
- `poster-only` — posters only, with a transparent background and no grain or poster shadow.

It also accepts an explicit `crop`, `transparentBackground`, and exported `fontFaceCss`.

## Export modes

`packages/export/src/story-export.ts` creates a platform-neutral plan:

| Mode             | Output                                                                                                                                          |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `complete`       | 1080 × 1920 opaque complete story PNG.                                                                                                          |
| `background`     | 1080 × 1920 opaque PNG without the poster layer.                                                                                                |
| `poster-sticker` | Transparent poster PNG. Default is cropped to the poster bounds plus 5% padding; `full-canvas` keeps original story coordinates at 1080 × 1920. |

Poster stickers have genuine alpha. The cropped variant can be smaller than 1080 pixels wide; that is expected because Instagram scales the imported sticker.

## Prepare for Instagram

The editor exposes three downloads:

- Download Complete Story
- Download Background
- Download Poster Sticker

The poster sticker button is disabled when a film has no poster image. Sticker format defaults to cropped, with a full-canvas option. The panel also warns when the layout's declared primary artwork is missing: a missing backdrop keeps the palette background, and a missing poster shows the typographic placeholder.

For Half & Half and Side Review, the background export intentionally leaves the poster area empty because the poster is the primary artwork. Place the exported poster sticker over that area in Instagram. Complete exports already contain the poster in position.

Instagram cannot import a positioned sticker through the web. The exported poster is a transparent PNG that the user adds with the sticker tool, then moves, scales, and rotates manually. There is no Instagram composer integration or share intent in this build.

## CORS and fonts

Export fetches artwork with `mode: "cors"` and a timeout, converts each image to a data URI, then rasterizes the SVG. Original-size requests fall back to `w1280` artwork when the original is unavailable. Failed images clear the layer so the built-in fallback renders, and the export panel shows a visible warning instead of silently shipping a degraded file.

Exported SVG embeds a Latin subset of Cormorant Garamond, Inter, and JetBrains Mono as base64 WOFF2 `@font-face` rules. The font data is imported dynamically only when an export runs, so the main editor bundle stays small. The OFL notice is in `packages/renderer/font-assets`.

## Known limitations

- Legacy templates keep their old safe-zone positions, including the `y = 180` eyebrow.
- Font embedding changes text rasterization compared with the pre-change export. Golden baselines are captured from the post-font pipeline with the legacy builder before layout changes.
- Instagram rendering is unverified inside the Instagram app. Alpha and dimensions are verified through PNG inspection in Chromium.
- Native Instagram sharing, Android intents, iOS URL schemes, pasteboard handoff, and media-library fallbacks are deferred to Milestone 5.
- `pnpm lint` remains unavailable because the repository has no ESLint configuration.

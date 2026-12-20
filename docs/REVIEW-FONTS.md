# Review fonts

The review toolbar's font picker reads its families from the registry in
`packages/ui-tokens/src/fonts.ts`. Each entry carries the id used in the
document (`activity.reviewStyle.font`), the label, the group, the CSS family,
available weights, italic availability, source, license, committed file paths
and the average character-width factor used for line wrapping.

## Sources and licenses

- **Google Fonts (OFL 1.1).** The latin woff2 files and each family's `OFL.txt`
  are committed under `apps/web/public/fonts/google/<id>/`. The base64 export
  modules in `packages/renderer/src/font-data/` are generated from those files.
- **Fontshare (ITF Free Font License).** The ITF license allows embedding and
  self-hosting but does not allow redistributing the font files in a public
  repository, and it forbids subsetting or converting them. The files are
  therefore not committed. Run `pnpm fonts:fetch` to download them (and a
  manifest) into `apps/web/public/fonts/fontshare/`, which is gitignored. The
  picker and the exporter read them from there; without the files those
  families fall back to the template font.

## Wrapping

The renderer estimates characters per line as `width / (fontSize * factor)`.
The factor is the measured average advance in em for a prose sample, taken per
font in a browser with `measureText` and stored in the registry. Documents
without a selected font keep the original `0.52` factor, so their output is
unchanged.

## Adding a font

1. Add the woff2 files (and the license text) under the matching public folder.
2. Add a registry entry with its measured `charWidthFactor`.
3. For OFL families, generate a `packages/renderer/src/font-data/<id>.ts` module
   and add it to the loader map in `review-font-data.ts`.
4. Add the id to `ReviewFontSchema` in `packages/validation/src/schemas.ts`.

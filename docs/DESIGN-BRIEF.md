# ReelStory redesign brief: Vite-derived Violet Studio

## Direction

A crisp, ruled cinema studio. Inter Tight headlines, quiet Inter for interface
text, JetBrains Mono only for technical figures. 1px plum-grey hairlines on dark
(`#16171D`) and cool neutral hairlines on light (`#FFFFFF`) replace card boxes.
Electric violet (`#6B1EB9`) is the single brand accent; grainy violet texture
anchors hero panels and the primary button ring on dark. Posters and backdrops
are the only saturated imagery.

The tool comes first. Studio Home opens on the working Studio, not a marketing
hero. Every screen treats the poster as the hero.

## Type

| Role       | Face                   | Size / line | Use                                     |
| ---------- | ---------------------- | ----------- | --------------------------------------- |
| Display XL | Inter Tight 500        | 56 / 0.98   | Screen titles, film title in the Studio |
| Display L  | Inter Tight 500        | 40 / 1.02   | Section titles                          |
| Display M  | Inter Tight 600        | 28 / 1.1    | Card and modal titles                   |
| Display S  | Inter Tight 500        | 22 / 1.2    | Minor headings                          |
| Body       | Inter 400              | 16 / 28px   | Default text                            |
| Body S     | Inter 400              | 13 / 1.5    | Captions, metadata                      |
| Label      | Inter 500              | 12 / 1.3    | Sentence-case labels, nav, filters      |
| Data       | JetBrains Mono 400     | 11-12 / 1.4 | Numbers, dimensions, dates, counts      |

Cormorant Garamond is reserved strictly for story canvas preview/export
(`preload: false`) and is never used in UI chrome. No tracked-caps eyebrows,
no italic word inside a roman heading, no mid-dot meta strings. Mono is only
for data.

## Spacing and layout

- Scale: 4, 8, 12, 16, 24, 32, 40, 56, 72, 96.
- Page gutter 40 desktop, 20 mobile. Content max width 1240, centered; grids
  stay fixed while gutters grow.
- Section gap 72 desktop, 40 mobile. Card padding 20-24.
- Radii: 2 (rules/chips), 12 (inputs, small cards), 18 (sheets), pill only for
  the single primary action.
- Shell: top masthead with a hairline rule, not a side rail.

## Color roles

| Token        | Dark                  | Light                 | Role                                      |
| ------------ | --------------------- | --------------------- | ----------------------------------------- |
| bg           | #16171D               | #FFFFFF               | App background                            |
| surface      | #14121A               | #F6F6F7               | Panels, inputs, cards                     |
| elev         | #24252B               | #EFF0F3               | Hover, menus, sheets, primary dark fill   |
| line         | #3B3440               | #E2E2E3               | Hairline rules and borders                |
| line-soft    | #2E2E32               | #ECECEE               | Subtle dividers, poster frame borders     |
| line-header  | #3B3440               | #E5E4E7               | Masthead bottom border                    |
| control-line | #7C7386               | #7C7C82               | Interactive input/control borders         |
| text         | #FFFFFF               | #000000               | Primary text                              |
| text-soft    | #B9B9BB               | #3C3C43               | Subtitles, quotes, secondary copy         |
| muted        | #938B9B               | #5F5F65               | Secondary metadata (never on accent-soft) |
| subtle       | #98989F               | #6E6E75               | Eyebrows, inactive tabs, search labels    |
| accent       | #6B1EB9               | #6B1EB9               | Brand violet                              |
| accent-text  | #B07DE3               | #6B1EB9               | Violet links, active nav, focus rings     |
| accent-soft  | rgba(107, 30, 185,.18)| rgba(107, 30, 185,.18)| Selected fill, hover                      |
| on-accent    | #FFFFFF               | #FFFFFF               | Text on solid violet                      |
| note         | #241437               | #EADFF5               | Violet-tinted callout / note surface      |
| success      | #5FB89A               | #246A55               | Saved, imported                           |
| warning      | #E6A94B               | #8A5A12               | Semantic warnings only (never brand)      |
| error        | #DF7376               | #AD3F43               | Error text                                |
| error-fill   | #A83238               | #AD3F43               | Destructive fill                          |

## Components

AppHeader (masthead nav), SectionHeading, Rule, TextLink, PrimaryButton,
SecondaryButton, SegmentedControl, SwatchCard, PosterCard, TemplateCard,
StoryCardPreview, ExportPanel, SearchField, FilterTabs, ModalSheet, EmptyState.

One primary button per view: `--elev` fill with a 3px grainy violet ring on
dark, solid `--accent` fill on light. Cards lose their boxes; content sits on rules.

## Motion

CSS only. 220ms ease-out for screen changes, 220ms for the export panel,
180ms chevron, 200ms poster hover lift. Transform and opacity only. Every
animation sits behind `prefers-reduced-motion: no-preference`; the global
reduce rule stays.

## What changes in .local/DESIGN.md

- Nav is a masthead, not an icon rail.
- Home is tool-first; the marketing hero is reduced to a masthead line.
- Type roles rebalanced: Inter Tight for UI hierarchy, Inter for UI body/labels,
  JetBrains Mono for data only; Cormorant Garamond is story-preview-only (`preload: false`).
- Tracked-caps eyebrows removed; labels are sentence case in the body face.
- Mid-dot meta strings replaced with separate fields.
- Vite-derived violet palette (`#16171D` dark / `#FFFFFF` light, `#6B1EB9` accent,
  `#B07DE3` dark `--accent-text`, `--note`, `--control-line`, `--error-fill`).
- Amber is restricted strictly to semantic warnings; never used for brand, accent, glow, or ratings.
- Cards lose their borders; hairline rules and spacing carry structure.

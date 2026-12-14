# ReelStory redesign brief: Projection Room

## Direction

A film magazine you can work in. Editorial serif headlines, a quiet sans for
interface text, mono only for technical figures. Hairline rules and generous
whitespace replace card boxes. Projector Amber is the single signal; teal stays
an ambient glow. Posters and backdrops are the only saturated imagery.

The tool comes first. Studio Home opens on the working Studio, not a marketing
hero. Every screen treats the poster as the hero.

## Type

| Role       | Face                   | Size / line | Use                                     |
| ---------- | ---------------------- | ----------- | --------------------------------------- |
| Display XL | Cormorant Garamond 500 | 56 / 0.98   | Screen titles, film title in the Studio |
| Display L  | Cormorant Garamond 500 | 40 / 1.02   | Section titles                          |
| Display M  | Cormorant Garamond 600 | 28 / 1.1    | Card and modal titles                   |
| Display S  | Cormorant Garamond 500 | 22 / 1.2    | Minor headings                          |
| Body       | Inter 400              | 15 / 1.55   | Default text                            |
| Body S     | Inter 400              | 13 / 1.5    | Captions, metadata                      |
| Label      | Inter 500              | 12 / 1.3    | Sentence-case labels, nav, filters      |
| Data       | JetBrains Mono 400     | 11-12 / 1.4 | Numbers, dimensions, dates, counts      |

No tracked-caps eyebrows, no italic word inside a roman heading, no mid-dot
meta strings. Mono is only for data.

## Spacing and layout

- Scale: 4, 8, 12, 16, 24, 32, 40, 56, 72, 96.
- Page gutter 40 desktop, 20 mobile. Content max width 1240, centered; grids
  stay fixed while gutters grow.
- Section gap 72 desktop, 40 mobile. Card padding 20-24.
- Radii: 2 (rules/chips), 12 (inputs, small cards), 18 (sheets), pill only for
  the single primary action.
- Shell: top masthead with a hairline rule, not a side rail.

## Color roles

| Token       | Dark                 | Light                | Role                                 |
| ----------- | -------------------- | -------------------- | ------------------------------------ |
| bg          | #08090B              | #F6F2EA              | App background                       |
| surface     | #101215              | #FFFDF8              | Panels, inputs                       |
| elev        | #171A1E              | #EFE9DD              | Hover, menus, sheets                 |
| line        | #2A2E36              | #D8CFBD              | Hairline rules and borders           |
| text        | #F2EFE8              | #1A1A1F              | Primary text                         |
| muted       | #9A968D              | #6B6860              | Secondary text                       |
| accent      | #E6A94B              | #8A5A12              | Projector Amber: one signal per view |
| accent-soft | rgba(230,169,75,.14) | rgba(138,90,18,.10)  | Selected fill, hover                 |
| on-accent   | #1A1306              | #FFF9EF              | Text on amber                        |
| glow        | rgba(47,111,102,.28) | rgba(47,111,102,.12) | Ambient teal only                    |
| success     | #5FB89A              | #3D997C              | Saved, imported                      |
| error       | #D9686B              | #C24D50              | Errors                               |

## Components

AppHeader (masthead nav), SectionHeading, Rule, TextLink, PrimaryButton,
SecondaryButton, SegmentedControl, SwatchCard, PosterCard, TemplateCard,
StoryCardPreview, ExportPanel, SearchField, FilterTabs, ModalSheet, EmptyState.

One primary button per view. Cards lose their boxes; content sits on rules.

## Motion

CSS only. 220ms ease-out for screen changes, 220ms for the export panel,
180ms chevron, 200ms poster hover lift. Transform and opacity only. Every
animation sits behind `prefers-reduced-motion: no-preference`; the global
reduce rule stays.

## What changes in .local/DESIGN.md

- Nav is a masthead, not an icon rail.
- Home is tool-first; the marketing hero is reduced to a masthead line.
- Type roles rebalanced: serif for hierarchy, sans for UI, mono for data only.
- Tracked-caps eyebrows removed; labels are sentence case in the body face.
- Mid-dot meta strings replaced with separate fields.
- Line token lightened; accent-soft and paper roles added.
- Cards lose their borders; hairline rules and spacing carry structure.
- Light theme is a warm paper editorial theme with equal quality.

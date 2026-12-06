export type StoryPrimaryArtwork = "poster" | "backdrop";

export interface StoryLayoutPreset {
  id: string;
  name: string;
  description: string;
  cinematic: boolean;
  defaultPaletteId: string;
  primaryArtwork?: StoryPrimaryArtwork;
}

export const cinematicLayoutIds = [
  "poster",
  "side-review",
  "half-and-half",
  "review-card",
] as const;

export type CinematicLayoutId = (typeof cinematicLayoutIds)[number];

export const legacyLayoutIds = [
  "spotlight",
  "cinematic",
  "review",
  "minimal",
] as const;

export type LegacyLayoutId = (typeof legacyLayoutIds)[number];

export function isCinematicLayoutId(
  value: string | undefined | null,
): value is CinematicLayoutId {
  return cinematicLayoutIds.includes(value as CinematicLayoutId);
}

export const storyLayouts: StoryLayoutPreset[] = [
  {
    id: "poster",
    name: "Poster",
    description:
      "Full-bleed backdrop with a contained poster and review details.",
    cinematic: true,
    defaultPaletteId: "noir",
    primaryArtwork: "backdrop",
  },
  {
    id: "side-review",
    name: "Side Review",
    description:
      "Centered poster on warm paper with a serif review underneath.",
    cinematic: true,
    defaultPaletteId: "film-stock",
    primaryArtwork: "poster",
  },
  {
    id: "half-and-half",
    name: "Half & Half",
    description:
      "Full-width poster on top with a cream editorial review panel below.",
    cinematic: true,
    defaultPaletteId: "film-stock",
    primaryArtwork: "poster",
  },
  {
    id: "review-card",
    name: "Review Card",
    description:
      "Floating paper card with a peeking poster over a full-bleed backdrop.",
    cinematic: true,
    defaultPaletteId: "noir",
    primaryArtwork: "backdrop",
  },
  {
    id: "spotlight",
    name: "Spotlight",
    description: "Legacy centered poster with title, meta, stars, and review.",
    cinematic: false,
    defaultPaletteId: "noir",
  },
  {
    id: "cinematic",
    name: "Cinematic",
    description: "Legacy large poster with a cinematic title block.",
    cinematic: false,
    defaultPaletteId: "noir",
  },
  {
    id: "review",
    name: "Review Focus",
    description: "Legacy compact poster above a centered review.",
    cinematic: false,
    defaultPaletteId: "noir",
  },
  {
    id: "minimal",
    name: "Minimal Card",
    description: "Legacy minimal layout with a date eyebrow.",
    cinematic: false,
    defaultPaletteId: "noir",
  },
];

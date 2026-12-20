export type ReviewFontGroupId = "modern" | "gen-z" | "editorial";

export type ReviewFontSource = "google" | "fontshare";

export type ReviewFontLicense = "OFL-1.1" | "ITF-FFL";

export interface ReviewFontFile {
  weight: string;
  style: "normal" | "italic";
  file: string;
}

export interface ReviewFontDefinition {
  id: string;
  label: string;
  group: ReviewFontGroupId;
  family: string;
  weights: string[];
  hasItalics: boolean;
  source: ReviewFontSource;
  license: ReviewFontLicense;
  files: ReviewFontFile[];
  charWidthFactor: number;
}

export const reviewFontGroups: { id: ReviewFontGroupId; label: string }[] = [
  { id: "modern", label: "Modern sans" },
  { id: "gen-z", label: "Gen Z / expressive" },
  { id: "editorial", label: "Editorial" },
];

export const reviewFonts: ReviewFontDefinition[] = [
  {
    id: "general-sans",
    label: "General Sans",
    group: "modern",
    family: "General Sans",
    weights: ["400", "500", "600", "700"],
    hasItalics: true,
    source: "fontshare",
    license: "ITF-FFL",
    files: [],
    charWidthFactor: 0.4412,
  },
  {
    id: "satoshi",
    label: "Satoshi",
    group: "modern",
    family: "Satoshi",
    weights: ["400", "500", "600", "700"],
    hasItalics: true,
    source: "fontshare",
    license: "ITF-FFL",
    files: [],
    charWidthFactor: 0.4346,
  },
  {
    id: "switzer",
    label: "Switzer",
    group: "modern",
    family: "Switzer",
    weights: ["400", "500", "600", "700"],
    hasItalics: true,
    source: "fontshare",
    license: "ITF-FFL",
    files: [],
    charWidthFactor: 0.439,
  },
  {
    id: "inter",
    label: "Inter",
    group: "modern",
    family: "Inter Variable",
    weights: ["400", "500", "600", "700"],
    hasItalics: true,
    source: "google",
    license: "OFL-1.1",
    files: [{ weight: "400", style: "italic", file: "italic-400.woff2" }, { weight: "500", style: "italic", file: "italic-500.woff2" }, { weight: "600", style: "italic", file: "italic-600.woff2" }, { weight: "700", style: "italic", file: "italic-700.woff2" }, { weight: "400", style: "normal", file: "normal-400.woff2" }, { weight: "500", style: "normal", file: "normal-500.woff2" }, { weight: "600", style: "normal", file: "normal-600.woff2" }, { weight: "700", style: "normal", file: "normal-700.woff2" }],
    charWidthFactor: 0.4708,
  },
  {
    id: "manrope",
    label: "Manrope",
    group: "modern",
    family: "Manrope",
    weights: ["400", "500", "600", "700"],
    hasItalics: false,
    source: "google",
    license: "OFL-1.1",
    files: [{ weight: "400", style: "normal", file: "normal-400.woff2" }, { weight: "500", style: "normal", file: "normal-500.woff2" }, { weight: "600", style: "normal", file: "normal-600.woff2" }, { weight: "700", style: "normal", file: "normal-700.woff2" }],
    charWidthFactor: 0.4532,
  },
  {
    id: "plus-jakarta-sans",
    label: "Plus Jakarta Sans",
    group: "modern",
    family: "Plus Jakarta Sans",
    weights: ["400", "500", "600", "700"],
    hasItalics: true,
    source: "google",
    license: "OFL-1.1",
    files: [{ weight: "400", style: "italic", file: "italic-400.woff2" }, { weight: "500", style: "italic", file: "italic-500.woff2" }, { weight: "600", style: "italic", file: "italic-600.woff2" }, { weight: "700", style: "italic", file: "italic-700.woff2" }, { weight: "400", style: "normal", file: "normal-400.woff2" }, { weight: "500", style: "normal", file: "normal-500.woff2" }, { weight: "600", style: "normal", file: "normal-600.woff2" }, { weight: "700", style: "normal", file: "normal-700.woff2" }],
    charWidthFactor: 0.46,
  },
  {
    id: "dm-sans",
    label: "DM Sans",
    group: "modern",
    family: "DM Sans",
    weights: ["400", "500", "600", "700"],
    hasItalics: true,
    source: "google",
    license: "OFL-1.1",
    files: [{ weight: "400", style: "italic", file: "italic-400.woff2" }, { weight: "500", style: "italic", file: "italic-500.woff2" }, { weight: "600", style: "italic", file: "italic-600.woff2" }, { weight: "700", style: "italic", file: "italic-700.woff2" }, { weight: "400", style: "normal", file: "normal-400.woff2" }, { weight: "500", style: "normal", file: "normal-500.woff2" }, { weight: "600", style: "normal", file: "normal-600.woff2" }, { weight: "700", style: "normal", file: "normal-700.woff2" }],
    charWidthFactor: 0.4585,
  },
  {
    id: "onest",
    label: "Onest",
    group: "modern",
    family: "Onest",
    weights: ["400", "500", "600", "700"],
    hasItalics: false,
    source: "google",
    license: "OFL-1.1",
    files: [{ weight: "400", style: "normal", file: "normal-400.woff2" }, { weight: "500", style: "normal", file: "normal-500.woff2" }, { weight: "600", style: "normal", file: "normal-600.woff2" }, { weight: "700", style: "normal", file: "normal-700.woff2" }],
    charWidthFactor: 0.4624,
  },
  {
    id: "instrument-sans",
    label: "Instrument Sans",
    group: "modern",
    family: "Instrument Sans",
    weights: ["400", "500", "600", "700"],
    hasItalics: true,
    source: "google",
    license: "OFL-1.1",
    files: [{ weight: "400", style: "italic", file: "italic-400.woff2" }, { weight: "500", style: "italic", file: "italic-500.woff2" }, { weight: "600", style: "italic", file: "italic-600.woff2" }, { weight: "700", style: "italic", file: "italic-700.woff2" }, { weight: "400", style: "normal", file: "normal-400.woff2" }, { weight: "500", style: "normal", file: "normal-500.woff2" }, { weight: "600", style: "normal", file: "normal-600.woff2" }, { weight: "700", style: "normal", file: "normal-700.woff2" }],
    charWidthFactor: 0.4489,
  },
  {
    id: "albert-sans",
    label: "Albert Sans",
    group: "modern",
    family: "Albert Sans",
    weights: ["400", "500", "600", "700"],
    hasItalics: true,
    source: "google",
    license: "OFL-1.1",
    files: [{ weight: "400", style: "italic", file: "italic-400.woff2" }, { weight: "500", style: "italic", file: "italic-500.woff2" }, { weight: "600", style: "italic", file: "italic-600.woff2" }, { weight: "700", style: "italic", file: "italic-700.woff2" }, { weight: "400", style: "normal", file: "normal-400.woff2" }, { weight: "500", style: "normal", file: "normal-500.woff2" }, { weight: "600", style: "normal", file: "normal-600.woff2" }, { weight: "700", style: "normal", file: "normal-700.woff2" }],
    charWidthFactor: 0.4558,
  },
  {
    id: "clash-display",
    label: "Clash Display",
    group: "gen-z",
    family: "Clash Display",
    weights: ["400", "500", "600", "700"],
    hasItalics: false,
    source: "fontshare",
    license: "ITF-FFL",
    files: [],
    charWidthFactor: 0.4547,
  },
  {
    id: "cabinet-grotesk",
    label: "Cabinet Grotesk",
    group: "gen-z",
    family: "Cabinet Grotesk",
    weights: ["400", "500", "600", "700"],
    hasItalics: false,
    source: "fontshare",
    license: "ITF-FFL",
    files: [],
    charWidthFactor: 0.4159,
  },
  {
    id: "bricolage-grotesque",
    label: "Bricolage Grotesque",
    group: "gen-z",
    family: "Bricolage Grotesque",
    weights: ["400", "500", "600", "700"],
    hasItalics: false,
    source: "google",
    license: "OFL-1.1",
    files: [{ weight: "400", style: "normal", file: "normal-400.woff2" }, { weight: "500", style: "normal", file: "normal-500.woff2" }, { weight: "600", style: "normal", file: "normal-600.woff2" }, { weight: "700", style: "normal", file: "normal-700.woff2" }],
    charWidthFactor: 0.4629,
  },
  {
    id: "unbounded",
    label: "Unbounded",
    group: "gen-z",
    family: "Unbounded",
    weights: ["400", "500", "600", "700"],
    hasItalics: false,
    source: "google",
    license: "OFL-1.1",
    files: [{ weight: "400", style: "normal", file: "normal-400.woff2" }, { weight: "500", style: "normal", file: "normal-500.woff2" }, { weight: "600", style: "normal", file: "normal-600.woff2" }, { weight: "700", style: "normal", file: "normal-700.woff2" }],
    charWidthFactor: 0.5888,
  },
  {
    id: "syne",
    label: "Syne",
    group: "gen-z",
    family: "Syne",
    weights: ["400", "500", "600", "700"],
    hasItalics: false,
    source: "google",
    license: "OFL-1.1",
    files: [{ weight: "400", style: "normal", file: "normal-400.woff2" }, { weight: "500", style: "normal", file: "normal-500.woff2" }, { weight: "600", style: "normal", file: "normal-600.woff2" }, { weight: "700", style: "normal", file: "normal-700.woff2" }],
    charWidthFactor: 0.4333,
  },
  {
    id: "space-grotesk",
    label: "Space Grotesk",
    group: "gen-z",
    family: "Space Grotesk",
    weights: ["400", "500", "600", "700"],
    hasItalics: false,
    source: "google",
    license: "OFL-1.1",
    files: [{ weight: "400", style: "normal", file: "normal-400.woff2" }, { weight: "500", style: "normal", file: "normal-500.woff2" }, { weight: "600", style: "normal", file: "normal-600.woff2" }, { weight: "700", style: "normal", file: "normal-700.woff2" }],
    charWidthFactor: 0.4837,
  },
  {
    id: "sentient",
    label: "Sentient",
    group: "editorial",
    family: "Sentient",
    weights: ["400", "500", "600", "700"],
    hasItalics: true,
    source: "fontshare",
    license: "ITF-FFL",
    files: [],
    charWidthFactor: 0.4728,
  },
  {
    id: "gambetta",
    label: "Gambetta",
    group: "editorial",
    family: "Gambetta",
    weights: ["400", "500", "600", "700"],
    hasItalics: true,
    source: "fontshare",
    license: "ITF-FFL",
    files: [],
    charWidthFactor: 0.4291,
  },
  {
    id: "instrument-serif",
    label: "Instrument Serif",
    group: "editorial",
    family: "Instrument Serif",
    weights: ["400"],
    hasItalics: true,
    source: "google",
    license: "OFL-1.1",
    files: [{ weight: "400", style: "italic", file: "italic-400.woff2" }, { weight: "400", style: "normal", file: "normal-400.woff2" }],
    charWidthFactor: 0.3343,
  },
  {
    id: "gloock",
    label: "Gloock",
    group: "editorial",
    family: "Gloock",
    weights: ["400"],
    hasItalics: false,
    source: "google",
    license: "OFL-1.1",
    files: [{ weight: "400", style: "normal", file: "normal-400.woff2" }],
    charWidthFactor: 0.4516,
  },
];

export function reviewFontById(
  id: string | undefined,
): ReviewFontDefinition | undefined {
  if (!id) return undefined;
  return reviewFonts.find((font) => font.id === id);
}

function firstFamily(fontFamily: string | undefined): string | undefined {
  if (!fontFamily) return undefined;
  return fontFamily
    .split(",")[0]
    ?.trim()
    .replace(/^["']|["']$/g, "")
    .toLowerCase();
}

export function reviewFontForFamily(
  fontFamily: string | undefined,
): ReviewFontDefinition | undefined {
  const family = firstFamily(fontFamily);
  if (!family) return undefined;
  return reviewFonts.find((font) => font.family.toLowerCase() === family);
}

export const reviewFontPublicPath = (font: ReviewFontDefinition, file: string) =>
  font.source === "fontshare"
    ? `/fonts/fontshare/${font.id}/${file}`
    : `/fonts/google/${font.id}/${file}`;

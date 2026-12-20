import type { FontDataFace } from "./font-types";

const loaders: Record<string, () => Promise<{ faces: FontDataFace[] }>> = {
  "inter": () => import("./font-data/inter"),
  "manrope": () => import("./font-data/manrope"),
  "plus-jakarta-sans": () => import("./font-data/plus-jakarta-sans"),
  "dm-sans": () => import("./font-data/dm-sans"),
  "onest": () => import("./font-data/onest"),
  "instrument-sans": () => import("./font-data/instrument-sans"),
  "albert-sans": () => import("./font-data/albert-sans"),
  "bricolage-grotesque": () => import("./font-data/bricolage-grotesque"),
  "unbounded": () => import("./font-data/unbounded"),
  "syne": () => import("./font-data/syne"),
  "space-grotesk": () => import("./font-data/space-grotesk"),
  "instrument-serif": () => import("./font-data/instrument-serif"),
  "gloock": () => import("./font-data/gloock"),
};

export async function loadReviewFontData(
  fontId: string,
): Promise<FontDataFace[]> {
  const loader = loaders[fontId];
  if (!loader) return [];
  const module = await loader();
  return module.faces;
}

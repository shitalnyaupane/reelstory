import {
  reviewFontById,
  reviewFontPublicPath,
  type ReviewFontDefinition,
} from "@reelstory/ui-tokens";
import { loadReviewFontData } from "@reelstory/renderer/review-font-data";
import type { ReviewFontFaceData } from "@reelstory/renderer/fonts";

interface ManifestFace {
  weight: string;
  style: "normal" | "italic";
  file: string;
}

type FontshareManifest = Record<string, ManifestFace[]>;

interface LoadableFace {
  weight: string;
  style: "normal" | "italic";
  url: string;
}

let manifestPromise: Promise<FontshareManifest | null> | null = null;
const loadedFonts = new Map<string, Promise<void>>();

function fontshareManifest(): Promise<FontshareManifest | null> {
  manifestPromise ??= fetch("/fonts/fontshare/manifest.json")
    .then((response) => (response.ok ? response.json() : null))
    .catch(() => null);
  return manifestPromise;
}

function supportsWeight(faceWeight: string, weight: number): boolean {
  const values = faceWeight.split(/\s+/).map(Number);
  return weight >= Math.min(...values) && weight <= Math.max(...values);
}

async function loadableFaces(
  definition: ReviewFontDefinition,
  weight?: number,
): Promise<LoadableFace[]> {
  if (definition.source === "google") {
    const faces = await loadReviewFontData(definition.id);
    return faces
      .filter(
        (face) => weight === undefined || supportsWeight(face.weight, weight),
      )
      .map((face) => ({
        weight: face.weight,
        style: face.style,
        url: `data:font/woff2;base64,${face.data}`,
      }));
  }

  const manifest = await fontshareManifest();
  const faces = manifest?.[definition.id] ?? [];
  return faces
    .filter(
      (face) => weight === undefined || supportsWeight(face.weight, weight),
    )
    .map((face) => ({
      weight: face.weight,
      style: face.style,
      url: reviewFontPublicPath(definition, face.file),
    }));
}

export function isFontshareFont(id: string | undefined): boolean {
  return reviewFontById(id)?.source === "fontshare";
}

export function loadFontFaces(id: string, weight?: number): Promise<void> {
  if (typeof document === "undefined") return Promise.resolve();
  const key = `${id}:${weight ?? "all"}`;
  const existing = loadedFonts.get(key);
  if (existing) return existing;

  const definition = reviewFontById(id);
  if (!definition) return Promise.resolve();

  const promise = (async () => {
    const faces = await loadableFaces(definition, weight);
    await Promise.all(
      faces.map(async (face) => {
        const fontFace = new FontFace(definition.family, `url(${face.url})`, {
          weight: face.weight,
          style: face.style,
          display: "swap",
        });
        document.fonts.add(fontFace);
        await fontFace.load();
      }),
    );
  })().catch(() => {
    loadedFonts.delete(key);
  });

  loadedFonts.set(key, promise);
  return promise;
}

export async function reviewFontFacesForExport(
  id: string,
): Promise<ReviewFontFaceData[]> {
  const definition = reviewFontById(id);
  if (!definition || definition.source !== "fontshare") return [];

  const faces = await loadableFaces(definition);
  return Promise.all(
    faces.map(async (face) => {
      const response = await fetch(face.url);
      if (!response.ok) throw new Error(`Could not load ${face.url}`);
      const bytes = new Uint8Array(await response.arrayBuffer());
      let binary = "";
      for (const byte of bytes) binary += String.fromCharCode(byte);
      return {
        family: definition.family,
        weight: face.weight,
        style: face.style,
        data: btoa(binary),
      };
    }),
  );
}

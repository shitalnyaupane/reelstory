"use client";

import {
  createStoryExportPlan,
  downloadImageBlob,
  inlineStoryImages,
  rasterizeSvgToBlob,
  type StickerFormat,
  type StoryExportMode,
} from "@reelstory/export";
import {
  tmdbBackdropImageUrl,
  tmdbPosterImageUrl,
} from "@reelstory/movie-providers";
import { renderStoryDocumentToSvg } from "@reelstory/renderer";
import type { StoryDocument } from "@reelstory/validation";
import { verifiedLetterboxdAvatarUrl } from "@reelstory/validation";
import { reviewFontForFamily } from "@reelstory/ui-tokens";
import { isFontshareFont, reviewFontFacesForExport } from "./font-loader";

const IMAGE_TIMEOUT_MS = 8000;

export interface ExportStoryOptions {
  mode: StoryExportMode;
  stickerFormat?: StickerFormat;
}

export interface ExportStoryResult {
  blob: Blob;
  fileName: string;
  width: number;
  height: number;
  warnings: string[];
}

export function hasPosterImage(document: StoryDocument): boolean {
  return document.elements.some(
    (element) => element.type === "poster" && Boolean(element.content),
  );
}

export function hasPrimaryArtwork(document: StoryDocument): boolean {
  const primaryArtwork = document.metadata?.primaryArtwork;

  return document.elements.some(
    (element) =>
      (element.type === "poster" || element.type === "backdrop") &&
      (!primaryArtwork || element.type === primaryArtwork) &&
      Boolean(element.content),
  );
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read image data."));
    reader.readAsDataURL(blob);
  });
}

async function fetchImageAsDataUrl(
  url: string,
  timeoutMs = IMAGE_TIMEOUT_MS,
): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      mode: "cors",
      cache: "force-cache",
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Image request failed with ${response.status}.`);
    }

    return await blobToDataUrl(await response.blob());
  } finally {
    clearTimeout(timeout);
  }
}

export function prepareExportDocument(document: StoryDocument): {
  document: StoryDocument;
  fallbackUrls: Map<string, string>;
} {
  const fallbackUrls = new Map<string, string>();

  const elements = document.elements.map((element) => {
    if (element.type === "poster") {
      const posterPath = element.metadata?.posterPath;
      if (typeof posterPath !== "string") return element;

      const originalUrl = tmdbPosterImageUrl(posterPath, "export");
      if (!originalUrl) return element;

      const previewUrl = tmdbPosterImageUrl(posterPath, "preview");
      if (previewUrl) fallbackUrls.set(originalUrl, previewUrl);

      return { ...element, content: originalUrl };
    }

    if (element.type === "backdrop") {
      const backdropPath = element.metadata?.backdropPath;
      if (typeof backdropPath !== "string") return element;

      const originalUrl = tmdbBackdropImageUrl(backdropPath, "export");
      if (!originalUrl) return element;

      const previewUrl = tmdbBackdropImageUrl(backdropPath, "preview");
      if (previewUrl) fallbackUrls.set(originalUrl, previewUrl);

      return { ...element, content: originalUrl };
    }

    return element;
  });

  return {
    document: { ...document, elements },
    fallbackUrls,
  };
}

function reviewFontId(document: StoryDocument): string | undefined {
  for (const element of document.elements) {
    const font = reviewFontForFamily(element.style?.fontFamily);
    if (font) return font.id;
  }
  return undefined;
}

function exportImageUrl(url: string): string {
  return verifiedLetterboxdAvatarUrl(url)
    ? `/api/v1/letterboxd/avatar?url=${encodeURIComponent(url)}`
    : url;
}

export function mergeFontFaceCss(
  baseCss: string,
  selectedCss: string | null | undefined,
): string {
  if (!selectedCss || selectedCss === baseCss) return baseCss;
  return `${baseCss}\n${selectedCss}`;
}

async function createStoryExport(
  document: StoryDocument,
  options: ExportStoryOptions,
): Promise<ExportStoryResult> {
  const plan = createStoryExportPlan(document, options);
  const prepared = prepareExportDocument(document);
  const degradedOriginals: string[] = [];

  const inlineResult = await inlineStoryImages(
    prepared.document,
    async (url) => {
      try {
        return await fetchImageAsDataUrl(exportImageUrl(url));
      } catch {
        const fallbackUrl = prepared.fallbackUrls.get(url);
        if (!fallbackUrl) throw new Error(`Could not load ${url}`);
        degradedOriginals.push(url);
        return fetchImageAsDataUrl(fallbackUrl);
      }
    },
  );

  const { buildFontFaceCss, buildReviewFontFaceCss } =
    await import("@reelstory/renderer/fonts");
  const fontId = reviewFontId(inlineResult.document);
  const baseFontFaceCss = buildFontFaceCss();
  let fontFaceCss = baseFontFaceCss;
  let fontWarning: string | null = null;

  if (fontId) {
    try {
      const externalFaces = isFontshareFont(fontId)
        ? await reviewFontFacesForExport(fontId)
        : [];
      const selectedCss = await buildReviewFontFaceCss(fontId, externalFaces);
      if (selectedCss) {
        fontFaceCss = mergeFontFaceCss(baseFontFaceCss, selectedCss);
      } else {
        fontWarning =
          "The selected review font could not be loaded. The export uses the template font instead.";
      }
    } catch {
      fontWarning =
        "The selected review font could not be loaded. The export uses the template font instead.";
    }
  }

  const svg = renderStoryDocumentToSvg(inlineResult.document, {
    renderMode: plan.renderMode,
    crop: plan.crop,
    transparentBackground: plan.transparent,
    fontFaceCss,
  });

  const blob = await rasterizeSvgToBlob(svg, {
    format: "png",
    width: plan.width,
    height: plan.height,
    transparent: plan.transparent,
  });

  const warnings: string[] = [];
  if (fontWarning) warnings.push(fontWarning);
  if (inlineResult.failures.length > 0) {
    warnings.push(
      `Could not load ${inlineResult.failures.length} image${
        inlineResult.failures.length === 1 ? "" : "s"
      }. The export uses a safe fallback for those areas.`,
    );
  }
  if (degradedOriginals.length > 0) {
    warnings.push(
      "Original-size artwork was unavailable, so preview resolution was used.",
    );
  }

  return {
    blob,
    fileName: plan.fileName,
    width: plan.width,
    height: plan.height,
    warnings,
  };
}

export async function downloadStoryExport(
  document: StoryDocument,
  options: ExportStoryOptions,
): Promise<ExportStoryResult> {
  const result = await createStoryExport(document, options);
  downloadImageBlob(result.blob, result.fileName);
  return result;
}

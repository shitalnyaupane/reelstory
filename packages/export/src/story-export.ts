import type { StoryDocument } from "@reelstory/validation";
import type { StoryCrop, StoryRenderMode } from "@reelstory/renderer";

export type StoryExportMode = "complete" | "background" | "poster-sticker";
export type StickerFormat = "cropped" | "full-canvas";

export interface StoryExportPlan {
  mode: StoryExportMode;
  renderMode: StoryRenderMode;
  crop?: StoryCrop;
  width: number;
  height: number;
  transparent: boolean;
  fileName: string;
}

export interface StoryExportPlanOptions {
  mode: StoryExportMode;
  stickerFormat?: StickerFormat;
  fileNameBase?: string;
}

export interface InlineStoryImagesResult {
  document: StoryDocument;
  failures: string[];
}

export type StoryImageLoader = (url: string) => Promise<string>;

const STICKER_PADDING_RATIO = 0.05;

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function getPosterBounds(document: StoryDocument): StoryCrop | null {
  const posters = document.elements.filter(
    (element) => element.type === "poster",
  );
  if (posters.length === 0) return null;

  const minX = Math.min(...posters.map((poster) => poster.rect.x));
  const minY = Math.min(...posters.map((poster) => poster.rect.y));
  const maxX = Math.max(
    ...posters.map((poster) => poster.rect.x + poster.rect.width),
  );
  const maxY = Math.max(
    ...posters.map((poster) => poster.rect.y + poster.rect.height),
  );

  return {
    x: minX,
    y: minY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
  };
}

export function getStickerCrop(
  document: StoryDocument,
  paddingRatio = STICKER_PADDING_RATIO,
): StoryCrop | null {
  const bounds = getPosterBounds(document);
  if (!bounds) return null;

  const paddingX = Math.round(bounds.width * paddingRatio);
  const paddingY = Math.round(bounds.height * paddingRatio);
  const canvasWidth = document.canvas.width;
  const canvasHeight = document.canvas.height;

  const left = Math.max(0, Math.floor(bounds.x - paddingX));
  const top = Math.max(0, Math.floor(bounds.y - paddingY));
  const right = Math.min(
    canvasWidth,
    Math.ceil(bounds.x + bounds.width + paddingX),
  );
  const bottom = Math.min(
    canvasHeight,
    Math.ceil(bounds.y + bounds.height + paddingY),
  );

  return {
    x: left,
    y: top,
    width: Math.max(1, right - left),
    height: Math.max(1, bottom - top),
  };
}

export function createStoryExportPlan(
  document: StoryDocument,
  options: StoryExportPlanOptions,
): StoryExportPlan {
  const base = options.fileNameBase || slugify(document.title) || "reelstory";

  if (options.mode === "poster-sticker") {
    if (options.stickerFormat === "full-canvas") {
      return {
        mode: options.mode,
        renderMode: "poster-only",
        width: document.canvas.width,
        height: document.canvas.height,
        transparent: true,
        fileName: `${base}-poster-sticker-full-canvas.png`,
      };
    }

    const crop = getStickerCrop(document);
    return {
      mode: options.mode,
      renderMode: "poster-only",
      crop: crop ?? undefined,
      width: crop?.width ?? document.canvas.width,
      height: crop?.height ?? document.canvas.height,
      transparent: true,
      fileName: `${base}-poster-sticker.png`,
    };
  }

  if (options.mode === "background") {
    return {
      mode: options.mode,
      renderMode: "background",
      width: document.canvas.width,
      height: document.canvas.height,
      transparent: false,
      fileName: `${base}-background.png`,
    };
  }

  return {
    mode: options.mode,
    renderMode: "complete",
    width: document.canvas.width,
    height: document.canvas.height,
    transparent: false,
    fileName: `${base}.png`,
  };
}

function imageUrls(document: StoryDocument): string[] {
  const urls = new Set<string>();
  for (const element of document.elements) {
    if (
      (element.type === "poster" ||
        element.type === "backdrop" ||
        element.type === "avatar") &&
      element.content &&
      /^https?:\/\//i.test(element.content)
    ) {
      urls.add(element.content);
    }
  }
  return [...urls];
}

export async function inlineStoryImages(
  document: StoryDocument,
  loadImage: StoryImageLoader,
): Promise<InlineStoryImagesResult> {
  const urls = imageUrls(document);
  const results = await Promise.allSettled(
    urls.map(async (url) => ({ url, dataUrl: await loadImage(url) })),
  );

  const loaded = new Map<string, string>();
  const failures: string[] = [];

  results.forEach((result, index) => {
    const url = urls[index];
    if (!url) return;
    if (result.status === "fulfilled") {
      loaded.set(url, result.value.dataUrl);
    } else {
      failures.push(url);
    }
  });

  return {
    document: {
      ...document,
      elements: document.elements.map((element) => {
        if (
          (element.type === "poster" ||
            element.type === "backdrop" ||
            element.type === "avatar") &&
          element.content &&
          loaded.has(element.content)
        ) {
          return { ...element, content: loaded.get(element.content) };
        }

        if (
          (element.type === "poster" ||
            element.type === "backdrop" ||
            element.type === "avatar") &&
          element.content &&
          failures.includes(element.content)
        ) {
          return { ...element, content: "" };
        }

        return element;
      }),
    },
    failures,
  };
}

export { getPosterBounds };

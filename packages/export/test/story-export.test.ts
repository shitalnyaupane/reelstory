import { describe, expect, it, mock } from "bun:test";
import sharp from "sharp";
import { renderStoryDocumentToSvg } from "@reelstory/renderer";
import { StoryDocumentSchema, type StoryDocument } from "@reelstory/validation";
import {
  createStoryExportPlan,
  getStickerCrop,
  inlineStoryImages,
} from "../src";

const posterData =
  "data:image/svg+xml;base64," +
  Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600"><rect width="400" height="600" fill="#884422"/></svg>',
  ).toString("base64");

function fixtureDocument(): StoryDocument {
  return StoryDocumentSchema.parse({
    version: "1.0.0",
    id: "doc-export-test",
    templateId: "noir",
    layoutId: "poster",
    title: "Export Test",
    canvas: {
      width: 1080,
      height: 1920,
      aspectRatio: "9:16",
      backgroundColor: "#0A0A0C",
      safeZones: { top: 269, bottom: 340, left: 65, right: 65 },
    },
    elements: [
      {
        id: "el-backdrop",
        type: "backdrop",
        rect: { x: 0, y: 0, width: 1080, height: 1920, rotation: 0, zIndex: 0 },
        style: { fill: "#111820" },
        content: posterData,
        metadata: { scrim: "bottom" },
      },
      {
        id: "el-poster",
        type: "poster",
        rect: {
          x: 200,
          y: 300,
          width: 400,
          height: 600,
          rotation: 0,
          zIndex: 2,
        },
        style: { borderRadius: 16, fit: "contain" },
        content: posterData,
      },
      {
        id: "el-title",
        type: "text",
        rect: {
          x: 100,
          y: 1000,
          width: 880,
          height: 100,
          rotation: 0,
          zIndex: 3,
        },
        style: { fill: "#F2EFE8", fontSize: 48 },
        content: "Export Test",
      },
    ],
    metadata: {
      createdAt: "2026-12-04T00:00:00.000Z",
      updatedAt: "2026-12-04T00:00:00.000Z",
    },
  });
}

async function alphaAtPng(png: Buffer, x: number, y: number) {
  const { data, info } = await sharp(png)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return {
    alpha: data[(y * info.width + x) * info.channels + 3],
    info,
  };
}

describe("story export plans", () => {
  it("creates a complete story at document size", () => {
    const plan = createStoryExportPlan(fixtureDocument(), { mode: "complete" });
    expect(plan.width).toBe(1080);
    expect(plan.height).toBe(1920);
    expect(plan.renderMode).toBe("complete");
    expect(plan.transparent).toBe(false);
  });

  it("creates an opaque background export without posters", () => {
    const plan = createStoryExportPlan(fixtureDocument(), {
      mode: "background",
    });
    expect(plan.renderMode).toBe("background");
    expect(plan.transparent).toBe(false);
    expect(plan.width).toBe(1080);
    expect(plan.height).toBe(1920);
  });

  it("defaults stickers to a cropped poster with 5% padding", () => {
    const document = fixtureDocument();
    const crop = getStickerCrop(document);
    expect(crop).toEqual({ x: 180, y: 270, width: 440, height: 660 });

    const plan = createStoryExportPlan(document, {
      mode: "poster-sticker",
    });
    expect(plan.renderMode).toBe("poster-only");
    expect(plan.transparent).toBe(true);
    expect(plan.crop).toEqual(crop);
    expect(plan.width).toBe(440);
    expect(plan.height).toBe(660);
  });

  it("keeps full-canvas sticker coordinates when requested", () => {
    const plan = createStoryExportPlan(fixtureDocument(), {
      mode: "poster-sticker",
      stickerFormat: "full-canvas",
    });
    expect(plan.width).toBe(1080);
    expect(plan.height).toBe(1920);
    expect(plan.crop).toBeUndefined();
    expect(plan.transparent).toBe(true);
  });
});

describe("editorial layout export plans", () => {
  function halfAndHalfDocument(): StoryDocument {
    return StoryDocumentSchema.parse({
      version: "1.0.0",
      id: "doc-half-and-half",
      templateId: "film-stock",
      layoutId: "half-and-half",
      title: "Half and Half Export",
      canvas: {
        width: 1080,
        height: 1920,
        aspectRatio: "9:16",
        backgroundColor: "#F3EBDD",
        safeZones: { top: 269, bottom: 340, left: 65, right: 65 },
      },
      elements: [
        {
          id: "el-poster",
          type: "poster",
          rect: {
            x: 0,
            y: 0,
            width: 1080,
            height: 960,
            rotation: 0,
            zIndex: 1,
          },
          style: { fit: "cover" },
          content: posterData,
          metadata: { borderless: true },
        },
        {
          id: "el-title",
          type: "text",
          rect: {
            x: 100,
            y: 1050,
            width: 880,
            height: 140,
            rotation: 0,
            zIndex: 3,
          },
          style: { fill: "#1C1A17", fontSize: 64 },
          content: "Half and Half Export",
        },
      ],
      metadata: {
        primaryArtwork: "poster",
        createdAt: "2026-12-04T00:00:00.000Z",
        updatedAt: "2026-12-04T00:00:00.000Z",
      },
    });
  }

  it("exports the paper background without the poster layer", () => {
    const document = halfAndHalfDocument();
    const plan = createStoryExportPlan(document, { mode: "background" });
    const svg = renderStoryDocumentToSvg(document, {
      renderMode: plan.renderMode,
    });

    expect(plan.width).toBe(1080);
    expect(plan.height).toBe(1920);
    expect(svg).toContain("#F3EBDD");
    expect(svg).not.toContain('id="el-poster"');
    expect(svg).not.toContain('id="el-backdrop"');
    expect(svg).toContain('id="el-title"');
  });

  it("crops a full-width poster sticker to the poster bounds", () => {
    const plan = createStoryExportPlan(halfAndHalfDocument(), {
      mode: "poster-sticker",
    });

    expect(plan.renderMode).toBe("poster-only");
    expect(plan.transparent).toBe(true);
    expect(plan.crop).toEqual({ x: 0, y: 0, width: 1080, height: 1008 });
    expect(plan.width).toBe(1080);
    expect(plan.height).toBe(1008);
  });
});

describe("story image inlining", () => {
  it("deduplicates image URLs and reports failed loads", async () => {
    const document = fixtureDocument();
    const loader = mock(async (url: string) => {
      if (url.includes("broken")) throw new Error("nope");
      return `data:image/png;base64,${Buffer.from(url).toString("base64")}`;
    });

    const broken = {
      ...document.elements[1]!,
      id: "el-broken",
      content: "https://example.com/broken.jpg",
    };
    const brokenDuplicate = {
      ...broken,
      id: "el-broken-duplicate",
    };
    const valid = {
      ...broken,
      id: "el-valid",
      content: "https://example.com/valid.jpg",
    };
    const avatar = {
      ...broken,
      id: "el-avatar",
      type: "avatar" as const,
      content: "https://letterboxd.com/cineast/avatar/70/",
    };
    const withBroken: StoryDocument = {
      ...document,
      elements: [...document.elements, broken, brokenDuplicate, valid, avatar],
    };

    const result = await inlineStoryImages(withBroken, loader);
    expect(loader).toHaveBeenCalledTimes(3);
    expect(result.failures).toEqual(["https://example.com/broken.jpg"]);
    expect(
      result.document.elements.find((element) => element.id === "el-broken")
        ?.content,
    ).toBe("");
    expect(
      result.document.elements.find(
        (element) => element.id === "el-broken-duplicate",
      )?.content,
    ).toBe("");
    expect(
      result.document.elements
        .find((element) => element.id === "el-valid")
        ?.content?.startsWith("data:image/png;base64,"),
    ).toBe(true);
    expect(
      result.document.elements
        .find((element) => element.id === "el-avatar")
        ?.content?.startsWith("data:image/png;base64,"),
    ).toBe(true);
  });
});

describe("poster sticker PNG", () => {
  it("has real alpha around a cropped poster", async () => {
    const document = fixtureDocument();
    const plan = createStoryExportPlan(document, { mode: "poster-sticker" });
    const svg = renderStoryDocumentToSvg(document, {
      renderMode: plan.renderMode,
      crop: plan.crop,
      transparentBackground: true,
    });
    const png = await sharp(Buffer.from(svg))
      .png({ compressionLevel: 9 })
      .toBuffer();

    const corner = await alphaAtPng(png, 0, 0);
    expect(corner.info.width).toBe(440);
    expect(corner.info.height).toBe(660);
    expect(corner.alpha).toBe(0);

    const center = await alphaAtPng(png, 220, 330);
    expect(center.alpha).toBe(255);
  });
});

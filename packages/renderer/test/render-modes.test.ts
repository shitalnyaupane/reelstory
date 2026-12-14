import { describe, expect, it } from "bun:test";
import sharp from "sharp";
import { buildSingleFilmDocument } from "../../templates/src";
import { cinematicLayoutIds } from "@reelstory/ui-tokens";
import type { StoryDocument, StoryElement } from "@reelstory/validation";
import { renderStoryDocumentToSvg } from "../src";
import { buildFontFaceCss } from "../src/fonts";
import { legacyFixtures, posterDataUri } from "./fixtures/legacy-fixtures";

function fixtureDocument(): StoryDocument {
  const fixture = legacyFixtures[0]!;
  return buildSingleFilmDocument(fixture.movie, fixture.activity, {
    layout: "spotlight",
    templateId: "noir",
  });
}

function withBackdrop(document: StoryDocument): StoryDocument {
  return {
    ...document,
    elements: [
      {
        id: "el-backdrop",
        type: "backdrop",
        rect: { x: 0, y: 0, width: 1080, height: 1920, rotation: 0, zIndex: 0 },
        style: { fill: "#111820" },
        content: posterDataUri("past-lives.jpg"),
        metadata: { scrim: "bottom" },
      },
      ...document.elements,
    ],
  };
}

async function rgba(svg: string, width: number, height: number) {
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  const { data, info } = await sharp(png)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  expect(info.width).toBe(width);
  expect(info.height).toBe(height);
  return { data, info, png };
}

function alphaAt(
  data: Buffer,
  info: { width: number; channels: number },
  x: number,
  y: number,
): number {
  return data[(y * info.width + x) * info.channels + 3] ?? 0;
}

describe("story render modes", () => {
  it("renders complete, background-only, and poster-only modes from one document", () => {
    const doc = fixtureDocument();
    const complete = renderStoryDocumentToSvg(doc);
    const background = renderStoryDocumentToSvg(doc, {
      renderMode: "background",
    });
    const posterOnly = renderStoryDocumentToSvg(doc, {
      renderMode: "poster-only",
    });

    expect(complete).toContain('id="el-poster"');
    expect(background).not.toContain('id="el-poster"');
    expect(posterOnly).toContain('id="el-poster"');
    expect(posterOnly).not.toContain('id="el-title"');
    expect(posterOnly).not.toContain('filter="url(#film-grain)"');
    expect(posterOnly).not.toContain('filter="url(#story-shadow)"');
    expect(complete).toContain('filter="url(#story-shadow)"');
  });

  it("renders a backdrop with cover cropping and a scrim", () => {
    const doc = withBackdrop(fixtureDocument());
    const svg = renderStoryDocumentToSvg(doc);
    expect(svg).toContain('id="el-backdrop"');
    expect(svg).toContain('preserveAspectRatio="xMidYMid slice"');
    expect(svg).toContain("backdrop-scrim-el-backdrop");
  });

  it("renders top and combined backdrop scrims", () => {
    const doc = withBackdrop(fixtureDocument());
    const withScrim = (scrim: string): StoryDocument => ({
      ...doc,
      elements: doc.elements.map((element) =>
        element.type === "backdrop"
          ? { ...element, metadata: { ...element.metadata, scrim } }
          : element,
      ),
    });

    const both = renderStoryDocumentToSvg(withScrim("both"));
    expect(both).toContain("backdrop-scrim-el-backdrop");
    expect(both).toContain("backdrop-scrim-top-el-backdrop");

    const top = renderStoryDocumentToSvg(withScrim("top"));
    expect(top).toContain("backdrop-scrim-top-el-backdrop");
    expect(top).not.toContain('fill="url(#backdrop-scrim-el-backdrop)"');
  });

  it("applies uppercase, line-height ratio, and auto-fit metadata", () => {
    const doc = buildSingleFilmDocument(
      legacyFixtures[0]!.movie,
      legacyFixtures[0]!.activity,
      {
        layout: "half-and-half",
        templateId: "film-stock",
        customTitle: "Past Lives",
      },
    );
    const longReview =
      "A quiet, aching masterpiece about the lives we leave behind and the invisible threads that keep pulling us back toward the people we almost became.";
    const adjusted: StoryDocument = {
      ...doc,
      elements: doc.elements.map((element) => {
        if (element.id === "el-review") {
          return {
            ...element,
            content: longReview,
            rect: { ...element.rect, height: 120 },
          };
        }
        return element;
      }),
    };

    const svg = renderStoryDocumentToSvg(adjusted);
    expect(svg).toContain("PAST LIVES");

    const fontSize = Number(
      svg.match(/<text\s+id="el-review"[\s\S]*?font-size="(\d+)"/)?.[1],
    );
    expect(fontSize).toBeGreaterThan(0);
    expect(fontSize).toBeLessThan(36);
  });

  it("uses authored line-height ratios without changing legacy text", () => {
    const doc = fixtureDocument();
    const element: StoryElement = {
      id: "el-line-test",
      type: "text",
      rect: { x: 100, y: 100, width: 400, height: 320, rotation: 0, zIndex: 1 },
      style: { fontSize: 40 },
      content: "one two three four five six seven eight nine ten",
      metadata: { lineHeightRatio: 2, maxCharsPerLine: 6 },
    };

    const withRatio = renderStoryDocumentToSvg({
      ...doc,
      elements: [...doc.elements, element],
    });
    expect(withRatio).toContain('dy="80"');

    const legacy = renderStoryDocumentToSvg({
      ...doc,
      elements: [
        ...doc.elements,
        { ...element, metadata: { maxCharsPerLine: 6 } },
      ],
    });
    expect(legacy).toContain('dy="50"');
  });

  it("renders paragraphs, quotes, bullets and inline emphasis", () => {
    const doc = fixtureDocument();
    const element: StoryElement = {
      id: "el-rich-text",
      type: "text",
      rect: { x: 100, y: 100, width: 800, height: 600, rotation: 0, zIndex: 1 },
      style: { fontSize: 30, textAlign: "center" },
      content:
        "First paragraph.\n\n- one bullet\n- second bullet\n> quoted line with **bold** and *italic* words",
      metadata: { maxCharsPerLine: 40 },
    };

    const svg = renderStoryDocumentToSvg({
      ...doc,
      elements: [...doc.elements, element],
    });

    expect(svg).toContain("First paragraph.");
    expect(svg).toContain("one bullet");
    expect(svg).toContain("second bullet");
    expect(svg).toContain("•");
    expect(svg).toContain("“");
    expect(svg).toContain("”");
    expect(svg).toContain("quoted line with");
    expect(svg).toContain('font-weight="700"');
    expect(svg).toContain('font-style="italic"');
    expect(svg).toContain('text-anchor="middle"');
  });

  it("renders an avatar with an initial fallback and optional image", () => {
    const doc = fixtureDocument();
    const element: StoryElement = {
      id: "el-avatar",
      type: "avatar",
      rect: { x: 10, y: 10, width: 40, height: 40, rotation: 0, zIndex: 1 },
      style: { fill: "#111111" },
      content: "https://example.com/avatar.jpg",
      metadata: { initial: "S", initialColor: "#FFFFFF" },
    };

    const svg = renderStoryDocumentToSvg({
      ...doc,
      elements: [...doc.elements, element],
    });

    expect(svg).toContain("avatar-clip-el-avatar");
    expect(svg).toContain(">S</text>");
    expect(svg).toContain("https://example.com/avatar.jpg");
  });

  it("uses contain for new poster elements and keeps legacy slice", () => {
    const doc = fixtureDocument();
    const containDoc: StoryDocument = {
      ...doc,
      elements: doc.elements.map((element) =>
        element.type === "poster"
          ? { ...element, style: { ...element.style, fit: "contain" } }
          : element,
      ),
    };

    expect(renderStoryDocumentToSvg(doc)).toContain(
      'preserveAspectRatio="xMidYMid slice"',
    );
    expect(renderStoryDocumentToSvg(containDoc)).toContain(
      'preserveAspectRatio="xMidYMid meet"',
    );
  });

  it("supports explicit crop dimensions", () => {
    const svg = renderStoryDocumentToSvg(fixtureDocument(), {
      renderMode: "poster-only",
      crop: { x: 100, y: 200, width: 500, height: 700 },
    });

    expect(svg).toContain('viewBox="100 200 500 700"');
    expect(svg).toContain('width="500"');
    expect(svg).toContain('height="700"');
  });

  it("embeds Latin font data only when requested", () => {
    const doc = fixtureDocument();
    const preview = renderStoryDocumentToSvg(doc);
    const exported = renderStoryDocumentToSvg(doc, {
      fontFaceCss: buildFontFaceCss(),
    });

    expect(preview).not.toContain("@font-face");
    expect(exported).toContain("@font-face");
    expect(exported).toContain("data:font/woff2;base64,");
    expect(exported).toContain("Cormorant Garamond");
    expect(exported).toContain("JetBrains Mono");
  });

  it("reads safe zone values from the document", () => {
    const doc = fixtureDocument();
    const custom: StoryDocument = {
      ...doc,
      canvas: {
        ...doc.canvas,
        safeZones: { top: 269, bottom: 340, left: 65, right: 65 },
      },
    };
    const svg = renderStoryDocumentToSvg(custom, { showSafeZones: true });
    expect(svg).toContain("TOP 269PX");
    expect(svg).toContain("BOTTOM 340PX");
  });

  it("produces real transparency and alpha for poster-only output", async () => {
    const doc = fixtureDocument();
    const poster = doc.elements.find((element) => element.type === "poster")!;
    const svg = renderStoryDocumentToSvg(doc, { renderMode: "poster-only" });
    const { data, info } = await rgba(svg, 1080, 1920);

    expect(alphaAt(data, info, 0, 0)).toBe(0);
    expect(alphaAt(data, info, 1079, 1919)).toBe(0);
    expect(
      alphaAt(
        data,
        info,
        Math.round(poster.rect.x + poster.rect.width / 2),
        Math.round(poster.rect.y + poster.rect.height / 2),
      ),
    ).toBe(255);
  });

  for (const layout of cinematicLayoutIds) {
    it(`renders ${layout} in all modes with clean poster transparency`, async () => {
      const fixture = legacyFixtures[0]!;
      const doc = buildSingleFilmDocument(fixture.movie, fixture.activity, {
        layout,
        templateId: "noir",
      });
      const poster = doc.elements.find((element) => element.type === "poster")!;
      const complete = renderStoryDocumentToSvg(doc);
      const background = renderStoryDocumentToSvg(doc, {
        renderMode: "background",
      });
      const posterOnly = renderStoryDocumentToSvg(doc, {
        renderMode: "poster-only",
        transparentBackground: true,
      });

      const primaryArtwork = doc.metadata.primaryArtwork;
      expect(primaryArtwork).toBeDefined();
      expect(complete).toContain('id="el-poster"');
      expect(background).not.toContain('id="el-poster"');

      if (primaryArtwork === "backdrop") {
        expect(complete).toContain('id="el-backdrop"');
        expect(background).toContain('id="el-backdrop"');
      } else {
        expect(complete).not.toContain('id="el-backdrop"');
        expect(background).not.toContain('id="el-backdrop"');
      }

      expect(posterOnly).not.toContain('id="el-backdrop"');
      expect(posterOnly).not.toContain('id="el-title"');
      expect(posterOnly).not.toContain('filter="url(#story-shadow)"');
      expect(posterOnly).not.toContain('filter="url(#film-grain)"');

      const { data, info } = await rgba(posterOnly, 1080, 1920);
      expect(alphaAt(data, info, 0, 1919)).toBe(0);
      expect(
        alphaAt(
          data,
          info,
          Math.round(poster.rect.x + poster.rect.width / 2),
          Math.round(poster.rect.y + poster.rect.height / 2),
        ),
      ).toBe(255);
    });
  }
});

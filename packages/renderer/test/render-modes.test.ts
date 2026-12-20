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

  it("renders paragraphs, bullets and inline emphasis", () => {
    const doc = fixtureDocument();
    const element: StoryElement = {
      id: "el-rich-text",
      type: "text",
      rect: { x: 100, y: 100, width: 800, height: 600, rotation: 0, zIndex: 1 },
      style: { fontSize: 30, textAlign: "center" },
      content:
        "First paragraph.\n\n- one bullet\n- second bullet\n\n**bold** and *italic* words",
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
    expect(svg).toContain('font-weight="700"');
    expect(svg).toContain('font-style="italic"');
    expect(svg).toContain('text-anchor="middle"');
  });

  it("renders a quote block with a rule and normal text without wrapping quotes", () => {
    const doc = fixtureDocument();
    const element: StoryElement = {
      id: "el-mixed",
      type: "text",
      rect: { x: 100, y: 100, width: 800, height: 600, rotation: 0, zIndex: 1 },
      style: { fontSize: 30 },
      content: "> quoted passage\n\nmy own words",
      metadata: { maxCharsPerLine: 40 },
    };

    const svg = renderStoryDocumentToSvg({
      ...doc,
      elements: [...doc.elements, element],
    });

    expect(svg).toContain('id="el-mixed-quote-rule-0"');
    expect(svg).toContain('<tspan font-style="italic">quoted passage</tspan>');
    expect(svg).not.toContain(
      '<tspan font-style="italic">my own words</tspan>',
    );
    expect(svg).not.toContain("“quoted");
    expect(svg).not.toContain("my own words”");
  });

  it("wraps quote lines inside the indented width", () => {
    const doc = fixtureDocument();
    const base: StoryElement = {
      id: "el-width",
      type: "text",
      rect: { x: 100, y: 100, width: 800, height: 400, rotation: 0, zIndex: 1 },
      style: { fontSize: 30 },
      content: "",
      metadata: { maxCharsPerLine: 20 },
    };

    const quoted = renderStoryDocumentToSvg({
      ...doc,
      elements: [{ ...base, content: "> one two three four" }],
    });
    const normal = renderStoryDocumentToSvg({
      ...doc,
      elements: [{ ...base, content: "one two three four" }],
    });

    expect(quoted).toContain("one two three</tspan>");
    expect(quoted).toContain("four</tspan>");
    expect(normal).toContain(">one two three four</tspan>");
  });

  it("keeps quote text aligned per the element alignment while the rule stays left", () => {
    const doc = fixtureDocument();
    const make = (align: "left" | "center" | "right") => {
      const element: StoryElement = {
        id: "el-align",
        type: "text",
        rect: {
          x: 100,
          y: 100,
          width: 800,
          height: 400,
          rotation: 0,
          zIndex: 1,
        },
        style: { fontSize: 30, textAlign: align },
        content: "> aligned quote",
        metadata: { maxCharsPerLine: 40 },
      };
      return renderStoryDocumentToSvg({
        ...doc,
        elements: [...doc.elements, element],
      });
    };

    expect(make("left")).toContain('x="127"');
    expect(make("center")).toContain('x="513.5"');
    expect(make("right")).toContain('x="900"');
    for (const align of ["left", "center", "right"] as const) {
      expect(make(align)).toContain('id="el-align-quote-rule-0" x="102"');
    }
  });

  it("renders mixed span styles on one line", () => {
    const doc = fixtureDocument();
    const element: StoryElement = {
      id: "el-mixed",
      type: "text",
      rect: { x: 100, y: 100, width: 800, height: 300, rotation: 0, zIndex: 1 },
      style: {
        fontSize: 30,
        spans: [
          { start: 0, end: 5, color: "#FF0000", underline: true },
          { start: 6, end: 10, color: "#00FF00" },
        ],
      },
      content: "alpha beta gamma",
      metadata: { maxCharsPerLine: 60 },
    };

    const svg = renderStoryDocumentToSvg({
      ...doc,
      elements: [...doc.elements, element],
    });

    expect(svg).toContain('fill="#FF0000"');
    expect(svg).toContain('fill="#00FF00"');
    expect(svg).toContain('text-decoration="underline"');
  });

  it("keeps a span highlight across a wrapped line", () => {
    const doc = fixtureDocument();
    const element: StoryElement = {
      id: "el-wrap",
      type: "text",
      rect: { x: 100, y: 100, width: 400, height: 300, rotation: 0, zIndex: 1 },
      style: {
        fontSize: 30,
        spans: [{ start: 6, end: 16, highlight: "#F5D547" }],
      },
      content: "alpha beta gamma delta",
      metadata: { maxCharsPerLine: 11 },
    };

    const svg = renderStoryDocumentToSvg({
      ...doc,
      elements: [...doc.elements, element],
    });

    expect(svg.match(/rx="4" fill="#F5D547"/g)).toHaveLength(2);
  });

  it("applies spans inside quote blocks", () => {
    const doc = fixtureDocument();
    const element: StoryElement = {
      id: "el-quote-span",
      type: "text",
      rect: { x: 100, y: 100, width: 800, height: 300, rotation: 0, zIndex: 1 },
      style: {
        fontSize: 30,
        spans: [{ start: 9, end: 14, color: "#FF0000" }],
      },
      content: "> quoted alpha beta",
      metadata: { maxCharsPerLine: 60 },
    };

    const svg = renderStoryDocumentToSvg({
      ...doc,
      elements: [...doc.elements, element],
    });

    expect(svg).toContain('id="el-quote-span-quote-rule-0"');
    expect(svg).toContain('fill="#FF0000"');
    expect(svg).toContain("alpha");
  });

  it("keeps alignment per line with mixed runs", () => {
    const doc = fixtureDocument();
    const make = (align: "left" | "center" | "right" | "justify") => {
      const element: StoryElement = {
        id: "el-align-mixed",
        type: "text",
        rect: {
          x: 100,
          y: 100,
          width: 800,
          height: 400,
          rotation: 0,
          zIndex: 1,
        },
        style: {
          fontSize: 30,
          textAlign: align,
          spans: [{ start: 0, end: 5, color: "#FF0000" }],
        },
        content: "alpha beta gamma delta epsilon zeta",
        metadata: { maxCharsPerLine: 18 },
      };
      return renderStoryDocumentToSvg({
        ...doc,
        elements: [...doc.elements, element],
      });
    };

    expect(make("left")).toContain('<tspan x="100" dy="0"');
    expect(make("center")).toContain('<tspan x="500" dy="0"');
    expect(make("right")).toContain('<tspan x="900" dy="0"');
    const justified = make("justify");
    expect(justified).toContain('textLength="800" lengthAdjust="spacing"');
    const lastLine = justified.match(/<tspan x="100" dy="37\.5">/g);
    expect(lastLine).not.toBeNull();
  });

  it("produces unchanged output when spans are absent or empty", () => {
    const doc = fixtureDocument();
    const base: StoryElement = {
      id: "el-compat",
      type: "text",
      rect: { x: 100, y: 100, width: 800, height: 300, rotation: 0, zIndex: 1 },
      style: { fontSize: 30 },
      content: "plain review text",
    };
    const withEmpty = {
      ...base,
      style: { ...base.style, spans: [] },
    } as StoryElement;

    expect(
      renderStoryDocumentToSvg({ ...doc, elements: [...doc.elements, base] }),
    ).toBe(
      renderStoryDocumentToSvg({
        ...doc,
        elements: [...doc.elements, withEmpty],
      }),
    );
  });

  it("uses the measure hook for highlight widths", () => {
    const doc = fixtureDocument();
    const element: StoryElement = {
      id: "el-measured",
      type: "text",
      rect: { x: 100, y: 100, width: 800, height: 300, rotation: 0, zIndex: 1 },
      style: {
        fontSize: 30,
        spans: [{ start: 0, end: 5, highlight: "#F5D547" }],
      },
      content: "alpha beta",
      metadata: { maxCharsPerLine: 60 },
    };

    const svg = renderStoryDocumentToSvg(
      { ...doc, elements: [...doc.elements, element] },
      { measureText: ({ text }) => text.length * 10 },
    );

    expect(svg).toContain('rx="4" fill="#F5D547"');
    expect(svg).toContain('width="50"');
  });

  it("renders text color, underline and per-line highlight", () => {
    const doc = fixtureDocument();
    const element: StoryElement = {
      id: "el-decorated",
      type: "text",
      rect: { x: 100, y: 100, width: 800, height: 400, rotation: 0, zIndex: 1 },
      style: {
        fontSize: 30,
        fill: "#22CC88",
        textDecoration: "underline",
        highlightColor: "#F5D547",
      },
      content: "highlighted and underlined text that wraps onto a second line",
      metadata: { maxCharsPerLine: 24 },
    };

    const svg = renderStoryDocumentToSvg({
      ...doc,
      elements: [...doc.elements, element],
    });

    expect(svg).toContain('text-decoration="underline"');
    expect(svg).toContain('fill="#22CC88"');
    expect(svg.match(/rx="4" fill="#F5D547"/g)?.length).toBeGreaterThan(1);
  });

  it("stretches justified lines except the last line of a paragraph", () => {
    const doc = fixtureDocument();
    const element: StoryElement = {
      id: "el-justify",
      type: "text",
      rect: { x: 100, y: 100, width: 800, height: 400, rotation: 0, zIndex: 1 },
      style: { fontSize: 30, textAlign: "justify" },
      content: "one two three four five six seven eight",
      metadata: { maxCharsPerLine: 18 },
    };

    const svg = renderStoryDocumentToSvg({
      ...doc,
      elements: [...doc.elements, element],
    });

    expect(svg.match(/textLength="800" lengthAdjust="spacing"/g)).toHaveLength(
      2,
    );
    expect(svg).toContain(">eight</tspan>");
  });

  it("renders an avatar with an initial fallback and optional image", () => {
    const doc = fixtureDocument();
    const element: StoryElement = {
      id: "el-avatar",
      type: "avatar",
      rect: { x: 10, y: 10, width: 56, height: 56, rotation: 0, zIndex: 1 },
      style: { fill: "#E6A94B", stroke: "rgba(242, 239, 232, 0.3)" },
      content: "https://example.com/avatar.jpg",
      metadata: { initial: "S", initialColor: "#FFFFFF", borderWidth: 2 },
    };

    const svg = renderStoryDocumentToSvg({
      ...doc,
      elements: [...doc.elements, element],
    });

    expect(svg).toContain("avatar-clip-el-avatar");
    expect(svg).toContain(">S</text>");
    expect(svg).toContain("https://example.com/avatar.jpg");
    expect(svg).toContain('stroke="rgba(242, 239, 232, 0.3)"');
    expect(svg).toContain('stroke-width="2"');

    const fallback = renderStoryDocumentToSvg({
      ...doc,
      elements: [...doc.elements, { ...element, content: "" }],
    });
    expect(fallback).toContain(">S</text>");
    expect(fallback).not.toContain("https://example.com/avatar.jpg");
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

import { describe, expect, it } from "bun:test";
import { FilmActivitySchema, StoryDocumentSchema } from "../src";

describe("schema compatibility", () => {
  it("parses legacy activities without identity or review style", () => {
    const parsed = FilmActivitySchema.parse({
      id: "act-legacy",
      movieId: "movie-1",
      type: "watch",
      loggedDate: "2020-01-01T00:00:00Z",
      isRewatch: false,
      like: false,
      tags: [],
      source: "letterboxd_csv",
    });

    expect(parsed.letterboxdUsername).toBeUndefined();
    expect(parsed.letterboxdAvatarUrl).toBeUndefined();
    expect(parsed.reviewStyle).toBeUndefined();
  });

  it("keeps footer_mark elements from old saved documents parseable", () => {
    const parsed = StoryDocumentSchema.safeParse({
      version: "1.0.0",
      id: "doc-legacy",
      templateId: "noir",
      title: "Legacy story",
      canvas: {},
      elements: [
        {
          id: "el-footer",
          type: "footer_mark",
          rect: { x: 100, y: 1780, width: 880, height: 40 },
          style: { fontSize: 20 },
          content: "REELSTORY",
        },
      ],
      metadata: {
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
      },
    });

    expect(parsed.success).toBe(true);
  });

  it("parses saved documents that predate avatar elements", () => {
    const parsed = StoryDocumentSchema.safeParse({
      version: "1.0.0",
      id: "doc-legacy-2",
      templateId: "noir",
      title: "Legacy story",
      canvas: {},
      elements: [
        {
          id: "el-title",
          type: "text",
          rect: { x: 10, y: 10, width: 100, height: 40 },
          style: { fontSize: 20 },
          content: "Title",
        },
      ],
      metadata: {
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
      },
    });

    expect(parsed.success).toBe(true);
  });
});

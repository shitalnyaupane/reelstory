import {
  buildSingleFilmDocument,
  type SingleFilmLayout,
} from "@reelstory/templates";
import { storyLayouts } from "@reelstory/ui-tokens";
import type {
  FilmActivity,
  Movie,
  StoryDocument,
  StoryElement,
} from "@reelstory/validation";

export type StoryPaletteId = "noir" | "film-stock" | "midnight" | "poster-glow";

const paletteIds: StoryPaletteId[] = [
  "noir",
  "film-stock",
  "midnight",
  "poster-glow",
];

export function normalizePaletteId(templateId: string): StoryPaletteId {
  return paletteIds.includes(templateId as StoryPaletteId)
    ? (templateId as StoryPaletteId)
    : "noir";
}

function editable(element: StoryElement): boolean {
  return (
    element.type === "text" ||
    element.type === "date_badge" ||
    element.type === "footer_mark"
  );
}

const allLayouts: SingleFilmLayout[] = [
  "poster",
  "side-review",
  "half-and-half",
  "review-card",
  "spotlight",
  "cinematic",
  "review",
  "minimal",
];

function layoutDefaults(
  movie: Movie,
  activity: FilmActivity,
  layoutId: string | undefined,
  paletteId: StoryPaletteId,
): StoryDocument[] {
  const layouts = layoutId ? [layoutId as SingleFilmLayout] : allLayouts;

  return layouts.map((layout) =>
    buildSingleFilmDocument(movie, activity, {
      layout,
      templateId: paletteId,
    }),
  );
}

function isUntouchedDefault(
  elementId: string,
  content: string | undefined,
  defaults: StoryDocument[],
): boolean {
  return defaults.some((document) =>
    document.elements.some(
      (element) =>
        element.id === elementId &&
        editable(element) &&
        element.content === content,
    ),
  );
}

function carryEditedTextContent(
  next: StoryDocument,
  current: StoryDocument,
  defaults: StoryDocument[],
): StoryDocument {
  const previous = new Map(
    current.elements.map((element) => [element.id, element]),
  );

  return {
    ...next,
    title: current.title,
    elements: next.elements.map((element) => {
      if (!editable(element)) return element;
      const previousElement = previous.get(element.id);
      if (!previousElement || previousElement.content === undefined) {
        return element;
      }
      if (isUntouchedDefault(element.id, previousElement.content, defaults)) {
        return element;
      }
      return { ...element, content: previousElement.content };
    }),
  };
}

export function switchLayout(
  current: StoryDocument,
  movie: Movie,
  activity: FilmActivity,
  layout: SingleFilmLayout,
): StoryDocument {
  const layoutPreset = storyLayouts.find((item) => item.id === layout);
  const nextPaletteId = normalizePaletteId(
    layoutPreset?.defaultPaletteId ?? "noir",
  );
  const next = buildSingleFilmDocument(movie, activity, {
    layout,
    templateId: nextPaletteId,
  });
  const currentDefaults = layoutDefaults(
    movie,
    activity,
    current.layoutId,
    normalizePaletteId(current.templateId),
  );
  const carried = carryEditedTextContent(next, current, currentDefaults);

  return {
    ...carried,
    metadata: {
      ...carried.metadata,
      createdAt: current.metadata.createdAt,
      updatedAt: new Date().toISOString(),
    },
  };
}

export function updateElement(
  document: StoryDocument,
  elementId: string,
  changes: Partial<StoryElement>,
): StoryDocument {
  return {
    ...document,
    elements: document.elements.map((element) =>
      element.id === elementId ? { ...element, ...changes } : element,
    ),
    metadata: { ...document.metadata, updatedAt: new Date().toISOString() },
  };
}

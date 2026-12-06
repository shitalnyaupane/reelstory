import {
  buildSingleFilmDocument,
  type SingleFilmLayout,
} from "@reelstory/templates";
import { storyTemplates, type TemplatePreset } from "@reelstory/ui-tokens";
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

export function palettePreset(templateId: string): TemplatePreset {
  return (
    Object.values(storyTemplates).find(
      (template) => template.id === templateId,
    ) ?? storyTemplates.noir!
  );
}

function isPaperLayout(layoutId: string | undefined): boolean {
  return (
    layoutId === "side-review" ||
    layoutId === "half-and-half" ||
    layoutId === "review-card"
  );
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

function overriddenTextColor(
  document: StoryDocument,
  palette: TemplatePreset,
): string | null {
  const textElement = document.elements.find(
    (element) => element.type === "text" && element.id === "el-title",
  );
  const fill = textElement?.style.fill;
  if (!fill) return null;
  if (fill === palette.text) return null;
  if (isPaperLayout(document.layoutId)) {
    if (fill === "#17191D" || fill === "#1C1A17" || fill === "#101B2E") {
      return null;
    }
  }
  return fill;
}

function overriddenAccentColor(
  document: StoryDocument,
  palette: TemplatePreset,
): string | null {
  const accent =
    document.elements.find((element) => element.type === "rating_stars")?.style
      .fill ??
    document.elements.find((element) => element.type === "date_badge")?.style
      .fill;
  if (!accent || accent === palette.accent) return null;
  return accent;
}

export function switchLayout(
  current: StoryDocument,
  movie: Movie,
  activity: FilmActivity,
  layout: SingleFilmLayout,
): StoryDocument {
  const paletteId = normalizePaletteId(current.templateId);
  const palette = palettePreset(paletteId);
  const next = buildSingleFilmDocument(movie, activity, {
    layout,
    templateId: paletteId,
  });
  const currentDefaults = layoutDefaults(
    movie,
    activity,
    current.layoutId,
    paletteId,
  );
  const carried = carryEditedTextContent(next, current, currentDefaults);

  const textOverride = overriddenTextColor(current, palette);
  const accentOverride = overriddenAccentColor(current, palette);
  const currentDefaultBackground = current.layoutId
    ? (currentDefaults.find(
        (document) => document.layoutId === current.layoutId,
      )?.canvas.backgroundColor ?? palette.bg)
    : palette.bg;
  const backgroundOverride =
    current.canvas.backgroundColor !== currentDefaultBackground
      ? current.canvas.backgroundColor
      : null;
  const canvas = {
    ...carried.canvas,
    backgroundColor: backgroundOverride ?? carried.canvas.backgroundColor,
  };
  if (backgroundOverride) delete canvas.backgroundGradient;

  return {
    ...carried,
    canvas,
    elements: carried.elements.map((element) => {
      if (
        textOverride &&
        (element.type === "text" || element.type === "footer_mark")
      ) {
        return {
          ...element,
          style: { ...element.style, fill: textOverride },
        };
      }
      if (
        accentOverride &&
        (element.type === "rating_stars" || element.type === "date_badge")
      ) {
        return {
          ...element,
          style: { ...element.style, fill: accentOverride },
        };
      }
      return element;
    }),
    metadata: {
      ...carried.metadata,
      createdAt: current.metadata.createdAt,
      updatedAt: new Date().toISOString(),
    },
  };
}

export function applyPalette(
  current: StoryDocument,
  movie: Movie,
  activity: FilmActivity,
  nextTemplateId: string,
): StoryDocument {
  const template = Object.values(storyTemplates).find(
    (candidate) => candidate.id === nextTemplateId,
  );
  if (!template) return current;

  if (current.layoutId) {
    const paletteId = normalizePaletteId(template.id);
    const next = buildSingleFilmDocument(movie, activity, {
      layout: current.layoutId as SingleFilmLayout,
      templateId: paletteId,
    });
    return {
      ...carryEditedTextContent(
        next,
        current,
        layoutDefaults(
          movie,
          activity,
          current.layoutId,
          normalizePaletteId(current.templateId),
        ),
      ),
      metadata: {
        ...next.metadata,
        createdAt: current.metadata.createdAt,
        updatedAt: new Date().toISOString(),
      },
    };
  }

  const canvas = { ...current.canvas, backgroundColor: template.bg };
  delete canvas.backgroundGradient;

  return {
    ...current,
    templateId: template.id,
    canvas,
    elements: current.elements.map((element) => ({
      ...element,
      style: {
        ...element.style,
        fill:
          element.type === "rating_stars" || element.type === "date_badge"
            ? template.accent
            : element.type === "text" || element.type === "footer_mark"
              ? template.text
              : element.style.fill,
      },
    })),
    metadata: { ...current.metadata, updatedAt: new Date().toISOString() },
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

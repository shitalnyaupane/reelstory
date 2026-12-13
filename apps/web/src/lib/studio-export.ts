import type { StoryExportMode } from "@reelstory/export";
import type { StoryDocument } from "@reelstory/validation";
import { hasPosterImage } from "./export-story";

type StudioMode = "single" | "top4";

export type ExportPanelAction =
  { type: "toggle" } | { type: "open" } | { type: "close" };

export function exportPanelReducer(
  open: boolean,
  action: ExportPanelAction,
): boolean {
  if (action.type === "open") return true;
  if (action.type === "close") return false;
  return !open;
}

export function exportModesFor(mode: StudioMode): StoryExportMode[] {
  return mode === "top4"
    ? ["complete"]
    : ["complete", "background", "poster-sticker"];
}

export function canDownloadPosterSticker(document: StoryDocument): boolean {
  return hasPosterImage(document);
}

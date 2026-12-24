"use client";

import { useId, useState } from "react";
import type { StickerFormat, StoryExportMode } from "@reelstory/export";
import type { StoryDocument } from "@reelstory/validation";
import { Download, Loader2 } from "lucide-react";
import {
  downloadStoryExport,
  hasPosterImage,
  hasPrimaryArtwork,
} from "@/lib/export-story";

interface StoryExportPanelProps {
  document: StoryDocument;
  modes?: StoryExportMode[];
  compact?: boolean;
}

const modeLabels: Record<StoryExportMode, string> = {
  complete: "Complete story",
  background: "Background",
  "poster-sticker": "Poster sticker",
};

const modeAriaLabels: Record<StoryExportMode, string> = {
  complete: "Download complete story, 1080 by 1920 PNG",
  background: "Download background without the poster layer",
  "poster-sticker": "Download transparent poster sticker",
};

const modeMessages: Record<StoryExportMode, string> = {
  complete: "Complete story downloaded.",
  background: "Background downloaded without the poster layer.",
  "poster-sticker": "Transparent poster sticker downloaded.",
};

export function StoryExportPanel({
  document,
  modes = ["complete", "background", "poster-sticker"],
  compact = false,
}: StoryExportPanelProps) {
  const [busyMode, setBusyMode] = useState<StoryExportMode | null>(null);
  const [stickerFormat, setStickerFormat] =
    useState<StickerFormat>("cropped");
  const [message, setMessage] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const stickerGroupName = useId();
  const posterAvailable = hasPosterImage(document);
  const primaryArtwork = document.metadata?.primaryArtwork;
  const artworkAvailable = hasPrimaryArtwork(document);
  const showSticker = modes.includes("poster-sticker");

  const runExport = async (mode: StoryExportMode) => {
    setBusyMode(mode);
    setMessage(null);
    setError(null);
    setWarnings([]);

    try {
      const result = await downloadStoryExport(document, {
        mode,
        stickerFormat,
      });
      setWarnings(result.warnings);
      setMessage(
        `${modeMessages[mode]} ${result.width} × ${result.height}px.`,
      );
    } catch {
      setError(
        "Export failed. Check your connection, let the preview finish loading, and try again.",
      );
    } finally {
      setBusyMode(null);
    }
  };

  return (
    <section
      className={`flex flex-col ${compact ? "gap-3" : "gap-5"}`}
      aria-label="Prepare for Instagram exports"
    >
      {!compact && (
        <p className="text-sm leading-relaxed text-muted">
          Download the story, the background, or the transparent poster.
          Instagram cannot import a positioned sticker automatically, so you
          place the poster yourself in the story editor.
        </p>
      )}

      <div className="flex flex-col divide-y divide-line border-y border-line">
        {modes.map((mode) => {
          const disabled =
            Boolean(busyMode) ||
            (mode === "poster-sticker" && !posterAvailable);
          const busy = busyMode === mode;
          return (
            <button
              key={mode}
              type="button"
              onClick={() => runExport(mode)}
              disabled={disabled}
              aria-busy={busy}
              aria-label={modeAriaLabels[mode]}
              className="group flex min-h-12 items-center justify-between gap-3 py-3 text-left text-sm text-text transition-colors hover:text-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="flex min-w-0 flex-col gap-0.5">
                <span>{busy ? "Preparing…" : modeLabels[mode]}</span>
                {mode === "complete" && (
                  <span className="font-mono text-[10px] text-muted">
                    1080 × 1920 PNG
                  </span>
                )}
              </span>
              {busy ? (
                <Loader2
                  className="h-4 w-4 shrink-0 animate-spin text-muted"
                  aria-hidden="true"
                />
              ) : (
                <Download
                  className="h-4 w-4 shrink-0 text-muted transition-colors group-hover:text-accent-text"
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </div>

      {showSticker && !posterAvailable && (
        <p className="text-xs leading-relaxed text-muted">
          Poster sticker is unavailable because this film has no poster image.
          Complete story and background exports still work.
        </p>
      )}

      {!artworkAvailable && (
        <p className="text-xs leading-relaxed text-muted">
          {primaryArtwork === "backdrop"
            ? "No backdrop image is available, so this story uses the palette background."
            : "No poster image is available, so the poster area shows a typographic placeholder."}
        </p>
      )}

      {showSticker && (
        <fieldset>
          <legend className="text-xs text-muted">Poster sticker format</legend>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            {(
              [
                ["cropped", "Cropped, 5% padding"],
                ["full-canvas", "Full canvas, 1080 × 1920"],
              ] as const
            ).map(([value, label]) => (
              <label
                key={value}
                className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-sm border px-3 text-sm transition-colors ${
                  stickerFormat === value
                    ? "border-accent-text bg-accent-soft text-text"
                    : "border-control-line text-muted hover:border-muted"
                }`}
              >
                <input
                  type="radio"
                  name={stickerGroupName}
                  value={value}
                  checked={stickerFormat === value}
                  onChange={() => setStickerFormat(value)}
                  className="accent-accent"
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {!compact && showSticker && (
        <p className="text-xs leading-relaxed text-muted">
          In Instagram: add your background photo, then use the sticker tool to
          add the transparent poster PNG. Move, scale, and rotate it to match
          the intended placement. The poster file has real transparency around
          its edges.
        </p>
      )}

      {message && (
        <p
          role="status"
          className="border-l-2 border-accent-text pl-3 text-sm text-text"
        >
          {message}
        </p>
      )}

      {warnings.length > 0 && (
        <div
          role="alert"
          className="rounded-sm border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-warning"
        >
          <p className="font-medium">Export warning</p>
          <ul className="mt-1 list-disc pl-5">
            {warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error"
        >
          {error}
        </p>
      )}

      {!compact && (
        <p className="text-xs leading-relaxed text-muted">
          Native Instagram sharing is not part of this web build. These files
          are prepared for manual posting.
        </p>
      )}
    </section>
  );
}

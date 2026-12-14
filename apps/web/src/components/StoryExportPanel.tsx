"use client";

import { useState } from "react";
import type { StickerFormat, StoryExportMode } from "@reelstory/export";
import type { StoryDocument } from "@reelstory/validation";
import {
  downloadStoryExport,
  hasPosterImage,
  hasPrimaryArtwork,
} from "@/lib/export-story";

interface StoryExportPanelProps {
  document: StoryDocument;
  modes?: StoryExportMode[];
}

const modeLabels: Record<StoryExportMode, string> = {
  complete: "Download Complete Story",
  background: "Download Background",
  "poster-sticker": "Download Poster Sticker",
};

const modeMessages: Record<StoryExportMode, string> = {
  complete: "Complete story downloaded at 1080 × 1920.",
  background: "Background downloaded without the poster layer.",
  "poster-sticker": "Transparent poster sticker downloaded.",
};

export function StoryExportPanel({
  document,
  modes = ["complete", "background", "poster-sticker"],
}: StoryExportPanelProps) {
  const [busyMode, setBusyMode] = useState<StoryExportMode | null>(null);
  const [stickerFormat, setStickerFormat] =
    useState<StickerFormat>("cropped");
  const [message, setMessage] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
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
    <section className="flex flex-col gap-4" aria-label="Prepare for Instagram exports">
      <p className="text-sm leading-relaxed text-muted">
        Download the story, the background, or the transparent poster. Instagram
        cannot import a positioned sticker automatically, so you place the
        poster yourself in the story editor.
      </p>

      <div className="flex flex-col divide-y divide-line border-y border-line">
        {modes.map((mode) => {
          const disabled =
            Boolean(busyMode) ||
            (mode === "poster-sticker" && !posterAvailable);
          return (
            <button
              key={mode}
              type="button"
              onClick={() => runExport(mode)}
              disabled={disabled}
              aria-busy={busyMode === mode}
              className="group flex min-h-11 items-center justify-between gap-3 py-3 text-left text-sm text-text transition-colors hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span>{busyMode === mode ? "Preparing…" : modeLabels[mode]}</span>
              <span
                aria-hidden="true"
                className="font-mono text-[10px] text-muted group-hover:text-accent"
              >
                PNG
              </span>
            </button>
          );
        })}
      </div>

      {showSticker && !posterAvailable && (
        <p className="text-xs text-muted">
          Poster sticker is unavailable because this film has no poster image.
          Complete story and background exports still work.
        </p>
      )}

      {!artworkAvailable && (
        <p className="text-xs text-muted">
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
                    ? "border-accent bg-accent-soft text-text"
                    : "border-line text-muted hover:border-muted"
                }`}
              >
                <input
                  type="radio"
                  name="sticker-format"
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

      {showSticker && (
        <p className="text-xs leading-relaxed text-muted">
          In Instagram: add your background photo, then use the sticker tool to
          add the transparent poster PNG. Move, scale, and rotate it to match the
          intended placement. The poster file has real transparency around its
          edges.
        </p>
      )}

      {message && (
        <p role="status" className="border-l-2 border-accent pl-3 text-sm text-text">
          {message}
        </p>
      )}

      {warnings.length > 0 && (
        <div
          role="alert"
          className="rounded-sm border border-amber-700 bg-amber-950/40 px-3 py-2 text-sm text-amber-100"
        >
          <p className="font-semibold">Export warning</p>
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
          className="rounded-sm border border-red-700 bg-red-950/40 px-3 py-2 text-sm text-red-100"
        >
          {error}
        </p>
      )}

      <p className="text-xs text-muted">
        Native Instagram sharing is not part of this web build. These files are
        prepared for manual posting.
      </p>
    </section>
  );
}

import { classifyLetterboxdUrl } from "@reelstory/profile-import";
import { letterboxdFilmSlugToTitle } from "@reelstory/validation";

export type SmartFieldRoute =
  | { kind: "profile"; username: string }
  | {
      kind: "review";
      username: string;
      filmSlug: string;
      title: string;
      entryNumber?: number;
    }
  | { kind: "film"; filmSlug: string; title: string }
  | { kind: "short-link"; message: string }
  | { kind: "invalid"; message: string }
  | { kind: "hostile"; message: string };

export function routeSmartFieldInput(raw: string): SmartFieldRoute {
  const classification = classifyLetterboxdUrl(raw);

  switch (classification.kind) {
    case "profile":
      return { kind: "profile", username: classification.username };
    case "review":
      return {
        kind: "review",
        username: classification.username,
        filmSlug: classification.filmSlug,
        title: letterboxdFilmSlugToTitle(classification.filmSlug),
      };
    case "diary":
      return {
        kind: "review",
        username: classification.username,
        filmSlug: classification.filmSlug,
        title: letterboxdFilmSlugToTitle(classification.filmSlug),
        entryNumber: classification.entryNumber,
      };
    case "film":
      return {
        kind: "film",
        filmSlug: classification.filmSlug,
        title: letterboxdFilmSlugToTitle(classification.filmSlug),
      };
    case "short-link":
      return {
        kind: "short-link",
        message:
          "Short links cannot be opened here. Paste the full Letterboxd URL.",
      };
    case "hostile":
      return {
        kind: "hostile",
        message: "That link is not a trusted Letterboxd URL.",
      };
    case "invalid":
      return {
        kind: "invalid",
        message: "That does not look like a Letterboxd link or username.",
      };
  }
}

export function shareTargetInput(search: string): string | null {
  const params = new URLSearchParams(search);
  const url = params.get("url")?.trim();
  if (url) return url;

  const text = params.get("text")?.trim();
  if (!text) return null;

  const embedded = text.match(/https?:\/\/[^\s]+/);
  return embedded ? embedded[0] : text;
}

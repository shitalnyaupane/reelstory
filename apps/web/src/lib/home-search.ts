import { routeSmartFieldInput } from "@/lib/smart-field";

export type HomeSearchRoute =
  | { kind: "profile"; username: string }
  | { kind: "films"; query: string }
  | { kind: "link"; raw: string }
  | { kind: "message"; message: string };

const LETTERBOXD_HOST_PATTERN = /(^|\.)letterboxd\.com(\/|$)/i;
const SHORT_LINK_PATTERN = /^boxd\.it\//i;
const SCHEME_PATTERN = /^[a-z][a-z0-9+.-]*:\/\//i;

export function classifyHomeSearch(raw: string): HomeSearchRoute | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const looksLikeLetterboxdInput =
    trimmed.startsWith("@") ||
    SCHEME_PATTERN.test(trimmed) ||
    LETTERBOXD_HOST_PATTERN.test(trimmed) ||
    SHORT_LINK_PATTERN.test(trimmed);

  if (!looksLikeLetterboxdInput) {
    return { kind: "films", query: trimmed };
  }

  const route = routeSmartFieldInput(trimmed);
  if (route.kind === "profile") {
    return { kind: "profile", username: route.username };
  }
  if (
    route.kind === "short-link" ||
    route.kind === "invalid" ||
    route.kind === "hostile"
  ) {
    return { kind: "message", message: route.message };
  }
  return { kind: "link", raw: trimmed };
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  rsquo: "’",
  lsquo: "‘",
  rdquo: "”",
  ldquo: "“",
  eacute: "é",
  egrave: "è",
  oacute: "ó",
  uuml: "ü",
  ouml: "ö",
  auml: "ä",
  ccedil: "ç",
  ntilde: "ñ",
};

export function decodeHtmlEntities(value: string): string {
  return value.replace(
    /&(#x?[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);/g,
    (match, entity: string) => {
      if (entity.startsWith("#")) {
        const isHex = entity[1]?.toLowerCase() === "x";
        const code = Number.parseInt(
          isHex ? entity.slice(2) : entity.slice(1),
          isHex ? 16 : 10,
        );
        if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff)
          return match;
        try {
          return String.fromCodePoint(code);
        } catch {
          return match;
        }
      }
      const named = NAMED_ENTITIES[entity.toLowerCase()];
      return named ?? match;
    },
  );
}

function stripTags(value: string): string {
  return value.replace(/<[^>]*>/g, "");
}

function normalizeInline(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<img[^>]*>/gi, "")
      .replace(
        /<a [^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi,
        (_m, href: string, text: string) => {
          const label = stripTags(text).trim();
          return label ? `${label} (${href})` : href;
        },
      )
      .replace(
        /<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi,
        (_m, _tag, text: string) => `**${stripTags(text)}**`,
      )
      .replace(
        /<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi,
        (_m, _tag, text: string) => `*${stripTags(text)}*`,
      )
      .replace(
        /<code\b[^>]*>([\s\S]*?)<\/code>/gi,
        (_m, text: string) => `\`${stripTags(text)}\``,
      )
      .replace(/<[^>]+>/g, ""),
  )
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n[ \t]+/g, "\n");
}

export function letterboxdHtmlToMarkdown(html: string): string {
  const normalized = html
    .replace(/\r\n?/g, "\n")
    .replace(/<!\[CDATA\[/g, "")
    .replace(/\]\]>/g, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<img[^>]*>/gi, "");

  const withBlocks = normalized
    .replace(
      /<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/gi,
      (_match, inner: string) => {
        const quoted = letterboxdHtmlToMarkdown(inner)
          .split("\n")
          .map((line) => (line.trim() ? `> ${line.trim()}` : ">"))
          .join("\n");
        return `\n\n${quoted}\n\n`;
      },
    )
    .replace(
      /<li\b[^>]*>([\s\S]*?)<\/li>/gi,
      (_match, item: string) => `\n- ${normalizeInline(item).trim()}`,
    )
    .replace(/<\/(p|div|h[1-6]|ul|ol)>/gi, "\n\n")
    .replace(/<(p|div|h[1-6]|ul|ol)\b[^>]*>/gi, "");

  const text = normalizeInline(withBlocks)
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/g, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return text;
}

export function plainTextToMarkdown(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function normalizeReviewText(
  value: string | null | undefined,
  format: "html" | "text" = "text",
): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const markdown =
    format === "html" || /<\/?[a-z][\s\S]*>/i.test(trimmed)
      ? letterboxdHtmlToMarkdown(trimmed)
      : plainTextToMarkdown(decodeHtmlEntities(trimmed));
  return markdown.length > 0 ? markdown : null;
}

import type { StoryDocument, StoryElement } from "@reelstory/validation";

export type StoryRenderMode = "complete" | "background" | "poster-only";

export interface StoryCrop {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SvgRenderOptions {
  showSafeZones?: boolean;
  fontFaceCss?: string;
  renderMode?: StoryRenderMode;
  crop?: StoryCrop;
  transparentBackground?: boolean;
}

function escapeXml(unsafe: string): string {
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function numberMetadata(
  element: StoryElement,
  key: string,
): number | undefined {
  const value = element.metadata?.[key];
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

function renderStars(element: StoryElement): string {
  const rating = element.ratingValue ?? 5;
  const { x, y, width } = element.rect;
  const starFill = element.style.fill || "#E6A94B";
  const starSize = numberMetadata(element, "starSize") ?? 36;
  const gap = numberMetadata(element, "starGap") ?? 14;
  const totalWidth = 5 * starSize + 4 * gap;
  const startX = x + (width - totalWidth) / 2;
  const halfStarStyle = element.metadata?.starStyle === "half";

  let starsSvg = `<g id="${element.id}">`;
  const starPath =
    "M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z";

  for (let i = 0; i < 5; i++) {
    const starX = startX + i * (starSize + gap);
    const isFull = i < Math.floor(rating);
    const isPartial = i < rating && !isFull;
    const opacity = isFull ? 1 : isPartial ? (halfStarStyle ? 1 : 0.6) : 0.25;

    if (isPartial && halfStarStyle) {
      const fraction = rating - Math.floor(rating);
      const clipId = `${element.id}-partial-${i}`;
      starsSvg += `
      <defs>
        <clipPath id="${clipId}">
          <rect x="0" y="0" width="${24 * fraction}" height="24" />
        </clipPath>
      </defs>
      <g transform="translate(${starX}, ${y}) scale(${starSize / 24})">
        <path d="${starPath}" fill="${starFill}" opacity="0.25" />
        <g clip-path="url(#${clipId})">
          <path d="${starPath}" fill="${starFill}" opacity="1" />
        </g>
      </g>
    `;
      continue;
    }

    starsSvg += `
      <g transform="translate(${starX}, ${y}) scale(${starSize / 24})">
        <path d="${starPath}" fill="${starFill}" opacity="${opacity}" />
      </g>
    `;
  }
  starsSvg += "</g>";
  return starsSvg;
}

function wrapText(
  text: string,
  maxCharsPerLine: number,
  maxLines?: number,
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let currentLine = "";

  for (const word of words) {
    if ((currentLine + " " + word).trim().length <= maxCharsPerLine) {
      currentLine = (currentLine + " " + word).trim();
    } else {
      if (currentLine) lines.push(currentLine);
      currentLine = word;
    }
  }
  if (currentLine) lines.push(currentLine);

  if (maxLines && lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    const last = kept[maxLines - 1] ?? "";
    kept[maxLines - 1] = `${last.replace(/[.,;:!?]?$/, "")}…`;
    return kept;
  }

  return lines;
}

function renderPosterPlaceholder(element: StoryElement): string {
  const { width, height } = element.rect;
  const frame = `
    <rect width="${width}" height="${height}" fill="#14161A" />
    <rect x="1" y="1" width="${width - 2}" height="${height - 2}" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="2" />
  `;
  if (element.content) return frame;
  const title =
    typeof element.metadata?.movieTitle === "string"
      ? element.metadata.movieTitle
      : "Poster unavailable";
  const year =
    typeof element.metadata?.releaseYear === "number"
      ? String(element.metadata.releaseYear)
      : "";
  const director =
    typeof element.metadata?.director === "string"
      ? element.metadata.director
      : "";
  const titleSize = Math.max(24, Math.min(42, Math.floor(width / 14)));
  const metaSize = Math.max(13, Math.min(20, Math.floor(width / 30)));

  return `
    ${frame}
    <text x="${width / 2}" y="${height / 2 - titleSize}" text-anchor="middle" fill="#F2EFE8" opacity="0.9" font-family="&quot;Cormorant Garamond&quot;, Georgia, serif" font-size="${titleSize}" font-weight="600">${escapeXml(title)}</text>
    <text x="${width / 2}" y="${height / 2 + metaSize}" text-anchor="middle" fill="#8F939C" font-family="&quot;JetBrains Mono&quot;, monospace" font-size="${metaSize}" letter-spacing="0.16em">${escapeXml(
      [year, director].filter(Boolean).join(" • "),
    )}</text>
    <text x="${width / 2}" y="${height - metaSize * 2}" text-anchor="middle" fill="#8F939C" opacity="0.7" font-family="&quot;JetBrains Mono&quot;, monospace" font-size="${metaSize}" letter-spacing="0.18em">POSTER UNAVAILABLE</text>
  `;
}

function renderBackdrop(element: StoryElement): string {
  const { x, y, width, height } = element.rect;
  const fallbackFill = element.style.fill || "none";
  const overlay = element.metadata?.scrim ?? "bottom";
  const bottomScrim =
    overlay === "bottom" || overlay === "both"
      ? `<rect width="${width}" height="${height}" fill="url(#backdrop-scrim-${element.id})" />`
      : "";
  const topScrim =
    overlay === "top" || overlay === "both"
      ? `<rect width="${width}" height="${height}" fill="url(#backdrop-scrim-top-${element.id})" />`
      : "";
  const image = element.content
    ? `<image href="${escapeXml(element.content)}" width="${width}" height="${height}" preserveAspectRatio="xMidYMid slice" />`
    : "";

  return `
    <g id="${element.id}" transform="translate(${x}, ${y})">
      <rect width="${width}" height="${height}" fill="${fallbackFill}" />
      ${image}
      ${topScrim}
      ${bottomScrim}
    </g>
  `;
}

function renderText(element: StoryElement): string {
  const { x, y, width, height } = element.rect;
  const style = element.style;
  const fill = style.fill || "#F2EFE8";
  const authoredFontSize = style.fontSize || 32;
  const fontWeight = style.fontWeight || "normal";
  const fontStyle = style.fontStyle || "normal";
  const letterSpacing = style.letterSpacing || "normal";
  const opacity = style.opacity ?? 1;
  const fontFamily = style.fontFamily || '"Inter", sans-serif';
  const configuredMaxChars = numberMetadata(element, "maxCharsPerLine");
  const maxLines = numberMetadata(element, "maxLines");
  const lineHeightRatio = numberMetadata(element, "lineHeightRatio");
  const absoluteLineHeight = numberMetadata(element, "lineHeight");
  const autoFit = element.metadata?.autoFit === true;
  const rawContent = element.content || "";
  const content =
    element.metadata?.uppercase === true
      ? rawContent.toUpperCase()
      : rawContent;

  const lineHeightFor = (size: number) =>
    lineHeightRatio !== undefined
      ? size * lineHeightRatio
      : (absoluteLineHeight ?? size * 1.25);
  const charsFor = (size: number) =>
    configuredMaxChars ?? Math.max(16, Math.floor(width / (size * 0.52)));

  let fontSize = authoredFontSize;
  let lineHeight = lineHeightFor(fontSize);
  let lines = wrapText(content, charsFor(fontSize), maxLines);

  if (autoFit) {
    const fits = () =>
      lines.length === 0 ||
      (lines.length - 1) * lineHeight + fontSize <= height;
    const floor = Math.max(14, Math.round(authoredFontSize * 0.55));

    while (!fits() && fontSize > floor) {
      fontSize = Math.max(floor, fontSize - 2);
      lineHeight = lineHeightFor(fontSize);
      lines = wrapText(content, charsFor(fontSize), maxLines);
    }

    if (!fits()) {
      const availableLines = Math.max(
        1,
        Math.floor((height - fontSize) / lineHeight) + 1,
      );
      lines = wrapText(content, charsFor(fontSize), availableLines);
    }
  }

  const anchor =
    style.textAlign === "center"
      ? "middle"
      : style.textAlign === "right"
        ? "end"
        : "start";
  const textX =
    style.textAlign === "center"
      ? x + width / 2
      : style.textAlign === "right"
        ? x + width
        : x;

  let svg = `
    <text
      id="${element.id}"
      x="${textX}"
      y="${y + fontSize}"
      text-anchor="${anchor}"
      fill="${fill}"
      opacity="${opacity}"
      font-family="${escapeXml(fontFamily)}"
      font-size="${fontSize}"
      font-weight="${fontWeight}"
      font-style="${fontStyle}"
      letter-spacing="${letterSpacing}"
    >
  `;

  lines.forEach((line, idx) => {
    svg += `<tspan x="${textX}" dy="${idx === 0 ? 0 : lineHeight}">${escapeXml(line)}</tspan>`;
  });

  svg += `</text>`;
  return svg;
}

function renderShape(element: StoryElement): string {
  const { x, y, width, height } = element.rect;
  const radius = element.style.borderRadius ?? 0;
  const fill = element.style.fill || "none";
  const stroke = element.style.stroke;
  const strokeWidth = element.style.strokeWidth;
  const opacity = element.style.opacity ?? 1;

  return `<rect id="${element.id}" x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}" ry="${radius}" fill="${fill}"${stroke ? ` stroke="${stroke}"` : ""}${strokeWidth ? ` stroke-width="${strokeWidth}"` : ""} opacity="${opacity}" />`;
}

export function renderStoryDocumentToSvg(
  doc: StoryDocument,
  options: SvgRenderOptions = {},
): string {
  const { width, height, backgroundColor, backgroundGradient } = doc.canvas;
  const renderMode = options.renderMode ?? "complete";
  const transparent =
    options.transparentBackground === true || renderMode === "poster-only";
  const crop = options.crop;
  const outputWidth = Math.round(crop?.width ?? width);
  const outputHeight = Math.round(crop?.height ?? height);
  const viewBox = crop
    ? `${Math.round(crop.x)} ${Math.round(crop.y)} ${outputWidth} ${outputHeight}`
    : `0 0 ${width} ${height}`;

  const elements = doc.elements.filter((element) => {
    if (renderMode === "background") return element.type !== "poster";
    if (renderMode === "poster-only") return element.type === "poster";
    return true;
  });

  let defs = `
    <defs>
      <filter id="story-shadow" x="-20%" y="-20%" width="150%" height="150%">
        <feDropShadow dx="0" dy="24" stdDeviation="30" flood-color="#000000" flood-opacity="0.65" />
      </filter>

      <filter id="film-grain">
        <feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="3" result="noise" />
        <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0.05 0" />
        <feComposite operator="in" in2="SourceGraphic" />
      </filter>
  `;

  if (options.fontFaceCss) {
    defs += `<style type="text/css">${options.fontFaceCss}</style>`;
  }

  for (const el of elements) {
    if (el.type === "poster") {
      const radius = el.style.borderRadius ?? 16;
      defs += `
        <clipPath id="poster-clip-${el.id}">
          <rect x="0" y="0" width="${el.rect.width}" height="${el.rect.height}" rx="${radius}" ry="${radius}" />
        </clipPath>
      `;
    }

    if (el.type === "backdrop") {
      const scrim = el.metadata?.scrim ?? "bottom";

      if (scrim === "bottom" || scrim === "both") {
        defs += `
        <linearGradient id="backdrop-scrim-${el.id}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#000000" stop-opacity="0.08" />
          <stop offset="58%" stop-color="#000000" stop-opacity="0.28" />
          <stop offset="100%" stop-color="#000000" stop-opacity="0.86" />
        </linearGradient>
      `;
      }

      if (scrim === "top" || scrim === "both") {
        defs += `
        <linearGradient id="backdrop-scrim-top-${el.id}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#000000" stop-opacity="0.72" />
          <stop offset="42%" stop-color="#000000" stop-opacity="0.18" />
          <stop offset="100%" stop-color="#000000" stop-opacity="0" />
        </linearGradient>
      `;
      }
    }
  }

  let bgFill = backgroundColor;
  if (backgroundGradient && backgroundGradient.includes("linear-gradient")) {
    defs += `
      <linearGradient id="canvas-gradient" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${backgroundColor}" />
        <stop offset="100%" stop-color="#0A0A0C" />
      </linearGradient>
    `;
    bgFill = "url(#canvas-gradient)";
  }

  defs += `</defs>`;

  let elementsSvg = "";

  for (const el of elements) {
    const { x, y, width: elW, height: elH } = el.rect;

    switch (el.type) {
      case "poster": {
        const radius = el.style.borderRadius ?? 16;
        const borderless = el.metadata?.borderless === true;
        const filter =
          renderMode === "poster-only" || borderless
            ? ""
            : `filter="url(#story-shadow)"`;
        const preserveAspectRatio =
          el.style.fit === "contain" ? "xMidYMid meet" : "xMidYMid slice";
        elementsSvg += `
          <g id="${el.id}" transform="translate(${x}, ${y})" ${filter}>
            <g clip-path="url(#poster-clip-${el.id})">
              ${renderPosterPlaceholder(el)}
              ${el.content ? `<image href="${escapeXml(el.content)}" width="${elW}" height="${elH}" preserveAspectRatio="${preserveAspectRatio}" />` : ""}
            </g>
            ${
              borderless
                ? ""
                : `<rect width="${elW}" height="${elH}" rx="${radius}" ry="${radius}" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="2" />`
            }
          </g>
        `;
        break;
      }

      case "backdrop": {
        elementsSvg += renderBackdrop(el);
        break;
      }

      case "shape": {
        elementsSvg += renderShape(el);
        break;
      }

      case "rating_stars": {
        elementsSvg += renderStars(el);
        break;
      }

      case "text":
      case "date_badge":
      case "footer_mark": {
        elementsSvg += renderText(el);
        break;
      }
    }
  }

  let safeZonesSvg = "";
  if (options.showSafeZones && renderMode !== "poster-only") {
    const zones = doc.canvas.safeZones;
    safeZonesSvg = `
      <rect x="0" y="0" width="${width}" height="${zones.top}" fill="rgba(255, 60, 60, 0.12)" />
      <line x1="0" y1="${zones.top}" x2="${width}" y2="${zones.top}" stroke="rgba(255, 60, 60, 0.4)" stroke-dasharray="8 8" />
      <text x="20" y="${zones.top - 10}" fill="rgba(255, 120, 120, 0.8)" font-family="monospace" font-size="20">INSTAGRAM SAFE ZONE (TOP ${zones.top}PX)</text>

      <rect x="0" y="${height - zones.bottom}" width="${width}" height="${zones.bottom}" fill="rgba(255, 60, 60, 0.12)" />
      <line x1="0" y1="${height - zones.bottom}" x2="${width}" y2="${height - zones.bottom}" stroke="rgba(255, 60, 60, 0.4)" stroke-dasharray="8 8" />
      <text x="20" y="${height - zones.bottom - 10}" fill="rgba(255, 120, 120, 0.8)" font-family="monospace" font-size="20">INSTAGRAM SAFE ZONE (BOTTOM ${zones.bottom}PX)</text>
    `;
  }

  const backgroundSvg = transparent
    ? ""
    : `<rect width="${width}" height="${height}" fill="${bgFill}" />`;
  const grainSvg =
    renderMode === "poster-only" || transparent
      ? ""
      : `<rect width="${width}" height="${height}" fill="#FFFFFF" filter="url(#film-grain)" pointer-events="none" />`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg
  xmlns="http://www.w3.org/2000/svg"
  viewBox="${viewBox}"
  width="${outputWidth}"
  height="${outputHeight}"
>
  ${defs}
  ${backgroundSvg}
  ${elementsSvg}
  ${grainSvg}
  ${safeZonesSvg}
</svg>`;
}

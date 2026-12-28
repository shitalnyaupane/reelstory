export interface ExportImageOptions {
  format?: "png" | "jpeg";
  quality?: number;
  width?: number;
  height?: number;
  transparent?: boolean;
}

export async function rasterizeSvgToBlob(
  svgXml: string,
  options: ExportImageOptions = {},
): Promise<Blob> {
  const format = options.format || "png";
  const mimeType = format === "jpeg" ? "image/jpeg" : "image/png";
  const quality = options.quality ?? 0.95;
  const width = options.width || 1080;
  const height = options.height || 1920;

  if (typeof window === "undefined") {
    throw new Error(
      "Rasterization requires browser environment with HTMLCanvasElement.",
    );
  }

  const svgBlob = new Blob([svgXml], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";

    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");

      if (!ctx) {
        URL.revokeObjectURL(url);
        return reject(new Error("Failed to get 2D canvas context"));
      }

      if (format === "jpeg") {
        ctx.fillStyle = "#0A0A0C";
        ctx.fillRect(0, 0, width, height);
      } else if (options.transparent) {
        ctx.clearRect(0, 0, width, height);
      }

      ctx.drawImage(img, 0, 0, width, height);
      URL.revokeObjectURL(url);

      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob);
          } else {
            reject(new Error("Canvas toBlob failed"));
          }
        },
        mimeType,
        quality,
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Failed to load SVG into rasterizer image"));
    };

    img.src = url;
  });
}

export const BLOB_REVOKE_DELAY_MS = 1000;

export function downloadImageBlob(blob: Blob, fileName: string): void {
  if (typeof document === "undefined") return;

  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), BLOB_REVOKE_DELAY_MS);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** idx;
  return `${value >= 10 || idx === 0 ? Math.round(value) : value.toFixed(1)} ${units[idx]}`;
}

export type ImageQualityPreset = "compact" | "balanced" | "crisp";

const QUALITY_SETTINGS: Record<ImageQualityPreset, { maxDim: number; quality: number }> = {
  compact: { maxDim: 1100, quality: 0.62 },
  balanced: { maxDim: 1600, quality: 0.78 },
  crisp: { maxDim: 2200, quality: 0.88 },
};

export interface CompressedImageResult {
  blob: Blob;
  mimeType: string;
  sizeOriginal: number;
  sizeStored: number;
  width: number;
  height: number;
}

/**
 * Compresses clicked photos or syllabus images client-side via Canvas API
 * so they remain crisp for OCR/AI vision while fitting comfortably in IndexedDB and API payloads.
 */
export async function compressImageFile(
  file: File,
  preset: ImageQualityPreset = "balanced"
): Promise<CompressedImageResult> {
  const { maxDim, quality } = QUALITY_SETTINGS[preset];
  const imgUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode image file."));
      el.src = imgUrl;
    });

    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return {
        blob: file,
        mimeType: file.type || "image/jpeg",
        sizeOriginal: file.size,
        sizeStored: file.size,
        width: img.naturalWidth,
        height: img.naturalHeight,
      };
    }
    ctx.drawImage(img, 0, 0, width, height);

    const outBlob = await new Promise<Blob>((resolve) => {
      canvas.toBlob(
        (b) => resolve(b ?? file),
        "image/jpeg",
        quality
      );
    });

    const useOriginal = outBlob.size >= file.size && file.type.startsWith("image/");
    const chosen = useOriginal ? file : outBlob;

    return {
      blob: chosen,
      mimeType: chosen.type || "image/jpeg",
      sizeOriginal: file.size,
      sizeStored: chosen.size,
      width: useOriginal ? img.naturalWidth : width,
      height: useOriginal ? img.naturalHeight : height,
    };
  } finally {
    URL.revokeObjectURL(imgUrl);
  }
}

/**
 * Lightweight zero-dependency PDF page-count estimator scanning `/Type /Page` markers.
 * Never loads external CDN scripts.
 */
export async function estimatePdfPages(file: File): Promise<number | undefined> {
  if (file.size > 25 * 1024 * 1024) return undefined;
  try {
    const buffer = await file.arrayBuffer();
    const decoder = new TextDecoder("latin1");
    const text = decoder.decode(buffer);
    const matches = text.match(/\/Type\s*\/Page\b(?!s)/g);
    return matches ? Math.max(1, matches.length) : undefined;
  } catch {
    return undefined;
  }
}

export async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      const idx = result.indexOf(",");
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error("Failed to read file bytes."));
    reader.readAsDataURL(blob);
  });
}

export async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Failed to generate preview URL."));
    reader.readAsDataURL(blob);
  });
}

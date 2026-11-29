"use client";

export interface ImageCompressionResult {
  file: File;
  wasCompressed: boolean;
  originalBytes: number;
  finalBytes: number;
  originalSizeLabel: string;
  finalSizeLabel: string;
}

const MIN_TARGET_BYTES = 500 * 1024; // 500 KB
const MAX_TARGET_BYTES = 2 * 1024 * 1024; // 2 MB
const COMPRESS_TRIGGER_BYTES = 2 * 1024 * 1024; // Otomatis optimalkan foto > 2 MB (termasuk semua foto > 5 MB)

export function formatFileSizeId(bytes: number): string {
  if (bytes < 1024 * 1024) {
    const kb = Math.max(1, Math.round(bytes / 1024));
    return `${kb} KB`;
  }
  const mb = (bytes / (1024 * 1024)).toFixed(2).replace(".", ",");
  return `${mb} MB`;
}

export function detectFileKind(file: File): "image" | "pdf" | "unsupported" {
  const mime = (file.type || "").toLowerCase();
  const ext = (file.name.split(".").pop() || "").toLowerCase();

  if (mime === "application/pdf" || ext === "pdf") {
    return "pdf";
  }

  if (
    mime.startsWith("image/") ||
    ["jpg", "jpeg", "png", "webp", "heic", "heif"].includes(ext)
  ) {
    return "image";
  }

  return "unsupported";
}

async function decodeImageSource(file: File): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, {
        imageOrientation: "from-image",
      });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Lanjut ke fallback elemen HTMLImageElement
    }
  }

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(url),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Gagal membaca berkas gambar."));
    };
    img.src = url;
  });
}

function renderToCanvas(
  source: CanvasImageSource,
  origW: number,
  origH: number,
  maxDimension: number,
  fillWhiteBackground: boolean
): HTMLCanvasElement {
  const longest = Math.max(origW, origH);
  const scale = longest > maxDimension ? maxDimension / longest : 1;
  const targetW = Math.max(1, Math.round(origW * scale));
  const targetH = Math.max(1, Math.round(origH * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;

  const ctx = canvas.getContext("2d", { alpha: !fillWhiteBackground });
  if (!ctx) {
    throw new Error("Browser tidak mendukung pemrosesan kanvas gambar.");
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  if (fillWhiteBackground) {
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, targetW, targetH);
  }

  ctx.drawImage(source, 0, 0, targetW, targetH);
  return canvas;
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Gagal mengonversi kanvas ke berkas gambar."));
          return;
        }
        resolve(blob);
      },
      mimeType,
      quality
    );
  });
}

function hasTransparentPixels(
  source: CanvasImageSource,
  origW: number,
  origH: number
): boolean {
  try {
    const sampleCanvas = renderToCanvas(source, origW, origH, 256, false);
    const ctx = sampleCanvas.getContext("2d");
    if (!ctx) return false;
    const data = ctx.getImageData(0, 0, sampleCanvas.width, sampleCanvas.height).data;
    for (let i = 3; i < data.length; i += 16) {
      if (data[i] < 250) return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Mengompres foto beresolusi besar (misal 6 MB - 25 MB dari kamera HP)
 * secara otomatis ke rentang ideal 500 KB - 2 MB dengan tetap menjaga ketajaman visual HD.
 */
export async function compressImageSmart(
  file: File,
  options?: {
    preserveTransparency?: boolean;
    maxBytes?: number;
    triggerAboveBytes?: number;
  }
): Promise<ImageCompressionResult> {
  const maxBytes = options?.maxBytes ?? MAX_TARGET_BYTES;
  const triggerBytes = options?.triggerAboveBytes ?? COMPRESS_TRIGGER_BYTES;
  const mime = (file.type || "").toLowerCase();
  const isStandardMime = mime === "image/jpeg" || mime === "image/png";

  // Jika ukuran sudah kecil (<= 2 MB) dan berformat JPG/PNG standar, gunakan file asli tanpa sentuhan
  if (file.size <= triggerBytes && isStandardMime) {
    return {
      file,
      wasCompressed: false,
      originalBytes: file.size,
      finalBytes: file.size,
      originalSizeLabel: formatFileSizeId(file.size),
      finalSizeLabel: formatFileSizeId(file.size),
    };
  }

  const decoded = await decodeImageSource(file);
  try {
    const keepAlpha =
      Boolean(options?.preserveTransparency) &&
      mime === "image/png" &&
      hasTransparentPixels(decoded.source, decoded.width, decoded.height);

    const baseName =
      file.name.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9_-]/g, "_") ||
      "karya_anak";

    // Jalur khusus PNG transparan (misal tanda tangan digital Kepala PAUD)
    if (keepAlpha) {
      for (const dim of [1800, 1400, 1024]) {
        const canvas = renderToCanvas(
          decoded.source,
          decoded.width,
          decoded.height,
          dim,
          false
        );
        const pngBlob = await canvasToBlob(canvas, "image/png");
        if (pngBlob.size <= maxBytes || dim === 1024) {
          const outFile = new File([pngBlob], `${baseName}.png`, {
            type: "image/png",
            lastModified: Date.now(),
          });
          return {
            file: outFile,
            wasCompressed: true,
            originalBytes: file.size,
            finalBytes: outFile.size,
            originalSizeLabel: formatFileSizeId(file.size),
            finalSizeLabel: formatFileSizeId(outFile.size),
          };
        }
      }
    }

    // Tahap 1: Resolusi 2.5K QHD+ (2560px) dengan kualitas tinggi 0.92
    let bestBlob: Blob | null = null;
    const canvas2560 = renderToCanvas(
      decoded.source,
      decoded.width,
      decoded.height,
      2560,
      true
    );
    bestBlob = await canvasToBlob(canvas2560, "image/jpeg", 0.92);

    // Tahap 2: Jika masih < 500 KB padahal file awal besar (> 5 MB), naikkan resolusi & kualitas ke 0.97
    // agar detail warna/goresan lukisan anak tersimpan semaksimal mungkin di rentang 500 KB - 2 MB
    if (bestBlob.size < MIN_TARGET_BYTES && file.size > MIN_TARGET_BYTES) {
      const canvasHigh = renderToCanvas(
        decoded.source,
        decoded.width,
        decoded.height,
        Math.min(Math.max(decoded.width, decoded.height), 3400),
        true
      );
      for (const highQ of [0.96, 0.985]) {
        const candidate = await canvasToBlob(canvasHigh, "image/jpeg", highQ);
        if (candidate.size <= maxBytes) {
          bestBlob = candidate;
          if (candidate.size >= MIN_TARGET_BYTES) break;
        }
      }
    }

    // Tahap 3: Jika > 2 MB, turunkan kualitas secara bertahap halus tanpa membuat gambar pecah
    if (bestBlob.size > maxBytes) {
      for (const q of [0.88, 0.84, 0.8, 0.76]) {
        const candidate = await canvasToBlob(canvas2560, "image/jpeg", q);
        bestBlob = candidate;
        if (candidate.size <= maxBytes) break;
      }
    }

    // Tahap 4: Jika foto sangat kompleks dan masih > 2 MB, turunkan dimensi ke Full HD+ (2048px / 1600px)
    if (bestBlob.size > maxBytes) {
      for (const dim of [2048, 1600]) {
        const scaledCanvas = renderToCanvas(
          decoded.source,
          decoded.width,
          decoded.height,
          dim,
          true
        );
        for (const q of [0.86, 0.8, 0.74]) {
          const candidate = await canvasToBlob(scaledCanvas, "image/jpeg", q);
          bestBlob = candidate;
          if (candidate.size <= maxBytes) break;
        }
        if (bestBlob.size <= maxBytes) break;
      }
    }

    const compressedFile = new File([bestBlob], `${baseName}.jpg`, {
      type: "image/jpeg",
      lastModified: Date.now(),
    });

    return {
      file: compressedFile,
      wasCompressed: true,
      originalBytes: file.size,
      finalBytes: compressedFile.size,
      originalSizeLabel: formatFileSizeId(file.size),
      finalSizeLabel: formatFileSizeId(compressedFile.size),
    };
  } finally {
    decoded.cleanup();
  }
}

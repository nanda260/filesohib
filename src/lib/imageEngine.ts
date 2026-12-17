import { stripExtension } from './format';

export type ImageOutputFormat = 'image/jpeg' | 'image/webp' | 'image/png';

export interface CompressImageOptions {
  minBytes: number;
  maxBytes: number;
  format: ImageOutputFormat;
  allowDownscale: boolean;
}

export interface CompressImageResult {
  blob: Blob;
  filename: string;
  originalBytes: number;
  resultBytes: number;
  width: number;
  height: number;
  qualityUsed: number;
  scaleUsed: number;
  hitTarget: boolean;
  note?: string;
}

export interface ConvertResizeOptions {
  format: ImageOutputFormat;
  quality: number; // 0.1 - 1.0
  resizeMode: 'none' | 'dimensions' | 'percent';
  width?: number;
  height?: number;
  percent?: number;
  maintainAspect: boolean;
}

export interface ConvertResizeResult {
  blob: Blob;
  filename: string;
  originalBytes: number;
  resultBytes: number;
  originalWidth: number;
  originalHeight: number;
  width: number;
  height: number;
}

export function getExtensionForMime(mime: ImageOutputFormat): string {
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  return 'jpg';
}

export function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Gagal membaca gambar "${file.name}". Pastikan format file didukung.`));
    };
    img.src = url;
  });
}

function renderToBlob(
  img: HTMLImageElement,
  width: number,
  height: number,
  format: ImageOutputFormat,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(height));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      reject(new Error('Canvas browser tidak tersedia.'));
      return;
    }

    if (format === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Gagal menghasilkan gambar terkompresi.'));
          return;
        }
        resolve(blob);
      },
      format,
      format === 'image/png' ? undefined : quality
    );
  });
}

export async function compressImageToTarget(
  file: File,
  options: CompressImageOptions
): Promise<CompressImageResult> {
  const img = await loadImageFromFile(file);
  const ext = getExtensionForMime(options.format);
  const filename = `${stripExtension(file.name)}-kompres.${ext}`;
  const maxBytes = Math.max(5 * 1024, options.maxBytes);
  const minBytes = Math.min(Math.max(0, options.minBytes), maxBytes);

  // PNG ignores quality param in canvas.toBlob, so we resize to hit target if needed.
  if (options.format === 'image/png') {
    let scale = 1;
    let bestBlob = await renderToBlob(img, img.naturalWidth, img.naturalHeight, 'image/png', 1);
    let bestScale = 1;

    while (bestBlob.size > maxBytes && options.allowDownscale && scale > 0.2) {
      scale = Number((scale * 0.84).toFixed(3));
      const candidate = await renderToBlob(
        img,
        img.naturalWidth * scale,
        img.naturalHeight * scale,
        'image/png',
        1
      );
      bestBlob = candidate;
      bestScale = scale;
      if (candidate.size <= maxBytes) break;
    }

    return {
      blob: bestBlob,
      filename,
      originalBytes: file.size,
      resultBytes: bestBlob.size,
      width: Math.max(1, Math.round(img.naturalWidth * bestScale)),
      height: Math.max(1, Math.round(img.naturalHeight * bestScale)),
      qualityUsed: 1,
      scaleUsed: bestScale,
      hitTarget: bestBlob.size <= maxBytes && bestBlob.size >= minBytes,
      note:
        bestBlob.size > maxBytes
          ? 'Format PNG bersifat lossless; pilih JPG atau WebP untuk ukuran jauh lebih kecil.'
          : undefined,
    };
  }

  // Binary search quality at scale=1, then step down scale if still above maxBytes
  const scales = options.allowDownscale
    ? [1, 0.88, 0.76, 0.64, 0.52, 0.42, 0.34, 0.26]
    : [1];

  let chosenBlob: Blob | null = null;
  let chosenQuality = 0.85;
  let chosenScale = 1;

  for (const scale of scales) {
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));

    // Check high quality first: if already <= maxBytes, try to land cleanly near upper bound of target
    const highBlob = await renderToBlob(img, w, h, options.format, 0.94);
    if (highBlob.size <= maxBytes) {
      chosenBlob = highBlob;
      chosenQuality = 0.94;
      chosenScale = scale;
      break;
    }

    // Check minimum acceptable quality at this scale
    const minQuality = scale === scales[scales.length - 1] ? 0.08 : 0.22;
    const lowBlob = await renderToBlob(img, w, h, options.format, minQuality);

    if (lowBlob.size > maxBytes) {
      // Still too big at this scale; save as fallback and try smaller scale
      chosenBlob = lowBlob;
      chosenQuality = minQuality;
      chosenScale = scale;
      continue;
    }

    // Binary search between minQuality and 0.94 for highest quality <= maxBytes
    let lo = minQuality;
    let hi = 0.94;
    let bestAtScale = lowBlob;
    let bestQAtScale = minQuality;

    for (let i = 0; i < 8; i++) {
      const mid = (lo + hi) / 2;
      const midBlob = await renderToBlob(img, w, h, options.format, mid);

      if (midBlob.size <= maxBytes) {
        bestAtScale = midBlob;
        bestQAtScale = mid;
        lo = mid;
        // Stop early if we're nicely in the upper sweet spot of the target range
        if (midBlob.size >= Math.max(minBytes, maxBytes * 0.9)) {
          break;
        }
      } else {
        hi = mid;
      }
    }

    chosenBlob = bestAtScale;
    chosenQuality = Number(bestQAtScale.toFixed(2));
    chosenScale = scale;
    break;
  }

  if (!chosenBlob) {
    throw new Error('Tidak dapat memproses gambar.');
  }

  const hitTarget = chosenBlob.size <= maxBytes && chosenBlob.size >= minBytes;
  let note: string | undefined;
  if (chosenBlob.size > maxBytes) {
    note = 'Ukuran terendah yang masih terbaca sedikit melebihi batas target.';
  } else if (chosenBlob.size < minBytes) {
    note = 'File hasil sudah lebih kecil dari batas minimum rentang pada kualitas maksimal.';
  }

  return {
    blob: chosenBlob,
    filename,
    originalBytes: file.size,
    resultBytes: chosenBlob.size,
    width: Math.max(1, Math.round(img.naturalWidth * chosenScale)),
    height: Math.max(1, Math.round(img.naturalHeight * chosenScale)),
    qualityUsed: chosenQuality,
    scaleUsed: chosenScale,
    hitTarget,
    note,
  };
}

export async function convertAndResizeImage(
  file: File,
  options: ConvertResizeOptions
): Promise<ConvertResizeResult> {
  const img = await loadImageFromFile(file);
  const origW = img.naturalWidth;
  const origH = img.naturalHeight;

  let targetW = origW;
  let targetH = origH;

  if (options.resizeMode === 'percent' && options.percent && options.percent > 0) {
    const factor = options.percent / 100;
    targetW = Math.max(1, Math.round(origW * factor));
    targetH = Math.max(1, Math.round(origH * factor));
  } else if (options.resizeMode === 'dimensions') {
    const reqW = options.width && options.width > 0 ? options.width : undefined;
    const reqH = options.height && options.height > 0 ? options.height : undefined;

    if (options.maintainAspect) {
      if (reqW && !reqH) {
        targetW = reqW;
        targetH = Math.max(1, Math.round((origH / origW) * reqW));
      } else if (!reqW && reqH) {
        targetH = reqH;
        targetW = Math.max(1, Math.round((origW / origH) * reqH));
      } else if (reqW && reqH) {
        const ratio = Math.min(reqW / origW, reqH / origH);
        targetW = Math.max(1, Math.round(origW * ratio));
        targetH = Math.max(1, Math.round(origH * ratio));
      }
    } else {
      targetW = reqW ?? origW;
      targetH = reqH ?? origH;
    }
  }

  const blob = await renderToBlob(img, targetW, targetH, options.format, options.quality);
  const ext = getExtensionForMime(options.format);

  return {
    blob,
    filename: `${stripExtension(file.name)}-${targetW}x${targetH}.${ext}`,
    originalBytes: file.size,
    resultBytes: blob.size,
    originalWidth: origW,
    originalHeight: origH,
    width: targetW,
    height: targetH,
  };
}

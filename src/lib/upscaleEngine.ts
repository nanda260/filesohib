import { stripExtension } from './format';
import { getExtensionForMime, ImageOutputFormat, loadImageFromFile } from './imageEngine';

export type UpscalePreset = 'photo' | 'document' | 'illustration';

export interface UpscalePresetConfig {
  id: UpscalePreset;
  label: string;
  hint: string;
  denoise: number; // 0 - 1
  sharpen: number; // 0 - 1
  clarity: number; // 0 - 0.3
}

export const UPSCALE_PRESETS: UpscalePresetConfig[] = [
  {
    id: 'photo',
    label: 'Foto',
    hint: 'Natural & detail tajam',
    denoise: 0.25,
    sharpen: 0.6,
    clarity: 0.08,
  },
  {
    id: 'document',
    label: 'Teks / Scan',
    hint: 'Huruf & garis tegas',
    denoise: 0.12,
    sharpen: 0.95,
    clarity: 0.14,
  },
  {
    id: 'illustration',
    label: 'Ilustrasi / Logo',
    hint: 'Halus & tepi bersih',
    denoise: 0.48,
    sharpen: 0.78,
    clarity: 0.06,
  },
];

export interface UpscaleImageOptions {
  scale: 2 | 3 | 4;
  preset: UpscalePreset;
  denoise: number; // 0 - 1
  sharpen: number; // 0 - 1
  clarity: number; // 0 - 0.3
  format: ImageOutputFormat;
  quality: number; // 0.1 - 1.0 (for JPEG/WebP)
}

export interface UpscaleImageResult {
  blob: Blob;
  filename: string;
  originalBytes: number;
  resultBytes: number;
  originalWidth: number;
  originalHeight: number;
  width: number;
  height: number;
  effectiveScale: number;
  wasCapped: boolean;
  note?: string;
}

const MAX_OUTPUT_DIMENSION = 4096;
const MAX_OUTPUT_PIXELS = 16_000_000;

export function calculateTargetDimensions(
  origW: number,
  origH: number,
  scale: number
): { width: number; height: number; effectiveScale: number; wasCapped: boolean } {
  let targetW = Math.max(1, Math.round(origW * scale));
  let targetH = Math.max(1, Math.round(origH * scale));
  let wasCapped = false;

  const maxSide = Math.max(targetW, targetH);
  if (maxSide > MAX_OUTPUT_DIMENSION) {
    const ratio = MAX_OUTPUT_DIMENSION / maxSide;
    targetW = Math.max(1, Math.round(targetW * ratio));
    targetH = Math.max(1, Math.round(targetH * ratio));
    wasCapped = true;
  }

  const pixels = targetW * targetH;
  if (pixels > MAX_OUTPUT_PIXELS) {
    const ratio = Math.sqrt(MAX_OUTPUT_PIXELS / pixels);
    targetW = Math.max(1, Math.round(targetW * ratio));
    targetH = Math.max(1, Math.round(targetH * ratio));
    wasCapped = true;
  }

  const effectiveScale = Number(((targetW / origW + targetH / origH) / 2).toFixed(2));
  return { width: targetW, height: targetH, effectiveScale, wasCapped };
}

function yieldToMain(): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, 0);
  });
}

function clampByte(v: number): number {
  if (v <= 0) return 0;
  if (v >= 255) return 255;
  return v + 0.5 | 0;
}

function sinc(x: number): number {
  if (x === 0) return 1;
  const px = Math.PI * x;
  return Math.sin(px) / px;
}

function lanczosKernel(x: number, a = 3): number {
  const ax = Math.abs(x);
  if (ax >= a) return 0;
  return sinc(x) * sinc(x / a);
}

interface FilterTap {
  start: number;
  count: number;
  weights: Float32Array;
}

function buildFilterTaps(srcSize: number, dstSize: number, radius = 3): FilterTap[] {
  const scale = srcSize / dstSize;
  // When downscaling (rare here due to capping below 1x), widen filter support; when upscaling keep support = radius
  const support = scale > 1 ? radius * scale : radius;
  const invSupportScale = scale > 1 ? 1 / scale : 1;
  const taps: FilterTap[] = new Array(dstSize);

  for (let d = 0; d < dstSize; d++) {
    const center = (d + 0.5) * scale - 0.5;
    let start = Math.floor(center - support + 1);
    let end = Math.ceil(center + support - 1);
    if (start < 0) start = 0;
    if (end >= srcSize) end = srcSize - 1;
    const count = Math.max(1, end - start + 1);
    const weights = new Float32Array(count);

    let sum = 0;
    for (let i = 0; i < count; i++) {
      const w = lanczosKernel((start + i - center) * invSupportScale, radius);
      weights[i] = w;
      sum += w;
    }

    if (sum !== 0) {
      const invSum = 1 / sum;
      for (let i = 0; i < count; i++) {
        weights[i] *= invSum;
      }
    } else {
      weights[0] = 1;
    }

    taps[d] = { start, count, weights };
  }

  return taps;
}

/**
 * Fast 3x3 luminance-guided bilateral approximation to suppress JPEG grain
 * and block artifacts while preserving sharp edges before upscaling.
 */
async function applyEdgeAwareDenoise(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  strength: number
): Promise<Uint8ClampedArray> {
  if (strength <= 0.01) return src;

  const out = new Uint8ClampedArray(src.length);
  const sigmaRange = 10 + strength * 28;
  const invTwoSigmaSq = 1 / (2 * sigmaRange * sigmaRange);
  const blend = Math.min(0.85, strength * 0.85);

  const luma = new Float32Array(w * h);
  for (let i = 0, p = 0; i < luma.length; i++, p += 4) {
    luma[i] = 0.299 * src[p] + 0.587 * src[p + 1] + 0.114 * src[p + 2];
  }

  const spatial = [0.6, 0.85, 0.6, 0.85, 1.0, 0.85, 0.6, 0.85, 0.6];

  for (let y = 0; y < h; y++) {
    const y0 = y > 0 ? y - 1 : 0;
    const y2 = y < h - 1 ? y + 1 : h - 1;
    const ys = [y0, y, y2];

    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const p = idx * 4;
      const a = src[p + 3];
      if (a === 0) {
        out[p + 3] = 0;
        continue;
      }

      const x0 = x > 0 ? x - 1 : 0;
      const x2 = x < w - 1 ? x + 1 : w - 1;
      const xs = [x0, x, x2];

      const centerY = luma[idx];
      let sumW = 0;
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let k = 0;

      for (let ky = 0; ky < 3; ky++) {
        const rowOffset = ys[ky] * w;
        for (let kx = 0; kx < 3; kx++) {
          const nIdx = rowOffset + xs[kx];
          const np = nIdx * 4;
          const na = src[np + 3];
          if (na === 0) {
            k++;
            continue;
          }
          const diff = luma[nIdx] - centerY;
          const wt = spatial[k++] * Math.exp(-(diff * diff) * invTwoSigmaSq);
          sumW += wt;
          sumR += src[np] * wt;
          sumG += src[np + 1] * wt;
          sumB += src[np + 2] * wt;
        }
      }

      if (sumW > 0) {
        const inv = 1 / sumW;
        out[p] = clampByte(src[p] + (sumR * inv - src[p]) * blend);
        out[p + 1] = clampByte(src[p + 1] + (sumG * inv - src[p + 1]) * blend);
        out[p + 2] = clampByte(src[p + 2] + (sumB * inv - src[p + 2]) * blend);
      } else {
        out[p] = src[p];
        out[p + 1] = src[p + 1];
        out[p + 2] = src[p + 2];
      }
      out[p + 3] = a;
    }

    if (y % 80 === 79) {
      await yieldToMain();
    }
  }

  return out;
}

/**
 * Separable Lanczos-3 resampling with premultiplied alpha so transparent
 * PNG/WebP edges remain free of dark halos.
 */
async function resampleLanczos3(
  src: Uint8ClampedArray,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  hasAlpha: boolean,
  onStage?: (percent: number) => void
): Promise<Uint8ClampedArray> {
  const hTaps = buildFilterTaps(srcW, dstW, 3);
  const vTaps = buildFilterTaps(srcH, dstH, 3);

  // Horizontal pass: src (srcW x srcH) -> mid (dstW x srcH)
  const mid = new Uint8ClampedArray(dstW * srcH * 4);
  for (let y = 0; y < srcH; y++) {
    const srcRow = y * srcW * 4;
    const midRow = y * dstW * 4;

    for (let dx = 0; dx < dstW; dx++) {
      const tap = hTaps[dx];
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;

      if (hasAlpha) {
        for (let i = 0; i < tap.count; i++) {
          const sp = srcRow + (tap.start + i) * 4;
          const w = tap.weights[i];
          const sa = src[sp + 3] / 255;
          r += src[sp] * sa * w;
          g += src[sp + 1] * sa * w;
          b += src[sp + 2] * sa * w;
          a += src[sp + 3] * w;
        }
        const dp = midRow + dx * 4;
        const clampedA = clampByte(a);
        if (clampedA > 0) {
          const invA = 255 / clampedA;
          mid[dp] = clampByte(r * invA);
          mid[dp + 1] = clampByte(g * invA);
          mid[dp + 2] = clampByte(b * invA);
        }
        mid[dp + 3] = clampedA;
      } else {
        for (let i = 0; i < tap.count; i++) {
          const sp = srcRow + (tap.start + i) * 4;
          const w = tap.weights[i];
          r += src[sp] * w;
          g += src[sp + 1] * w;
          b += src[sp + 2] * w;
        }
        const dp = midRow + dx * 4;
        mid[dp] = clampByte(r);
        mid[dp + 1] = clampByte(g);
        mid[dp + 2] = clampByte(b);
        mid[dp + 3] = 255;
      }
    }

    if (y % 64 === 63) {
      onStage?.(Math.round((y / srcH) * 45));
      await yieldToMain();
    }
  }

  // Vertical pass: mid (dstW x srcH) -> dst (dstW x dstH)
  const dst = new Uint8ClampedArray(dstW * dstH * 4);
  for (let dy = 0; dy < dstH; dy++) {
    const tap = vTaps[dy];
    const dstRow = dy * dstW * 4;

    for (let x = 0; x < dstW; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;

      if (hasAlpha) {
        for (let i = 0; i < tap.count; i++) {
          const mp = ((tap.start + i) * dstW + x) * 4;
          const w = tap.weights[i];
          const ma = mid[mp + 3] / 255;
          r += mid[mp] * ma * w;
          g += mid[mp + 1] * ma * w;
          b += mid[mp + 2] * ma * w;
          a += mid[mp + 3] * w;
        }
        const dp = dstRow + x * 4;
        const clampedA = clampByte(a);
        if (clampedA > 0) {
          const invA = 255 / clampedA;
          dst[dp] = clampByte(r * invA);
          dst[dp + 1] = clampByte(g * invA);
          dst[dp + 2] = clampByte(b * invA);
        }
        dst[dp + 3] = clampedA;
      } else {
        for (let i = 0; i < tap.count; i++) {
          const mp = ((tap.start + i) * dstW + x) * 4;
          const w = tap.weights[i];
          r += mid[mp] * w;
          g += mid[mp + 1] * w;
          b += mid[mp + 2] * w;
        }
        const dp = dstRow + x * 4;
        dst[dp] = clampByte(r);
        dst[dp + 1] = clampByte(g);
        dst[dp + 2] = clampByte(b);
        dst[dp + 3] = 255;
      }
    }

    if (dy % 96 === 95) {
      onStage?.(45 + Math.round((dy / dstH) * 55));
      await yieldToMain();
    }
  }

  return dst;
}

/**
 * Separable luminance blur (box approximation of Gaussian) + edge-aware
 * unsharp mask with overshoot limiter + optional subtle micro-contrast.
 */
async function applyLuminanceEnhance(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  sharpen: number,
  clarity: number,
  radius: number
): Promise<void> {
  if (sharpen <= 0.01 && clarity <= 0.005) return;

  const total = w * h;
  const luma = new Float32Array(total);
  for (let i = 0, p = 0; i < total; i++, p += 4) {
    luma[i] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
  }

  // Horizontal box blur into tmp
  const tmp = new Float32Array(total);
  const diam = radius * 2 + 1;
  const invDiam = 1 / diam;

  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = luma[row] * (radius + 1);
    for (let k = 1; k <= radius; k++) {
      sum += luma[row + Math.min(k, w - 1)];
    }

    for (let x = 0; x < w; x++) {
      tmp[row + x] = sum * invDiam;
      const outIdx = Math.max(0, x - radius);
      const inIdx = Math.min(w - 1, x + radius + 1);
      sum += luma[row + inIdx] - luma[row + outIdx];
    }

    if (y % 220 === 219) {
      await yieldToMain();
    }
  }

  // Vertical box blur into blur
  const blur = new Float32Array(total);
  for (let x = 0; x < w; x++) {
    let sum = tmp[x] * (radius + 1);
    for (let k = 1; k <= radius; k++) {
      sum += tmp[Math.min(k, h - 1) * w + x];
    }

    for (let y = 0; y < h; y++) {
      blur[y * w + x] = sum * invDiam;
      const outRow = Math.max(0, y - radius);
      const inRow = Math.min(h - 1, y + radius + 1);
      sum += tmp[inRow * w + x] - tmp[outRow * w + x];
    }

    if (x % 320 === 319) {
      await yieldToMain();
    }
  }

  // Apply luminance-only unsharp mask with coring threshold & soft halo clamp
  const amount = sharpen * 1.45;
  const threshold = 2.5;
  const maxDelta = 28 + sharpen * 24;
  const contrastFactor = 1 + clarity * 0.65;

  for (let i = 0, p = 0; i < total; i++, p += 4) {
    if (data[p + 3] === 0) continue;

    const origY = luma[i];
    let delta = 0;

    if (amount > 0) {
      const diff = origY - blur[i];
      const absDiff = Math.abs(diff);
      if (absDiff > threshold) {
        const effective = diff > 0 ? diff - threshold : diff + threshold;
        delta = effective * amount;
        if (delta > maxDelta) delta = maxDelta;
        else if (delta < -maxDelta) delta = -maxDelta;
      }
    }

    if (clarity > 0.005) {
      const centered = origY - 128;
      delta += centered * (contrastFactor - 1) * 0.55;
    }

    if (delta !== 0) {
      data[p] = clampByte(data[p] + delta);
      data[p + 1] = clampByte(data[p + 1] + delta);
      data[p + 2] = clampByte(data[p + 2] + delta);
    }

    if (i % 160000 === 159999) {
      await yieldToMain();
    }
  }
}

export async function upscaleImageToHD(
  file: File,
  options: UpscaleImageOptions,
  onProgress?: (label: string, percent: number) => void
): Promise<UpscaleImageResult> {
  const img = await loadImageFromFile(file);
  const origW = img.naturalWidth;
  const origH = img.naturalHeight;

  const { width: targetW, height: targetH, effectiveScale, wasCapped } =
    calculateTargetDimensions(origW, origH, options.scale);

  onProgress?.('Membaca piksel gambar asli...', 6);
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = origW;
  srcCanvas.height = origH;
  const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
  if (!srcCtx) {
    throw new Error('Canvas browser tidak tersedia.');
  }

  if (options.format === 'image/jpeg') {
    srcCtx.fillStyle = '#ffffff';
    srcCtx.fillRect(0, 0, origW, origH);
  }
  srcCtx.drawImage(img, 0, 0, origW, origH);
  const srcImageData = srcCtx.getImageData(0, 0, origW, origH);

  let hasAlpha = false;
  if (options.format !== 'image/jpeg') {
    const raw = srcImageData.data;
    for (let i = 3; i < raw.length; i += 4) {
      if (raw[i] < 255) {
        hasAlpha = true;
        break;
      }
    }
  }

  let workingData: Uint8ClampedArray = srcImageData.data;
  if (options.denoise > 0.01) {
    onProgress?.('Mengurangi noise & artefak kompresi...', 15);
    workingData = await applyEdgeAwareDenoise(workingData, origW, origH, options.denoise);
  }

  onProgress?.(`Memperbesar resolusi ke ${targetW}x${targetH} px...`, 28);
  const upscaled = await resampleLanczos3(
    workingData,
    origW,
    origH,
    targetW,
    targetH,
    hasAlpha,
    (pct) => onProgress?.(`Memperbesar resolusi (${targetW}x${targetH} px)...`, 28 + Math.round(pct * 0.48))
  );

  onProgress?.('Menajamkan detail gambar...', 80);
  const radius = effectiveScale >= 3 ? 2 : 1;
  await applyLuminanceEnhance(upscaled, targetW, targetH, options.sharpen, options.clarity, radius);

  onProgress?.('Menyimpan hasil gambar HD...', 94);
  const outCanvas = document.createElement('canvas');
  outCanvas.width = targetW;
  outCanvas.height = targetH;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) {
    throw new Error('Canvas browser tidak tersedia.');
  }

  const outImageData = new ImageData(upscaled as ImageDataArray, targetW, targetH);
  outCtx.putImageData(outImageData, 0, 0);

  const blob = await new Promise<Blob>((resolve, reject) => {
    outCanvas.toBlob(
      (b) => {
        if (!b) {
          reject(new Error('Gagal menyimpan gambar hasil scale up.'));
          return;
        }
        resolve(b);
      },
      options.format,
      options.format === 'image/png' ? undefined : options.quality
    );
  });

  onProgress?.('Selesai.', 100);
  const ext = getExtensionForMime(options.format);
  const scaleTag = `${effectiveScale}x`.replace('.', '_');

  let note: string | undefined;
  if (wasCapped) {
    note = `Resolusi dibatasi maksimal ${MAX_OUTPUT_DIMENSION} px di sisi terpanjang (16 MP) agar browser tetap ringan dan stabil.`;
  }

  return {
    blob,
    filename: `${stripExtension(file.name)}-hd-${scaleTag}.${ext}`,
    originalBytes: file.size,
    resultBytes: blob.size,
    originalWidth: origW,
    originalHeight: origH,
    width: targetW,
    height: targetH,
    effectiveScale,
    wasCapped,
    note,
  };
}

import { PDFDocument, PDFName, PDFPage, PDFRef, PDFString, degrees } from 'pdf-lib';
import { pdfjsLib } from './pdfWorker';
import { stripExtension } from './format';
import { ImageOutputFormat, getExtensionForMime, loadImageFromFile } from './imageEngine';

export interface CompressPdfOptions {
  mode: 'target' | 'lossless';
  minBytes: number;
  maxBytes: number;
}

export interface CompressPdfResult {
  blob: Blob;
  filename: string;
  originalBytes: number;
  resultBytes: number;
  pageCount: number;
  preservedLinks?: number;
  qualityUsed?: number;
  dpiUsed?: number;
  hitTarget: boolean;
  note?: string;
}

export interface ImageToPdfOptions {
  pageSize: 'a4' | 'letter' | 'fit';
  orientation: 'auto' | 'portrait' | 'landscape';
  marginPt: number;
}

export interface PdfToImageItem {
  pageNumber: number;
  blob: Blob;
  filename: string;
  previewUrl: string;
  width: number;
  height: number;
}

export interface PdfPageThumbnail {
  id: string;
  originalPageIndex: number; // 0-based
  pageNumber: number; // 1-based display
  rotation: number; // 0, 90, 180, 270
  thumbnailUrl: string;
}

function toPdfBlob(bytes: Uint8Array): Blob {
  return new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
}

async function renderPdfPageToCanvas(
  pdfDoc: pdfjsLib.PDFDocumentProxy,
  pageNumber: number,
  scale: number
): Promise<HTMLCanvasElement> {
  const page = await pdfDoc.getPage(pageNumber);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas browser tidak tersedia untuk merender PDF.');
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({ canvasContext: ctx, viewport }).promise;
  return canvas;
}

function canvasToBytes(
  canvas: HTMLCanvasElement,
  mime: ImageOutputFormat,
  quality: number
): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      async (blob) => {
        if (!blob) {
          reject(new Error('Gagal mengonversi halaman ke gambar.'));
          return;
        }
        const buf = await blob.arrayBuffer();
        resolve(new Uint8Array(buf));
      },
      mime,
      mime === 'image/png' ? undefined : quality
    );
  });
}

type ExtractedLink =
  | {
      kind: 'uri';
      rect: [number, number, number, number];
      url: string;
    }
  | {
      kind: 'goto';
      rect: [number, number, number, number];
      targetPageIndex: number;
    };

async function extractPageLinks(
  pdfDoc: pdfjsLib.PDFDocumentProxy,
  page: pdfjsLib.PDFPageProxy,
  baseViewport: pdfjsLib.PageViewport
): Promise<ExtractedLink[]> {
  const links: ExtractedLink[] = [];
  try {
    const annots = await page.getAnnotations();
    for (const annot of annots) {
      if (annot.subtype !== 'Link' || !Array.isArray(annot.rect) || annot.rect.length < 4) {
        continue;
      }

      const [vx1, vy1, vx2, vy2] = baseViewport.convertToViewportRectangle(annot.rect);
      const x1 = Math.min(vx1, vx2);
      const x2 = Math.max(vx1, vx2);
      const y1 = baseViewport.height - Math.max(vy1, vy2);
      const y2 = baseViewport.height - Math.min(vy1, vy2);
      if (x2 - x1 <= 0 || y2 - y1 <= 0) continue;

      const rect: [number, number, number, number] = [
        Number(x1.toFixed(2)),
        Number(y1.toFixed(2)),
        Number(x2.toFixed(2)),
        Number(y2.toFixed(2)),
      ];

      const rawUrl =
        typeof annot.url === 'string' && annot.url
          ? annot.url
          : typeof annot.unsafeUrl === 'string' && annot.unsafeUrl
            ? annot.unsafeUrl
            : null;

      if (rawUrl) {
        links.push({ kind: 'uri', rect, url: rawUrl });
        continue;
      }

      if (annot.dest) {
        try {
          const destArray =
            typeof annot.dest === 'string'
              ? await pdfDoc.getDestination(annot.dest)
              : annot.dest;
          if (Array.isArray(destArray) && destArray[0]) {
            const targetIdx = await pdfDoc.getPageIndex(destArray[0]);
            if (Number.isInteger(targetIdx) && targetIdx >= 0) {
              links.push({ kind: 'goto', rect, targetPageIndex: targetIdx });
            }
          }
        } catch {
          // Ignore unresolvable internal destination
        }
      }
    }
  } catch {
    // Ignore annotation read failure on malformed pages
  }
  return links;
}

async function buildCompressedPdfFromCanvases(
  canvases: { canvas: HTMLCanvasElement; widthPt: number; heightPt: number }[],
  jpegQuality: number,
  pageLinks: ExtractedLink[][]
): Promise<Uint8Array> {
  const outDoc = await PDFDocument.create();
  const outPages: PDFPage[] = [];

  for (const item of canvases) {
    const jpgBytes = await canvasToBytes(item.canvas, 'image/jpeg', jpegQuality);
    const embedded = await outDoc.embedJpg(jpgBytes);
    const page = outDoc.addPage([item.widthPt, item.heightPt]);
    page.drawImage(embedded, {
      x: 0,
      y: 0,
      width: item.widthPt,
      height: item.heightPt,
    });
    outPages.push(page);
  }

  for (let i = 0; i < outPages.length; i++) {
    const links = pageLinks[i];
    if (!links || links.length === 0) continue;

    const annotRefs: PDFRef[] = [];
    for (const link of links) {
      if (link.kind === 'uri') {
        const annotDict = outDoc.context.obj({
          Type: 'Annot',
          Subtype: 'Link',
          Rect: link.rect,
          Border: [0, 0, 0],
          A: {
            Type: 'Action',
            S: 'URI',
            URI: PDFString.of(link.url),
          },
        });
        annotRefs.push(outDoc.context.register(annotDict));
      } else if (link.kind === 'goto' && outPages[link.targetPageIndex]) {
        const annotDict = outDoc.context.obj({
          Type: 'Annot',
          Subtype: 'Link',
          Rect: link.rect,
          Border: [0, 0, 0],
          Dest: [outPages[link.targetPageIndex].ref, PDFName.of('Fit')],
        });
        annotRefs.push(outDoc.context.register(annotDict));
      }
    }

    if (annotRefs.length > 0) {
      outPages[i].node.set(PDFName.of('Annots'), outDoc.context.obj(annotRefs));
    }
  }

  return outDoc.save({ useObjectStreams: true });
}

export async function compressPdfToTarget(
  file: File,
  options: CompressPdfOptions,
  onProgress?: (label: string, percent: number) => void
): Promise<CompressPdfResult> {
  const arrayBuffer = await file.arrayBuffer();
  const baseName = stripExtension(file.name);

  if (options.mode === 'lossless') {
    onProgress?.('Mengoptimasi struktur PDF tanpa mengubah teks...', 40);
    const doc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
    doc.setTitle('');
    doc.setAuthor('');
    doc.setSubject('');
    doc.setKeywords([]);
    doc.setProducer('FileSohib');
    doc.setCreator('FileSohib');
    const saved = await doc.save({ useObjectStreams: true });
    onProgress?.('Selesai mengoptimasi PDF.', 100);

    const blob = toPdfBlob(saved);
    return {
      blob,
      filename: `${baseName}-optimasi.pdf`,
      originalBytes: file.size,
      resultBytes: blob.size,
      pageCount: doc.getPageCount(),
      hitTarget: true,
      note: 'Mode lossless menjaga teks tetap bisa diseleksi. Gunakan mode Target Ukuran jika butuh ukuran KB/MB spesifik.',
    };
  }

  const maxBytes = Math.max(20 * 1024, options.maxBytes);
  const minBytes = Math.min(Math.max(0, options.minBytes), maxBytes);

  onProgress?.('Membaca halaman PDF...', 8);
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer.slice(0) });
  const pdfDoc = await loadingTask.promise;
  const numPages = pdfDoc.numPages;

  // Extract all clickable link annotations once so they are preserved after raster compression
  const pageLinks: ExtractedLink[][] = [];
  let totalLinks = 0;
  for (let p = 1; p <= numPages; p++) {
    const page = await pdfDoc.getPage(p);
    const baseViewport = page.getViewport({ scale: 1 });
    const links = await extractPageLinks(pdfDoc, page, baseViewport);
    pageLinks.push(links);
    totalLinks += links.length;
  }

  // Estimate starting scale based on target bytes per page
  const bytesPerPage = maxBytes / Math.max(1, numPages);
  let candidateScales: number[];
  if (bytesPerPage > 260 * 1024) {
    candidateScales = [1.8, 1.4, 1.1, 0.85, 0.65];
  } else if (bytesPerPage > 110 * 1024) {
    candidateScales = [1.4, 1.1, 0.85, 0.65, 0.5];
  } else {
    candidateScales = [1.1, 0.85, 0.65, 0.5, 0.38];
  }

  let bestBytes: Uint8Array | null = null;
  let bestQuality = 0.7;
  let bestScale = candidateScales[0];

  for (let sIdx = 0; sIdx < candidateScales.length; sIdx++) {
    const scale = candidateScales[sIdx];
    const dpi = Math.round(scale * 72);
    onProgress?.(`Merender ${numPages} halaman pada ${dpi} DPI...`, Math.min(20 + sIdx * 16, 65));

    const renderedPages: { canvas: HTMLCanvasElement; widthPt: number; heightPt: number }[] = [];
    for (let p = 1; p <= numPages; p++) {
      const page = await pdfDoc.getPage(p);
      const baseViewport = page.getViewport({ scale: 1 });
      const canvas = await renderPdfPageToCanvas(pdfDoc, p, scale);
      renderedPages.push({
        canvas,
        widthPt: baseViewport.width,
        heightPt: baseViewport.height,
      });
    }

    // Test high quality first
    onProgress?.(`Menguji kualitas pada ${dpi} DPI...`, Math.min(68 + sIdx * 6, 86));
    const highBytes = await buildCompressedPdfFromCanvases(renderedPages, 0.88, pageLinks);
    if (highBytes.byteLength <= maxBytes) {
      bestBytes = highBytes;
      bestQuality = 0.88;
      bestScale = scale;
      break;
    }

    // Test low quality at this DPI
    const minQ = sIdx === candidateScales.length - 1 ? 0.14 : 0.28;
    const lowBytes = await buildCompressedPdfFromCanvases(renderedPages, minQ, pageLinks);
    if (lowBytes.byteLength > maxBytes) {
      bestBytes = lowBytes;
      bestQuality = minQ;
      bestScale = scale;
      continue;
    }

    // Binary search JPEG quality to land right below maxBytes (ideally inside [minBytes, maxBytes])
    let lo = minQ;
    let hi = 0.88;
    let chosenAtScale = lowBytes;
    let chosenQ = minQ;

    for (let iter = 0; iter < 6; iter++) {
      const mid = (lo + hi) / 2;
      onProgress?.(
        `Menyesuaikan kualitas (${Math.round(mid * 100)}%) agar pas target...`,
        82 + iter * 3
      );
      const candidate = await buildCompressedPdfFromCanvases(renderedPages, mid, pageLinks);
      if (candidate.byteLength <= maxBytes) {
        chosenAtScale = candidate;
        chosenQ = mid;
        lo = mid;
        if (candidate.byteLength >= Math.max(minBytes, maxBytes * 0.88)) {
          break;
        }
      } else {
        hi = mid;
      }
    }

    bestBytes = chosenAtScale;
    bestQuality = Number(chosenQ.toFixed(2));
    bestScale = scale;
    break;
  }

  await pdfDoc.destroy();

  if (!bestBytes) {
    throw new Error('Gagal mengompres PDF.');
  }

  onProgress?.('PDF berhasil dikompres.', 100);
  const blob = toPdfBlob(bestBytes);
  const hitTarget = blob.size <= maxBytes && blob.size >= minBytes;

  let note: string | undefined;
  if (blob.size > maxBytes) {
    note = 'Target sangat ketat untuk jumlah halaman ini; hasil sudah di ukuran terendah yang masih terbaca.';
  } else if (blob.size < minBytes) {
    note = 'Dokumen sudah lebih ringan dari batas minimum rentang pada kualitas tinggi.';
  }

  return {
    blob,
    filename: `${baseName}-kompres.pdf`,
    originalBytes: file.size,
    resultBytes: blob.size,
    pageCount: numPages,
    preservedLinks: totalLinks,
    qualityUsed: bestQuality,
    dpiUsed: Math.round(bestScale * 72),
    hitTarget,
    note,
  };
}

export async function imagesToPdf(
  files: File[],
  options: ImageToPdfOptions,
  onProgress?: (label: string, percent: number) => void
): Promise<Blob> {
  if (files.length === 0) {
    throw new Error('Pilih minimal satu gambar terlebih dahulu.');
  }

  const pdfDoc = await PDFDocument.create();
  const A4: [number, number] = [595.28, 841.89];
  const LETTER: [number, number] = [612, 792];

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    onProgress?.(`Menambahkan gambar ${i + 1} dari ${files.length}...`, Math.round(((i + 1) / files.length) * 90));

    const img = await loadImageFromFile(file);
    let embedded;

    if (file.type === 'image/jpeg') {
      const bytes = await file.arrayBuffer();
      embedded = await pdfDoc.embedJpg(bytes);
    } else if (file.type === 'image/png') {
      const bytes = await file.arrayBuffer();
      embedded = await pdfDoc.embedPng(bytes);
    } else {
      // Convert WebP or other browser-supported formats via canvas to JPEG/PNG
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas tidak tersedia.');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
      const jpgBytes = await canvasToBytes(canvas, 'image/jpeg', 0.92);
      embedded = await pdfDoc.embedJpg(jpgBytes);
    }

    const imgW = embedded.width;
    const imgH = embedded.height;

    if (options.pageSize === 'fit') {
      const page = pdfDoc.addPage([imgW + options.marginPt * 2, imgH + options.marginPt * 2]);
      page.drawImage(embedded, {
        x: options.marginPt,
        y: options.marginPt,
        width: imgW,
        height: imgH,
      });
    } else {
      const base = options.pageSize === 'letter' ? LETTER : A4;
      let pageW = base[0];
      let pageH = base[1];

      const shouldLandscape =
        options.orientation === 'landscape' ||
        (options.orientation === 'auto' && imgW > imgH);

      if (shouldLandscape) {
        pageW = base[1];
        pageH = base[0];
      }

      const page = pdfDoc.addPage([pageW, pageH]);
      const availW = Math.max(20, pageW - options.marginPt * 2);
      const availH = Math.max(20, pageH - options.marginPt * 2);
      const scale = Math.min(availW / imgW, availH / imgH);
      const drawW = imgW * scale;
      const drawH = imgH * scale;
      const x = (pageW - drawW) / 2;
      const y = (pageH - drawH) / 2;

      page.drawImage(embedded, { x, y, width: drawW, height: drawH });
    }
  }

  onProgress?.('Menyusun dokumen PDF...', 96);
  const saved = await pdfDoc.save({ useObjectStreams: true });
  onProgress?.('PDF siap diunduh.', 100);
  return toPdfBlob(saved);
}

export function parsePageRanges(input: string, maxPages: number): number[] {
  const cleaned = input.trim();
  if (!cleaned) {
    return Array.from({ length: maxPages }, (_, idx) => idx + 1);
  }

  const pages = new Set<number>();
  const parts = cleaned.split(',');

  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) continue;

    if (trimmed.includes('-')) {
      const [startStr, endStr] = trimmed.split('-').map((s) => s.trim());
      const start = Number(startStr);
      const end = Number(endStr);
      if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end < 1) {
        throw new Error(`Format rentang tidak valid: "${trimmed}". Contoh yang benar: 1-3, 5`);
      }
      const from = Math.min(start, end);
      const to = Math.min(Math.max(start, end), maxPages);
      for (let p = from; p <= to; p++) {
        pages.add(p);
      }
    } else {
      const num = Number(trimmed);
      if (!Number.isInteger(num) || num < 1) {
        throw new Error(`Nomor halaman tidak valid: "${trimmed}".`);
      }
      if (num <= maxPages) {
        pages.add(num);
      }
    }
  }

  const result = Array.from(pages).sort((a, b) => a - b);
  if (result.length === 0) {
    throw new Error(`Tidak ada halaman yang cocok dalam rentang 1 sampai ${maxPages}.`);
  }
  return result;
}

export async function pdfToImages(
  file: File,
  options: {
    format: ImageOutputFormat;
    quality: number;
    scale: number;
    pageRange: string;
  },
  onProgress?: (label: string, percent: number) => void
): Promise<{ items: PdfToImageItem[]; totalPages: number }> {
  const arrayBuffer = await file.arrayBuffer();
  const baseName = stripExtension(file.name);
  const ext = getExtensionForMime(options.format);

  const pdfDoc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const totalPages = pdfDoc.numPages;
  const selectedPages = parsePageRanges(options.pageRange, totalPages);

  const items: PdfToImageItem[] = [];
  for (let i = 0; i < selectedPages.length; i++) {
    const pageNum = selectedPages[i];
    onProgress?.(
      `Mengonversi halaman ${pageNum} (${i + 1}/${selectedPages.length})...`,
      Math.round(((i + 1) / selectedPages.length) * 100)
    );

    const canvas = await renderPdfPageToCanvas(pdfDoc, pageNum, options.scale);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Gagal menyimpan halaman sebagai gambar.'))),
        options.format,
        options.format === 'image/png' ? undefined : options.quality
      );
    });

    items.push({
      pageNumber: pageNum,
      blob,
      filename: `${baseName}-hal-${String(pageNum).padStart(2, '0')}.${ext}`,
      previewUrl: URL.createObjectURL(blob),
      width: canvas.width,
      height: canvas.height,
    });
  }

  await pdfDoc.destroy();
  return { items, totalPages };
}

export async function mergePdfs(
  files: File[],
  onProgress?: (label: string, percent: number) => void
): Promise<{ blob: Blob; totalPages: number }> {
  if (files.length < 2) {
    throw new Error('Pilih minimal 2 file PDF untuk digabungkan.');
  }

  const merged = await PDFDocument.create();
  for (let i = 0; i < files.length; i++) {
    onProgress?.(`Menggabungkan file ${i + 1} dari ${files.length}...`, Math.round(((i + 1) / files.length) * 90));
    const buf = await files[i].arrayBuffer();
    const src = await PDFDocument.load(buf, { ignoreEncryption: true });
    const copied = await merged.copyPages(src, src.getPageIndices());
    copied.forEach((p) => merged.addPage(p));
  }

  const saved = await merged.save({ useObjectStreams: true });
  onProgress?.('PDF berhasil digabungkan.', 100);
  return {
    blob: toPdfBlob(saved),
    totalPages: merged.getPageCount(),
  };
}

export async function mergeSelectedPages(
  filesById: Map<string, File>,
  pages: { fileId: string; originalPageIndex: number; rotation: number }[]
): Promise<{ blob: Blob; totalPages: number }> {
  if (pages.length === 0) {
    throw new Error('Sisakan minimal 1 halaman untuk digabungkan.');
  }

  const loadedDocs = new Map<string, PDFDocument>();
  const merged = await PDFDocument.create();

  for (const item of pages) {
    let srcDoc = loadedDocs.get(item.fileId);
    if (!srcDoc) {
      const file = filesById.get(item.fileId);
      if (!file) continue;
      const buf = await file.arrayBuffer();
      srcDoc = await PDFDocument.load(buf, { ignoreEncryption: true });
      loadedDocs.set(item.fileId, srcDoc);
    }

    const [copied] = await merged.copyPages(srcDoc, [item.originalPageIndex]);
    if (item.rotation % 360 !== 0) {
      const currentAngle = copied.getRotation().angle;
      copied.setRotation(degrees((currentAngle + item.rotation) % 360));
    }
    merged.addPage(copied);
  }

  const saved = await merged.save({ useObjectStreams: true });
  return {
    blob: toPdfBlob(saved),
    totalPages: merged.getPageCount(),
  };
}

export async function splitPdf(
  file: File,
  rangeInput: string,
  splitMode: 'extract-one' | 'each-page'
): Promise<{ name: string; blob: Blob; pageCount: number }[]> {
  const buf = await file.arrayBuffer();
  const baseName = stripExtension(file.name);
  const src = await PDFDocument.load(buf, { ignoreEncryption: true });
  const totalPages = src.getPageCount();
  const pageNumbers = parsePageRanges(rangeInput, totalPages);

  if (splitMode === 'extract-one') {
    const out = await PDFDocument.create();
    const indices = pageNumbers.map((p) => p - 1);
    const copied = await out.copyPages(src, indices);
    copied.forEach((p) => out.addPage(p));
    const saved = await out.save({ useObjectStreams: true });
    return [
      {
        name: `${baseName}-ekstrak.pdf`,
        blob: toPdfBlob(saved),
        pageCount: pageNumbers.length,
      },
    ];
  }

  const results: { name: string; blob: Blob; pageCount: number }[] = [];
  for (const pageNum of pageNumbers) {
    const out = await PDFDocument.create();
    const [copied] = await out.copyPages(src, [pageNum - 1]);
    out.addPage(copied);
    const saved = await out.save({ useObjectStreams: true });
    results.push({
      name: `${baseName}-hal-${String(pageNum).padStart(2, '0')}.pdf`,
      blob: toPdfBlob(saved),
      pageCount: 1,
    });
  }
  return results;
}

export function formatPagesToRange(pages: number[]): string {
  const sorted = Array.from(new Set(pages)).sort((a, b) => a - b);
  if (sorted.length === 0) return '';
  const ranges: string[] = [];
  let start = sorted[0];
  let prev = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === prev + 1) {
      prev = sorted[i];
    } else {
      ranges.push(start === prev ? `${start}` : `${start}-${prev}`);
      start = sorted[i];
      prev = sorted[i];
    }
  }
  ranges.push(start === prev ? `${start}` : `${start}-${prev}`);
  return ranges.join(', ');
}

export async function loadPdfFirstPagePreview(
  file: File
): Promise<{ thumbnailUrl: string; pageCount: number }> {
  const buf = await file.arrayBuffer();
  const pdfDoc = await pdfjsLib.getDocument({ data: buf }).promise;
  const pageCount = pdfDoc.numPages;
  const canvas = await renderPdfPageToCanvas(pdfDoc, 1, 0.32);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Gagal membuat pratinjau halaman.'))),
      'image/jpeg',
      0.72
    );
  });
  await pdfDoc.destroy();
  return { thumbnailUrl: URL.createObjectURL(blob), pageCount };
}

export async function loadPdfThumbnails(
  file: File,
  onProgress?: (label: string, percent: number) => void,
  scale = 0.32
): Promise<PdfPageThumbnail[]> {
  const buf = await file.arrayBuffer();
  const pdfDoc = await pdfjsLib.getDocument({ data: buf }).promise;
  const total = pdfDoc.numPages;
  const thumbs: PdfPageThumbnail[] = [];

  for (let p = 1; p <= total; p++) {
    onProgress?.(`Memuat pratinjau halaman ${p}/${total}...`, Math.round((p / total) * 100));
    const canvas = await renderPdfPageToCanvas(pdfDoc, p, scale);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Gagal membuat thumbnail.'))),
        'image/jpeg',
        0.72
      );
    });
    thumbs.push({
      id: `page-${p}-${crypto.randomUUID()}`,
      originalPageIndex: p - 1,
      pageNumber: p,
      rotation: 0,
      thumbnailUrl: URL.createObjectURL(blob),
    });
  }

  await pdfDoc.destroy();
  return thumbs;
}

export async function organizePdf(
  file: File,
  pages: { originalPageIndex: number; rotation: number }[]
): Promise<Blob> {
  if (pages.length === 0) {
    throw new Error('Sisakan minimal 1 halaman untuk disimpan.');
  }

  const buf = await file.arrayBuffer();
  const src = await PDFDocument.load(buf, { ignoreEncryption: true });
  const out = await PDFDocument.create();

  for (const item of pages) {
    const [copied] = await out.copyPages(src, [item.originalPageIndex]);
    const currentAngle = copied.getRotation().angle;
    copied.setRotation(degrees((currentAngle + item.rotation) % 360));
    out.addPage(copied);
  }

  const saved = await out.save({ useObjectStreams: true });
  return toPdfBlob(saved);
}

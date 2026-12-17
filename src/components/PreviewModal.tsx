import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  MoveHorizontal,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { pdfjsLib } from '../lib/pdfWorker';
import { formatBytes } from '../lib/format';

export type PreviewModalData =
  | {
      kind: 'image';
      title: string;
      afterUrl: string;
      beforeUrl?: string;
      originalBytes?: number;
      resultBytes?: number;
      dimensionsLabel?: string;
      defaultCompareMode?: 'slider' | 'after' | 'before';
      afterLabel?: string;
      beforeLabel?: string;
    }
  | {
      kind: 'pdf';
      title: string;
      blob: Blob;
      subtitle?: string;
    };

interface PreviewModalProps {
  data: PreviewModalData | null;
  onClose: () => void;
}

export function PreviewModal({ data, onClose }: PreviewModalProps) {
  const [compareMode, setCompareMode] = useState<'slider' | 'after' | 'before'>('after');
  const [splitPct, setSplitPct] = useState(50);
  const [zoomed, setZoomed] = useState(false);
  const [pdfPage, setPdfPage] = useState(1);
  const [pdfTotalPages, setPdfTotalPages] = useState(0);
  const [pdfRendering, setPdfRendering] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);

  useEffect(() => {
    if (data?.kind === 'image') {
      setCompareMode(data.beforeUrl ? (data.defaultCompareMode ?? 'after') : 'after');
    } else {
      setCompareMode('after');
    }
    setSplitPct(50);
    setZoomed(false);
    setPdfPage(1);
    setPdfTotalPages(0);
    setPdfError(null);
  }, [data]);

  useEffect(() => {
    if (!data) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [data, onClose]);

  useEffect(() => {
    if (!data || data.kind !== 'pdf') return;
    let cancelled = false;

    const loadDoc = async () => {
      setPdfRendering(true);
      setPdfError(null);
      try {
        const buf = await data.blob.arrayBuffer();
        const doc = await pdfjsLib.getDocument({ data: buf }).promise;
        if (cancelled) {
          await doc.destroy();
          return;
        }
        pdfDocRef.current = doc;
        setPdfTotalPages(doc.numPages);
        setPdfPage(1);
      } catch {
        if (!cancelled) setPdfError('Gagal memuat pratinjau PDF.');
      } finally {
        if (!cancelled) setPdfRendering(false);
      }
    };

    loadDoc();

    return () => {
      cancelled = true;
      if (pdfDocRef.current) {
        pdfDocRef.current.destroy();
        pdfDocRef.current = null;
      }
    };
  }, [data]);

  useEffect(() => {
    if (!data || data.kind !== 'pdf' || !pdfDocRef.current || pdfTotalPages === 0) return;
    let cancelled = false;

    const renderPage = async () => {
      const doc = pdfDocRef.current;
      const canvas = canvasRef.current;
      if (!doc || !canvas) return;
      setPdfRendering(true);
      try {
        const page = await doc.getPage(pdfPage);
        if (cancelled) return;
        const viewport = page.getViewport({ scale: 1.4 });
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport }).promise;
      } catch {
        if (!cancelled) setPdfError('Gagal merender halaman PDF.');
      } finally {
        if (!cancelled) setPdfRendering(false);
      }
    };

    renderPage();
    return () => {
      cancelled = true;
    };
  }, [data, pdfPage, pdfTotalPages]);

  if (!data) return null;

  const afterText = data.kind === 'image' ? (data.afterLabel ?? 'Sesudah') : 'Sesudah';
  const beforeText = data.kind === 'image' ? (data.beforeLabel ?? 'Asli') : 'Asli';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Pratinjau ${data.title}`}
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/75 p-0 backdrop-blur-xs sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-[28px] bg-white shadow-2xl sm:rounded-[28px] dark:bg-[#101622]"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:px-6 dark:border-slate-800">
          <div className="min-w-0 flex-1">
            <p
              title={data.title}
              className="truncate text-sm font-bold text-slate-950 dark:text-white"
            >
              {data.title}
            </p>
            {data.kind === 'image' && data.dimensionsLabel && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {data.dimensionsLabel}
              </p>
            )}
            {data.kind === 'pdf' && data.subtitle && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{data.subtitle}</p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {data.kind === 'image' && (
              <button
                type="button"
                onClick={() => setZoomed((z) => !z)}
                aria-label={zoomed ? 'Perkecil tampilan' : 'Perbesar detail'}
                className="inline-flex h-11 items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {zoomed ? <ZoomOut className="h-4 w-4" /> : <ZoomIn className="h-4 w-4" />}
                <span className="hidden sm:inline">{zoomed ? 'Pas' : 'Zoom'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Before / After Switcher for Image Comparison */}
        {data.kind === 'image' && data.beforeUrl && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-4 py-2.5 sm:px-6 dark:border-slate-800 dark:bg-slate-900/60">
            <div className="grid w-full grid-cols-3 rounded-full bg-slate-200/70 p-1 sm:inline-flex sm:w-auto dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setCompareMode('slider')}
                className={`min-h-[38px] rounded-full px-3 text-xs font-bold transition-colors sm:px-4 ${
                  compareMode === 'slider'
                    ? 'bg-[#2B82F6] text-white'
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                Geser
              </button>
              <button
                type="button"
                onClick={() => setCompareMode('after')}
                className={`min-h-[38px] rounded-full px-3 text-xs font-bold transition-colors sm:px-4 ${
                  compareMode === 'after'
                    ? 'bg-[#2B82F6] text-white'
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                {afterText}
                {data.resultBytes ? (
                  <span className="hidden sm:inline"> ({formatBytes(data.resultBytes)})</span>
                ) : null}
              </button>
              <button
                type="button"
                onClick={() => setCompareMode('before')}
                className={`min-h-[38px] rounded-full px-3 text-xs font-bold transition-colors sm:px-4 ${
                  compareMode === 'before'
                    ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950'
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                {beforeText}
                {data.originalBytes ? (
                  <span className="hidden sm:inline"> ({formatBytes(data.originalBytes)})</span>
                ) : null}
              </button>
            </div>
          </div>
        )}

        {/* Modal Body */}
        <div
          className={`flex flex-1 overflow-auto bg-slate-100 p-3 sm:p-5 dark:bg-slate-950/60 ${
            zoomed ? 'items-start justify-start' : 'items-center justify-center'
          }`}
        >
          {data.kind === 'image' ? (
            compareMode === 'slider' && data.beforeUrl ? (
              <div
                className={`relative select-none overflow-hidden rounded-xl bg-white shadow-sm dark:bg-slate-900 ${
                  zoomed ? 'w-[180%] max-w-none shrink-0 sm:w-[150%]' : 'max-w-full'
                }`}
              >
                {/* Base layer: After (HD / Result) */}
                <img
                  src={data.afterUrl}
                  alt={`${data.title} (${afterText})`}
                  draggable={false}
                  className={
                    zoomed
                      ? 'block h-auto w-full object-contain'
                      : 'block max-h-[62dvh] max-w-full object-contain'
                  }
                />

                {/* Top clipped layer: Before (Original) */}
                <img
                  src={data.beforeUrl}
                  alt={`${data.title} (${beforeText})`}
                  draggable={false}
                  style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
                  className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                />

                {/* Corner labels */}
                <span className="pointer-events-none absolute left-2.5 top-2.5 rounded-full bg-slate-950/75 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur-xs">
                  {beforeText}
                </span>
                <span className="pointer-events-none absolute right-2.5 top-2.5 rounded-full bg-[#2B82F6]/90 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur-xs">
                  {afterText}
                </span>

                {/* Vertical divider & grip handle */}
                <div
                  aria-hidden="true"
                  style={{ left: `${splitPct}%` }}
                  className="pointer-events-none absolute inset-y-0 -ml-px w-0.5 bg-white shadow-[0_0_8px_rgba(0,0,0,0.45)]"
                >
                  <span className="absolute left-1/2 top-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-[#2B82F6] text-white shadow-lg">
                    <MoveHorizontal className="h-4 w-4" />
                  </span>
                </div>

                {/* Accessible range slider spanning full image for effortless drag & keyboard control */}
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={splitPct}
                  onChange={(e) => setSplitPct(Number(e.target.value))}
                  aria-label={`Geser perbandingan ${beforeText} dan ${afterText}`}
                  className="absolute inset-0 h-full w-full cursor-ew-resize touch-none opacity-0"
                />
              </div>
            ) : (
              <img
                src={compareMode === 'before' && data.beforeUrl ? data.beforeUrl : data.afterUrl}
                alt={data.title}
                className={
                  zoomed
                    ? 'block h-auto w-[180%] max-w-none shrink-0 rounded-xl shadow-sm sm:w-[150%]'
                    : 'max-h-[65dvh] max-w-full rounded-xl object-contain shadow-sm'
                }
              />
            )
          ) : pdfError ? (
            <p className="text-sm font-semibold text-red-600 dark:text-red-400">{pdfError}</p>
          ) : (
            <div className="relative flex w-full flex-col items-center">
              {pdfRendering && (
                <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 shadow-xs dark:bg-slate-800 dark:text-slate-200">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2B82F6]" />
                  <span>Merender halaman {pdfPage}...</span>
                </div>
              )}
              <canvas
                ref={canvasRef}
                className="max-h-[62dvh] max-w-full rounded-xl bg-white shadow-md"
              />
            </div>
          )}
        </div>

        {/* PDF Page Navigation Footer */}
        {data.kind === 'pdf' && pdfTotalPages > 1 && (
          <div className="flex items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 sm:px-6 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setPdfPage((p) => Math.max(1, p - 1))}
              disabled={pdfPage <= 1 || pdfRendering}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 text-xs font-bold text-slate-800 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Sebelumnya</span>
            </button>
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Hal. {pdfPage} / {pdfTotalPages}
            </span>
            <button
              type="button"
              onClick={() => setPdfPage((p) => Math.min(pdfTotalPages, p + 1))}
              disabled={pdfPage >= pdfTotalPages || pdfRendering}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 text-xs font-bold text-slate-800 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <span>Berikutnya</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

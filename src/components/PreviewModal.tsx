import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Loader2, X } from 'lucide-react';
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
  const [compareMode, setCompareMode] = useState<'after' | 'before'>('after');
  const [pdfPage, setPdfPage] = useState(1);
  const [pdfTotalPages, setPdfTotalPages] = useState(0);
  const [pdfRendering, setPdfRendering] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);

  useEffect(() => {
    setCompareMode('after');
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

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Before / After Switcher for Image Comparison */}
        {data.kind === 'image' && data.beforeUrl && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-4 py-2.5 sm:px-6 dark:border-slate-800 dark:bg-slate-900/60">
            <div className="grid w-full grid-cols-2 rounded-full bg-slate-200/70 p-1 sm:inline-flex sm:w-auto dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setCompareMode('after')}
                className={`min-h-[38px] rounded-full px-4 text-xs font-bold transition-colors ${
                  compareMode === 'after'
                    ? 'bg-[#2B82F6] text-white'
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                Sesudah {data.resultBytes ? `(${formatBytes(data.resultBytes)})` : ''}
              </button>
              <button
                type="button"
                onClick={() => setCompareMode('before')}
                className={`min-h-[38px] rounded-full px-4 text-xs font-bold transition-colors ${
                  compareMode === 'before'
                    ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950'
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                Asli {data.originalBytes ? `(${formatBytes(data.originalBytes)})` : ''}
              </button>
            </div>
          </div>
        )}

        {/* Modal Body */}
        <div className="flex flex-1 items-center justify-center overflow-auto bg-slate-100 p-3 sm:p-5 dark:bg-slate-950/60">
          {data.kind === 'image' ? (
            <img
              src={compareMode === 'before' && data.beforeUrl ? data.beforeUrl : data.afterUrl}
              alt={data.title}
              className="max-h-[65dvh] max-w-full rounded-xl object-contain shadow-sm"
            />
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

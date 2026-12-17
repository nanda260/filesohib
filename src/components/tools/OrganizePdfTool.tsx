import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Copy,
  Download,
  FileText,
  GripVertical,
  Loader2,
  RotateCcw,
  RotateCw,
  Trash2,
} from 'lucide-react';
import { DropZone } from '../DropZone';
import { loadPdfThumbnails, organizePdf, PdfPageThumbnail } from '../../lib/pdfEngine';
import { downloadBlob, formatBytes, stripExtension } from '../../lib/format';

interface FloatingDragState {
  page: PdfPageThumbnail;
  index: number;
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
  x: number;
  y: number;
}

export function OrganizePdfTool() {
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState<PdfPageThumbnail[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [progressLabel, setProgressLabel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [dragState, setDragState] = useState<FloatingDragState | null>(null);

  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const dragIndexRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      pages.forEach((p) => URL.revokeObjectURL(p.thumbnailUrl));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const clearPages = () => {
    pages.forEach((p) => URL.revokeObjectURL(p.thumbnailUrl));
    setPages([]);
  };

  const handleSelect = async (files: File[]) => {
    const picked = files[0];
    if (!picked) return;
    if (picked.type !== 'application/pdf' && !picked.name.toLowerCase().endsWith('.pdf')) {
      setError('File harus berformat PDF (.pdf).');
      return;
    }
    clearPages();
    setFile(picked);
    setError(null);
    setLoading(true);
    try {
      const thumbs = await loadPdfThumbnails(picked, (label) => setProgressLabel(label));
      setPages(thumbs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat halaman PDF.');
    } finally {
      setLoading(false);
    }
  };

  const rotatePage = (id: string) => {
    setPages((prev) =>
      prev.map((p) => (p.id === id ? { ...p, rotation: (p.rotation + 90) % 360 } : p))
    );
  };

  const duplicatePage = (index: number) => {
    setPages((prev) => {
      const target = prev[index];
      if (!target) return prev;
      const copy: PdfPageThumbnail = {
        ...target,
        id: `dup-${target.pageNumber}-${crypto.randomUUID()}`,
      };
      const next = [...prev];
      next.splice(index + 1, 0, copy);
      return next;
    });
  };

  const removePage = (id: string) => {
    setPages((prev) => prev.filter((p) => p.id !== id));
  };

  const movePage = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= pages.length || fromIndex === toIndex) return;
    setPages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  // Smooth pointer-driven floating card drag & live reorder
  const handleCardPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    page: PdfPageThumbnail,
    index: number
  ) => {
    // Only primary mouse button or touch; ignore clicks on interactive buttons
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button')) return;
    // On touch devices, require dragging from the grip handle so normal swipes scroll the page
    if (e.pointerType === 'touch' && !(e.target as HTMLElement).closest('[data-drag-handle]')) {
      return;
    }

    const el = cardRefs.current.get(page.id);
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const offsetX = startX - rect.left;
    const offsetY = startY - rect.top;
    let activated = false;

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;

      if (!activated) {
        if (Math.hypot(dx, dy) < 6) return;
        activated = true;
        dragIndexRef.current = index;
        document.body.style.userSelect = 'none';
      }

      moveEvent.preventDefault();

      // Update floating card position to follow cursor smoothly
      const currentX = moveEvent.clientX - offsetX;
      const currentY = moveEvent.clientY - offsetY;

      // Hit-test other cards for live reordering
      let targetIdx: number | null = null;
      const entries = Array.from(cardRefs.current.entries());
      for (const [id, node] of entries) {
        if (id === page.id) continue;
        const r = node.getBoundingClientRect();
        if (
          moveEvent.clientX >= r.left &&
          moveEvent.clientX <= r.right &&
          moveEvent.clientY >= r.top &&
          moveEvent.clientY <= r.bottom
        ) {
          const domIdx = Number(node.dataset.index);
          if (Number.isInteger(domIdx)) {
            targetIdx = domIdx;
          }
          break;
        }
      }

      if (targetIdx !== null && dragIndexRef.current !== null && targetIdx !== dragIndexRef.current) {
        const from = dragIndexRef.current;
        const to = targetIdx;
        dragIndexRef.current = to;
        setPages((prev) => {
          const next = [...prev];
          const [moved] = next.splice(from, 1);
          if (!moved) return prev;
          next.splice(to, 0, moved);
          return next;
        });
      }

      setDragState({
        page,
        index: dragIndexRef.current ?? index,
        width: rect.width,
        height: rect.height,
        offsetX,
        offsetY,
        x: currentX,
        y: currentY,
      });
    };

    const handlePointerUp = () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      document.body.style.userSelect = '';
      dragIndexRef.current = null;
      setDragState(null);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: false });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
  };

  const handleSave = async () => {
    if (!file || pages.length === 0) return;
    setSaving(true);
    setError(null);
    try {
      const blob = await organizePdf(
        file,
        pages.map((p) => ({ originalPageIndex: p.originalPageIndex, rotation: p.rotation }))
      );
      downloadBlob(blob, `${stripExtension(file.name)}-diatur.pdf`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan PDF.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {!file ? (
        <DropZone
          accept="application/pdf,.pdf"
          title="Tarik file PDF ke sini untuk mengatur halamannya"
          subtitle="Putar halaman yang miring, hapus halaman kosong, duplikat, atau geser urutan dengan drag & drop."
          onFiles={handleSelect}
        />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700/80 dark:bg-slate-900/60">
            <div className="flex min-w-0 flex-1 items-center gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <FileText className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p
                  title={file.name}
                  className="truncate text-sm font-bold text-slate-950 dark:text-white"
                >
                  {file.name}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {pages.length} halaman aktif ({formatBytes(file.size)}). Tahan &amp; geser kartu
                  untuk mengubah urutan.
                </p>
              </div>
            </div>

            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <button
                type="button"
                onClick={() => {
                  clearPages();
                  setFile(null);
                  setError(null);
                }}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 text-xs font-bold text-slate-800 shadow-2xs transition-colors hover:border-slate-400 hover:bg-slate-50 sm:flex-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Ganti File
              </button>

              <button
                type="button"
                onClick={handleSave}
                disabled={saving || loading || pages.length === 0}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-[#2B82F6] px-6 text-xs font-bold text-white hover:bg-blue-600 disabled:opacity-50 sm:flex-none"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Menyimpan...</span>
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4" />
                    <span>Simpan &amp; Unduh PDF</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {loading && (
            <div className="flex items-center gap-3 rounded-2xl border border-blue-100 bg-blue-50/60 p-4 text-sm font-semibold text-blue-800 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{progressLabel || 'Memuat pratinjau halaman...'}</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{error}</p>
            </div>
          )}

          {!loading && pages.length === 0 && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center dark:border-slate-800 dark:bg-slate-900/40">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Semua halaman telah dihapus. Pilih file ulang untuk memulai dari awal.
              </p>
            </div>
          )}

          {pages.length > 0 && (
            <div className="grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
              {pages.map((page, idx) => {
                const isDraggingThis = dragState?.page.id === page.id;

                return (
                  <div
                    key={page.id}
                    ref={(node) => {
                      if (node) {
                        cardRefs.current.set(page.id, node);
                      } else {
                        cardRefs.current.delete(page.id);
                      }
                    }}
                    data-index={idx}
                    onPointerDown={(e) => handleCardPointerDown(e, page, idx)}
                    className={`flex select-none flex-col rounded-2xl border p-3 transition-all duration-150 ${
                      isDraggingThis
                        ? 'border-2 border-dashed border-[#2B82F6] bg-blue-50/50 dark:bg-blue-950/25'
                        : 'cursor-grab border-slate-200 bg-white hover:border-[#2B82F6]/60 hover:shadow-sm active:cursor-grabbing dark:border-slate-700/80 dark:bg-slate-900/60'
                    }`}
                  >
                    <div className={isDraggingThis ? 'opacity-20' : ''}>
                      <div className="mb-2 flex items-center justify-between gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                        <span
                          data-drag-handle
                          className="inline-flex shrink-0 touch-none items-center gap-1 whitespace-nowrap py-0.5"
                        >
                          <GripVertical className="h-4 w-4 text-slate-400" />
                          <span>Hal. {idx + 1}</span>
                        </span>
                        <span className="shrink-0 whitespace-nowrap text-[11px] font-medium text-slate-400">
                          Asli #{page.pageNumber}
                        </span>
                      </div>

                      <div className="flex aspect-[3/4] items-center justify-center overflow-hidden rounded-xl bg-slate-100 p-2 dark:bg-slate-800">
                        <img
                          src={page.thumbnailUrl}
                          alt={`Halaman ${idx + 1}`}
                          draggable={false}
                          style={{ transform: `rotate(${page.rotation}deg)` }}
                          className="pointer-events-none max-h-full max-w-full object-contain transition-transform duration-200"
                        />
                      </div>

                      <div className="mt-2.5 grid grid-cols-3 gap-1.5 sm:mt-3 sm:flex sm:items-center sm:justify-between">
                        <button
                          type="button"
                          onClick={() => movePage(idx, idx - 1)}
                          disabled={idx === 0}
                          aria-label="Geser ke kiri"
                          className="flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 disabled:opacity-35 sm:h-9 sm:w-9 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <ArrowLeft className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => rotatePage(page.id)}
                          aria-label="Putar 90 derajat"
                          title="Putar 90°"
                          className="flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-[#2B82F6] sm:h-9 sm:w-9 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <RotateCw className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => movePage(idx, idx + 1)}
                          disabled={idx === pages.length - 1}
                          aria-label="Geser ke kanan"
                          className="flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 disabled:opacity-35 sm:order-5 sm:h-9 sm:w-9 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <ArrowRight className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => duplicatePage(idx)}
                          aria-label="Duplikat halaman"
                          title="Duplikat"
                          className="col-span-1 flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 disabled:opacity-35 sm:order-3 sm:h-9 sm:w-9 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <Copy className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removePage(page.id)}
                          aria-label="Hapus halaman"
                          title="Hapus"
                          className="col-span-2 flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 sm:order-4 sm:col-span-1 sm:h-9 sm:w-9 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        >
                          <Trash2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Floating Dragged Card Following Cursor Smoothly */}
          {dragState && (
            <div
              aria-hidden="true"
              style={{
                width: dragState.width,
                height: dragState.height,
                transform: `translate3d(${dragState.x}px, ${dragState.y}px, 0) scale(1.04) rotate(1.5deg)`,
              }}
              className="pointer-events-none fixed left-0 top-0 z-50 flex flex-col rounded-2xl border-2 border-[#2B82F6] bg-white p-3 shadow-2xl will-change-transform dark:bg-slate-900"
            >
              <div className="mb-2 flex items-center justify-between text-xs font-bold text-[#2B82F6]">
                <span className="inline-flex items-center gap-1">
                  <GripVertical className="h-3.5 w-3.5" />
                  <span>Hal. {dragState.index + 1}</span>
                </span>
                <span className="text-[11px] font-medium text-slate-400">
                  Asli #{dragState.page.pageNumber}
                </span>
              </div>
              <div className="flex flex-1 items-center justify-center overflow-hidden rounded-xl bg-slate-100 p-2 dark:bg-slate-800">
                <img
                  src={dragState.page.thumbnailUrl}
                  alt=""
                  style={{ transform: `rotate(${dragState.page.rotation}deg)` }}
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

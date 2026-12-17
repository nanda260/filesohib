import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  FileText,
  GripVertical,
  Loader2,
  RotateCcw,
  RotateCw,
  Trash2,
} from 'lucide-react';
import { DropZone } from '../DropZone';
import {
  formatPagesToRange,
  loadPdfThumbnails,
  mergeSelectedPages,
  parsePageRanges,
  PdfPageThumbnail,
  splitPdf,
} from '../../lib/pdfEngine';
import { downloadAsZip, downloadBlob, formatBytes, stripExtension } from '../../lib/format';
import { PDFDocument } from 'pdf-lib';

interface MergeFileItem {
  id: string;
  file: File;
  pageCount: number;
}

interface MergePageItem {
  id: string;
  fileId: string;
  fileName: string;
  originalPageIndex: number;
  pageNumber: number;
  rotation: number;
  thumbnailUrl: string;
}

interface FloatingDragState {
  page: MergePageItem;
  index: number;
  width: number;
  height: number;
  x: number;
  y: number;
}

export function MergeSplitPdfTool() {
  const [tab, setTab] = useState<'merge' | 'split'>('merge');

  // Merge state (files + per-page thumbnails & interactive ordering)
  const [mergeFiles, setMergeFiles] = useState<MergeFileItem[]>([]);
  const [mergePages, setMergePages] = useState<MergePageItem[]>([]);
  const [loadingThumbs, setLoadingThumbs] = useState(false);
  const [thumbProgress, setThumbProgress] = useState('');
  const [mergeFilename, setMergeFilename] = useState('filesohib-gabung.pdf');
  const [mergeLoading, setMergeLoading] = useState(false);
  const [mergeResult, setMergeResult] = useState<{ blob: Blob; totalPages: number } | null>(null);
  const [mergeError, setMergeError] = useState<string | null>(null);
  const [dragState, setDragState] = useState<FloatingDragState | null>(null);

  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const dragIndexRef = useRef<number | null>(null);

  // Split state
  const [splitFile, setSplitFile] = useState<File | null>(null);
  const [splitTotalPages, setSplitTotalPages] = useState<number>(0);
  const [splitThumbs, setSplitThumbs] = useState<PdfPageThumbnail[]>([]);
  const [splitLoadingThumbs, setSplitLoadingThumbs] = useState(false);
  const [rangeInput, setRangeInput] = useState('');
  const [splitMode, setSplitMode] = useState<'extract-one' | 'each-page'>('extract-one');
  const [splitLoading, setSplitLoading] = useState(false);
  const [splitResults, setSplitResults] = useState<{ name: string; blob: Blob; pageCount: number }[]>([]);
  const [splitError, setSplitError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      mergePages.forEach((p) => URL.revokeObjectURL(p.thumbnailUrl));
      splitThumbs.forEach((p) => URL.revokeObjectURL(p.thumbnailUrl));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addMergeFiles = async (files: File[]) => {
    const valid = files.filter(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    );
    if (valid.length === 0) {
      setMergeError('Pilih file berformat PDF.');
      return;
    }

    setMergeError(null);
    setMergeResult(null);
    setLoadingThumbs(true);

    try {
      const addedFiles: MergeFileItem[] = [];
      const addedPages: MergePageItem[] = [];

      for (let i = 0; i < valid.length; i++) {
        const file = valid[i];
        const fileId = `${file.name}-${crypto.randomUUID()}`;
        const thumbs = await loadPdfThumbnails(file, (label) =>
          setThumbProgress(`${file.name}: ${label}`)
        );
        addedFiles.push({ id: fileId, file, pageCount: thumbs.length });
        for (const t of thumbs) {
          addedPages.push({
            id: `${fileId}-p${t.pageNumber}-${crypto.randomUUID()}`,
            fileId,
            fileName: file.name,
            originalPageIndex: t.originalPageIndex,
            pageNumber: t.pageNumber,
            rotation: 0,
            thumbnailUrl: t.thumbnailUrl,
          });
        }
      }

      setMergeFiles((prev) => [...prev, ...addedFiles]);
      setMergePages((prev) => [...prev, ...addedPages]);
    } catch (err) {
      setMergeError(err instanceof Error ? err.message : 'Gagal memuat pratinjau halaman PDF.');
    } finally {
      setLoadingThumbs(false);
      setThumbProgress('');
    }
  };

  const removeMergeFile = (fileId: string) => {
    setMergeResult(null);
    setMergeFiles((prev) => prev.filter((f) => f.id !== fileId));
    setMergePages((prev) => {
      prev
        .filter((p) => p.fileId === fileId)
        .forEach((p) => URL.revokeObjectURL(p.thumbnailUrl));
      return prev.filter((p) => p.fileId !== fileId);
    });
  };

  const clearAllMerge = () => {
    mergePages.forEach((p) => URL.revokeObjectURL(p.thumbnailUrl));
    setMergeFiles([]);
    setMergePages([]);
    setMergeResult(null);
    setMergeError(null);
  };

  const moveMergePage = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= mergePages.length || fromIndex === toIndex) return;
    setMergeResult(null);
    setMergePages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  const rotateMergePage = (id: string) => {
    setMergeResult(null);
    setMergePages((prev) =>
      prev.map((p) => (p.id === id ? { ...p, rotation: (p.rotation + 90) % 360 } : p))
    );
  };

  const removeMergePage = (id: string) => {
    setMergeResult(null);
    setMergePages((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) URL.revokeObjectURL(target.thumbnailUrl);
      return prev.filter((p) => p.id !== id);
    });
  };

  const handleCardPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    page: MergePageItem,
    index: number
  ) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button')) return;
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

      const currentX = moveEvent.clientX - offsetX;
      const currentY = moveEvent.clientY - offsetY;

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
        setMergeResult(null);
        setMergePages((prev) => {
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

  const handleMerge = async () => {
    if (mergePages.length === 0) return;
    setMergeLoading(true);
    setMergeError(null);
    try {
      const filesById = new Map<string, File>();
      mergeFiles.forEach((f) => filesById.set(f.id, f.file));
      const res = await mergeSelectedPages(
        filesById,
        mergePages.map((p) => ({
          fileId: p.fileId,
          originalPageIndex: p.originalPageIndex,
          rotation: p.rotation,
        }))
      );
      setMergeResult(res);
    } catch (err) {
      setMergeError(err instanceof Error ? err.message : 'Gagal menggabungkan PDF.');
    } finally {
      setMergeLoading(false);
    }
  };

  const handleSelectSplitFile = async (files: File[]) => {
    const picked = files[0];
    if (!picked) return;
    if (picked.type !== 'application/pdf' && !picked.name.toLowerCase().endsWith('.pdf')) {
      setSplitError('File harus berformat PDF (.pdf).');
      return;
    }
    splitThumbs.forEach((p) => URL.revokeObjectURL(p.thumbnailUrl));
    setSplitThumbs([]);
    setSplitError(null);
    setSplitResults([]);
    setSplitFile(picked);
    setSplitLoadingThumbs(true);
    try {
      const buf = await picked.arrayBuffer();
      const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
      const count = doc.getPageCount();
      setSplitTotalPages(count);
      setRangeInput(count > 1 ? `1-${Math.min(2, count)}` : '1');

      const thumbs = await loadPdfThumbnails(picked, undefined, 0.28);
      setSplitThumbs(thumbs);
    } catch {
      setSplitTotalPages(0);
      setSplitError('Tidak dapat membaca halaman PDF ini.');
    } finally {
      setSplitLoadingThumbs(false);
    }
  };

  const getSelectedSplitPages = (): Set<number> => {
    if (splitTotalPages <= 0) return new Set();
    try {
      return new Set(parsePageRanges(rangeInput, splitTotalPages));
    } catch {
      return new Set();
    }
  };

  const toggleSplitPage = (pageNum: number) => {
    const selected = getSelectedSplitPages();
    if (selected.has(pageNum)) {
      selected.delete(pageNum);
    } else {
      selected.add(pageNum);
    }
    setRangeInput(formatPagesToRange(Array.from(selected)));
  };

  const handleSplit = async () => {
    if (!splitFile) return;
    setSplitLoading(true);
    setSplitError(null);
    setSplitResults([]);
    try {
      const res = await splitPdf(splitFile, rangeInput, splitMode);
      setSplitResults(res);
    } catch (err) {
      setSplitError(err instanceof Error ? err.message : 'Gagal memisahkan PDF.');
    } finally {
      setSplitLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-mode Toggle */}
      <div className="grid w-full grid-cols-2 rounded-full bg-slate-100 p-1 sm:inline-flex sm:w-auto dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setTab('merge')}
          className={`min-h-[44px] rounded-full px-4 text-xs font-bold transition-colors sm:min-h-[40px] sm:px-5 ${
            tab === 'merge'
              ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950'
              : 'text-slate-600 hover:text-slate-950 dark:text-slate-300'
          }`}
        >
          Gabung PDF (Merge)
        </button>
        <button
          type="button"
          onClick={() => setTab('split')}
          className={`min-h-[44px] rounded-full px-4 text-xs font-bold transition-colors sm:min-h-[40px] sm:px-5 ${
            tab === 'split'
              ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950'
              : 'text-slate-600 hover:text-slate-950 dark:text-slate-300'
          }`}
        >
          Pisah / Ekstrak Halaman (Split)
        </button>
      </div>

      {tab === 'merge' ? (
        <div className="space-y-5">
          <DropZone
            accept="application/pdf,.pdf"
            multiple
            compact={mergeFiles.length > 0}
            title={
              mergeFiles.length > 0
                ? 'Tambah file PDF lain untuk digabungkan'
                : 'Tarik file PDF ke sini untuk digabungkan & pilih halamannya'
            }
            subtitle="Lihat pratinjau tiap halaman, hapus halaman yang tidak diperlukan, lalu geser urutannya."
            onFiles={addMergeFiles}
          />

          {loadingThumbs && (
            <div className="flex items-center gap-3 rounded-2xl border border-blue-100 bg-blue-50/60 p-4 text-xs font-semibold text-blue-800 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{thumbProgress || 'Memuat pratinjau halaman PDF...'}</span>
            </div>
          )}

          {mergeFiles.length > 0 && (
            <>
              {/* Uploaded Source Files Strip */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/50">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    File Sumber ({mergeFiles.length} PDF, {mergePages.length} halaman aktif)
                  </p>
                  <button
                    type="button"
                    onClick={clearAllMerge}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-red-200 bg-red-50/80 px-3.5 text-xs font-bold text-red-600 transition-colors hover:border-red-300 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Bersihkan Semua</span>
                  </button>
                </div>

                <div className="mt-2.5 flex flex-wrap gap-2">
                  {mergeFiles.map((item) => (
                    <div
                      key={item.id}
                      className="inline-flex max-w-full items-center gap-2 rounded-full border border-slate-300 bg-white py-1.5 pl-3 pr-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                    >
                      <FileText className="h-3.5 w-3.5 shrink-0 text-[#2B82F6]" />
                      <span
                        title={item.file.name}
                        className="max-w-[200px] truncate font-semibold text-slate-800 sm:max-w-[260px] dark:text-slate-100"
                      >
                        {item.file.name}
                      </span>
                      <span className="text-[11px] text-slate-400">({item.pageCount} hal)</span>
                      <button
                        type="button"
                        onClick={() => removeMergeFile(item.id)}
                        aria-label={`Hapus semua halaman dari ${item.file.name}`}
                        className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600 dark:bg-slate-700 dark:text-slate-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Interactive Page Preview Grid with Smooth Floating Drag & Drop */}
              {mergePages.length > 0 ? (
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Pratinjau Halaman: tahan &amp; geser kartu untuk mengubah urutan, atau hapus
                    halaman yang tidak diambil.
                  </p>
                  <div className="grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
                    {mergePages.map((page, idx) => {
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
                            <div className="mb-1.5 flex items-center justify-between gap-2 text-xs font-bold text-slate-800 dark:text-slate-200">
                              <span
                                data-drag-handle
                                className="inline-flex shrink-0 touch-none items-center gap-1 whitespace-nowrap py-0.5"
                              >
                                <GripVertical className="h-4 w-4 text-slate-400" />
                                <span>Hal. {idx + 1}</span>
                              </span>
                              <span
                                title={`${page.fileName} (Halaman ${page.pageNumber})`}
                                className="flex min-w-0 items-center justify-end gap-1 text-[10px] font-medium text-slate-400"
                              >
                                <span className="truncate">{stripExtension(page.fileName)}</span>
                                <span className="shrink-0 whitespace-nowrap font-bold text-slate-500 dark:text-slate-300">
                                  #{page.pageNumber}
                                </span>
                              </span>
                            </div>

                            <div className="flex aspect-[3/4] items-center justify-center overflow-hidden rounded-xl bg-slate-100 p-2 dark:bg-slate-800">
                              <img
                                src={page.thumbnailUrl}
                                alt={`Halaman ${idx + 1} dari ${page.fileName}`}
                                draggable={false}
                                style={{ transform: `rotate(${page.rotation}deg)` }}
                                className="pointer-events-none max-h-full max-w-full object-contain transition-transform duration-200"
                              />
                            </div>

                            <div className="mt-2.5 grid grid-cols-4 gap-1 sm:mt-3 sm:flex sm:items-center sm:justify-between sm:gap-1.5">
                              <button
                                type="button"
                                onClick={() => moveMergePage(idx, idx - 1)}
                                disabled={idx === 0}
                                aria-label="Geser ke kiri"
                                className="flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 disabled:opacity-35 sm:h-9 sm:w-9 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                              >
                                <ArrowLeft className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => rotateMergePage(page.id)}
                                aria-label="Putar 90 derajat"
                                title="Putar 90°"
                                className="flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-[#2B82F6] sm:h-9 sm:w-9 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                              >
                                <RotateCw className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeMergePage(page.id)}
                                aria-label="Hapus halaman ini"
                                title="Hapus halaman"
                                className="flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 sm:h-9 sm:w-9 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                              >
                                <Trash2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveMergePage(idx, idx + 1)}
                                disabled={idx === mergePages.length - 1}
                                aria-label="Geser ke kanan"
                                className="flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 disabled:opacity-35 sm:h-9 sm:w-9 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                              >
                                <ArrowRight className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-300">
                  Semua halaman sudah dihapus. Tambahkan file PDF lagi untuk mulai menggabungkan.
                </div>
              )}

              {/* Output Name + Merge Action */}
              <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700/80 dark:bg-slate-900/50">
                <label className="w-full sm:min-w-[220px] sm:flex-1">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Nama File Gabungan
                  </span>
                  <input
                    type="text"
                    value={mergeFilename}
                    onChange={(e) => setMergeFilename(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </label>

                <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto">
                  <button
                    type="button"
                    onClick={handleMerge}
                    disabled={mergeLoading || mergePages.length === 0}
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#2B82F6] px-7 text-sm font-bold text-white hover:bg-blue-600 disabled:opacity-50 sm:w-auto"
                  >
                    {mergeLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Menggabungkan...</span>
                      </>
                    ) : (
                      <span>Gabung ({mergePages.length} Halaman)</span>
                    )}
                  </button>

                  {mergeResult && (
                    <button
                      type="button"
                      onClick={() =>
                        downloadBlob(
                          mergeResult.blob,
                          mergeFilename.toLowerCase().endsWith('.pdf')
                            ? mergeFilename
                            : `${mergeFilename}.pdf`
                        )
                      }
                      className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-slate-950 px-6 text-sm font-bold text-white hover:bg-slate-800 sm:w-auto dark:bg-white dark:text-slate-950"
                    >
                      <Download className="h-4 w-4" />
                      <span>
                        Unduh ({mergeResult.totalPages} hal, {formatBytes(mergeResult.blob.size)})
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </>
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
              <div className="mb-1.5 flex items-center justify-between gap-2 text-xs font-bold text-[#2B82F6]">
                <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap">
                  <GripVertical className="h-3.5 w-3.5" />
                  <span>Hal. {dragState.index + 1}</span>
                </span>
                <span className="flex min-w-0 items-center justify-end gap-1 text-[10px] font-medium text-slate-400">
                  <span className="truncate">{stripExtension(dragState.page.fileName)}</span>
                  <span className="shrink-0 whitespace-nowrap font-bold">
                    #{dragState.page.pageNumber}
                  </span>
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

          {mergeError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{mergeError}</p>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {!splitFile ? (
            <DropZone
              accept="application/pdf,.pdf"
              title="Tarik 1 file PDF untuk dipisah atau diekstrak halamannya"
              subtitle="Ambil halaman tertentu (contoh: 1-3, 5) atau pecah setiap halaman menjadi file PDF terpisah."
              onFiles={handleSelectSplitFile}
            />
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700/80 dark:bg-slate-900/60">
                <div className="flex min-w-0 flex-1 items-center gap-3.5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#2B82F6] dark:bg-blue-950/60">
                    <FileText className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p
                      title={splitFile.name}
                      className="truncate text-sm font-bold text-slate-950 dark:text-white"
                    >
                      {splitFile.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {splitTotalPages} halaman ({formatBytes(splitFile.size)})
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    splitThumbs.forEach((p) => URL.revokeObjectURL(p.thumbnailUrl));
                    setSplitThumbs([]);
                    setSplitFile(null);
                    setSplitResults([]);
                    setSplitError(null);
                  }}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 text-xs font-bold text-slate-800 shadow-2xs transition-colors hover:border-slate-400 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Ganti File
                </button>
              </div>

              {/* Interactive Lightweight Page Preview for Split Selection */}
              {splitLoadingThumbs && (
                <div className="flex items-center gap-2.5 rounded-2xl border border-blue-100 bg-blue-50/60 p-3.5 text-xs font-semibold text-blue-800 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Memuat pratinjau halaman...</span>
                </div>
              )}

              {splitThumbs.length > 0 && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Klik halaman untuk memilih atau membatalkan pilihan:
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setRangeInput(`1-${splitTotalPages}`)}
                        className="min-h-[42px] rounded-full border border-slate-300 bg-white px-3.5 text-xs font-bold text-slate-800 hover:border-[#2B82F6] hover:text-[#2B82F6] sm:min-h-[36px] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        Pilih Semua
                      </button>
                      <button
                        type="button"
                        onClick={() => setRangeInput('')}
                        className="min-h-[42px] rounded-full border border-slate-300 bg-white px-3.5 text-xs font-bold text-slate-700 hover:border-slate-400 sm:min-h-[36px] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      >
                        Reset
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                    {splitThumbs.map((thumb) => {
                      const isSelected = getSelectedSplitPages().has(thumb.pageNumber);
                      return (
                        <button
                          key={thumb.id}
                          type="button"
                          onClick={() => toggleSplitPage(thumb.pageNumber)}
                          aria-pressed={isSelected}
                          className={`group relative flex flex-col rounded-2xl border p-2 text-left transition-all ${
                            isSelected
                              ? 'border-[#2B82F6] bg-blue-50/60 ring-2 ring-[#2B82F6]/20 dark:bg-blue-950/30'
                              : 'border-slate-200 bg-white opacity-75 hover:border-slate-300 hover:opacity-100 dark:border-slate-700 dark:bg-slate-900/60'
                          }`}
                        >
                          <div className="mb-1.5 flex items-center justify-between gap-1">
                            <span className="whitespace-nowrap text-xs font-bold text-slate-800 dark:text-slate-200">
                              Hal. {thumb.pageNumber}
                            </span>
                            <span
                              className={`flex h-5 w-5 items-center justify-center rounded-full border text-[10px] ${
                                isSelected
                                  ? 'border-[#2B82F6] bg-[#2B82F6] text-white'
                                  : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-800'
                              }`}
                            >
                              {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                            </span>
                          </div>
                          <div className="flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded-xl bg-slate-100 p-1.5 dark:bg-slate-800">
                            <img
                              src={thumb.thumbnailUrl}
                              alt={`Pratinjau halaman ${thumb.pageNumber}`}
                              loading="lazy"
                              className="max-h-full max-w-full object-contain"
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 dark:border-slate-700/80 dark:bg-slate-900/50">
                <label className="block">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Halaman yang Diambil (1 sampai {splitTotalPages})
                  </span>
                  <input
                    type="text"
                    value={rangeInput}
                    onChange={(e) => setRangeInput(e.target.value)}
                    placeholder="Contoh: 1-3, 5 (kosong = semua)"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Mode Output
                  </span>
                  <select
                    value={splitMode}
                    onChange={(e) =>
                      setSplitMode(e.target.value as 'extract-one' | 'each-page')
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="extract-one">Gabung halaman terpilih jadi 1 PDF</option>
                    <option value="each-page">Pecah tiap halaman jadi file PDF terpisah</option>
                  </select>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleSplit}
                  disabled={splitLoading}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#2B82F6] px-7 text-sm font-bold text-white hover:bg-blue-600 disabled:opacity-60 sm:w-auto"
                >
                  {splitLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Memproses...</span>
                    </>
                  ) : (
                    <span>Proses Pisah PDF</span>
                  )}
                </button>

                {splitResults.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      downloadAsZip(
                        splitResults.map((r) => ({ name: r.name, blob: r.blob })),
                        `${stripExtension(splitFile.name)}-pisah.zip`
                      )
                    }
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-slate-950 px-6 text-sm font-bold text-white hover:bg-slate-800 sm:w-auto dark:bg-white dark:text-slate-950"
                  >
                    <Archive className="h-4 w-4" />
                    <span>Unduh Semua ({splitResults.length}) ZIP</span>
                  </button>
                )}
              </div>

              {splitError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <p>{splitError}</p>
                </div>
              )}

              {splitResults.length > 0 && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {splitResults.map((res) => (
                    <div
                      key={res.name}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/20"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                          {res.name}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {res.pageCount} halaman ({formatBytes(res.blob.size)})
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => downloadBlob(res.blob, res.name)}
                        className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full bg-slate-950 px-4 text-xs font-bold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Unduh
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

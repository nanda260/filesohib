import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Copy,
  Download,
  FileText,
  Loader2,
  RotateCcw,
  RotateCw,
  Trash2,
} from 'lucide-react';
import { DropZone } from '../DropZone';
import { loadPdfThumbnails, organizePdf, PdfPageThumbnail } from '../../lib/pdfEngine';
import { downloadBlob, formatBytes, stripExtension } from '../../lib/format';

export function OrganizePdfTool() {
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState<PdfPageThumbnail[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [progressLabel, setProgressLabel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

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
            <div className="flex items-center gap-3.5">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <FileText className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-bold text-slate-950 dark:text-white">{file.name}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {pages.length} halaman aktif • {formatBytes(file.size)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  clearPages();
                  setFile(null);
                  setError(null);
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 text-xs font-bold text-slate-800 shadow-2xs transition-colors hover:border-slate-400 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Ganti File
              </button>

              <button
                type="button"
                onClick={handleSave}
                disabled={saving || loading || pages.length === 0}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#2B82F6] px-6 text-xs font-bold text-white hover:bg-blue-600 disabled:opacity-50"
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
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {pages.map((page, idx) => (
                <div
                  key={page.id}
                  draggable
                  onDragStart={() => setDragIndex(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragIndex !== null) {
                      movePage(dragIndex, idx);
                      setDragIndex(null);
                    }
                  }}
                  onDragEnd={() => setDragIndex(null)}
                  className={`flex flex-col rounded-2xl border bg-white p-3 transition-all dark:bg-slate-900/60 ${
                    dragIndex === idx
                      ? 'border-[#2B82F6] opacity-60'
                      : 'border-slate-200 hover:border-slate-300 dark:border-slate-700/80'
                  }`}
                >
                  <div className="mb-2 flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                    <span>Hal. {idx + 1}</span>
                    <span className="text-[11px] font-medium text-slate-400">
                      Asli #{page.pageNumber}
                    </span>
                  </div>

                  <div className="flex aspect-[3/4] items-center justify-center overflow-hidden rounded-xl bg-slate-100 p-2 dark:bg-slate-800">
                    <img
                      src={page.thumbnailUrl}
                      alt={`Halaman ${idx + 1}`}
                      style={{ transform: `rotate(${page.rotation}deg)` }}
                      className="max-h-full max-w-full object-contain transition-transform duration-200"
                    />
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-1.5">
                    <button
                      type="button"
                      onClick={() => movePage(idx, idx - 1)}
                      disabled={idx === 0}
                      aria-label="Geser ke kiri"
                      className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 disabled:opacity-35 sm:h-9 sm:w-9 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <ArrowLeft className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => rotatePage(page.id)}
                      aria-label="Putar 90 derajat"
                      title="Putar 90°"
                      className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-[#2B82F6] sm:h-9 sm:w-9 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <RotateCw className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicatePage(idx)}
                      aria-label="Duplikat halaman"
                      title="Duplikat"
                      className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 sm:h-9 sm:w-9 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <Copy className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removePage(page.id)}
                      aria-label="Hapus halaman"
                      title="Hapus"
                      className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 sm:h-9 sm:w-9 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    >
                      <Trash2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => movePage(idx, idx + 1)}
                      disabled={idx === pages.length - 1}
                      aria-label="Geser ke kanan"
                      className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 disabled:opacity-35 sm:h-9 sm:w-9 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <ArrowRight className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

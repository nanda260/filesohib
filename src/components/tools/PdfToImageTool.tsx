import { useEffect, useState } from 'react';
import { AlertCircle, Archive, Check, Download, FileText, Loader2, RotateCcw, ZoomIn } from 'lucide-react';
import { DropZone } from '../DropZone';
import { PreviewModal, PreviewModalData } from '../PreviewModal';
import {
  formatPagesToRange,
  loadPdfThumbnails,
  parsePageRanges,
  pdfToImages,
  PdfPageThumbnail,
  PdfToImageItem,
} from '../../lib/pdfEngine';
import { ImageOutputFormat } from '../../lib/imageEngine';
import { downloadAsZip, downloadBlob, formatBytes, stripExtension } from '../../lib/format';

export function PdfToImageTool() {
  const [file, setFile] = useState<File | null>(null);
  const [format, setFormat] = useState<ImageOutputFormat>('image/jpeg');
  const [scale, setScale] = useState(2);
  const [quality, setQuality] = useState(0.9);
  const [pageRange, setPageRange] = useState('');
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState({ label: '', percent: 0 });
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<PdfToImageItem[]>([]);
  const [previewThumbs, setPreviewThumbs] = useState<PdfPageThumbnail[]>([]);
  const [loadingThumbs, setLoadingThumbs] = useState(false);
  const [modalPreview, setModalPreview] = useState<PreviewModalData | null>(null);

  useEffect(() => {
    return () => {
      items.forEach((it) => URL.revokeObjectURL(it.previewUrl));
      previewThumbs.forEach((t) => URL.revokeObjectURL(t.thumbnailUrl));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const clearItems = () => {
    items.forEach((it) => URL.revokeObjectURL(it.previewUrl));
    setItems([]);
  };

  const clearPreviewThumbs = () => {
    previewThumbs.forEach((t) => URL.revokeObjectURL(t.thumbnailUrl));
    setPreviewThumbs([]);
  };

  const handleSelect = async (files: File[]) => {
    const picked = files[0];
    if (!picked) return;
    if (picked.type !== 'application/pdf' && !picked.name.toLowerCase().endsWith('.pdf')) {
      setError('File harus berformat PDF (.pdf).');
      return;
    }
    clearItems();
    clearPreviewThumbs();
    setFile(picked);
    setPageRange('');
    setError(null);
    setLoadingThumbs(true);
    try {
      const thumbs = await loadPdfThumbnails(picked, undefined, 0.28);
      setPreviewThumbs(thumbs);
    } catch {
      // Non-fatal if preview fails
    } finally {
      setLoadingThumbs(false);
    }
  };

  const getSelectedPages = (): Set<number> => {
    if (previewThumbs.length === 0) return new Set();
    try {
      return new Set(parsePageRanges(pageRange, previewThumbs.length));
    } catch {
      return new Set();
    }
  };

  const togglePreviewPage = (pageNum: number) => {
    const selected = getSelectedPages();
    if (selected.has(pageNum)) {
      selected.delete(pageNum);
    } else {
      selected.add(pageNum);
    }
    setPageRange(formatPagesToRange(Array.from(selected)));
  };

  const handleConvert = async () => {
    if (!file) return;
    clearItems();
    setLoading(true);
    setError(null);
    setProgress({ label: 'Membaca PDF...', percent: 5 });

    try {
      const res = await pdfToImages(
        file,
        { format, quality, scale, pageRange },
        (label, percent) => setProgress({ label, percent })
      );
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengonversi PDF ke gambar.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadZip = async () => {
    if (!file || items.length === 0) return;
    await downloadAsZip(
      items.map((it) => ({ name: it.filename, blob: it.blob })),
      `${stripExtension(file.name)}-gambar.zip`
    );
  };

  return (
    <div className="space-y-6">
      {!file ? (
        <DropZone
          accept="application/pdf,.pdf"
          title="Tarik file PDF ke sini untuk diubah menjadi gambar"
          subtitle="Pilih format JPG, PNG, atau WebP serta resolusi hingga 216 DPI. Unduh satuan atau ZIP."
          onFiles={handleSelect}
        />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700/80 dark:bg-slate-900/60">
            <div className="flex min-w-0 flex-1 items-center gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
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
                  Ukuran: {formatBytes(file.size)}
                  {previewThumbs.length > 0 ? `, ${previewThumbs.length} halaman` : ''}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                clearItems();
                clearPreviewThumbs();
                setFile(null);
                setError(null);
              }}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 text-xs font-bold text-slate-800 shadow-2xs transition-colors hover:border-slate-400 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Ganti File
            </button>
          </div>

          {/* Interactive Lightweight Page Preview before Converting */}
          {loadingThumbs && (
            <div className="flex items-center gap-2.5 rounded-2xl border border-blue-100 bg-blue-50/60 p-3.5 text-xs font-semibold text-blue-800 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Memuat pratinjau halaman...</span>
            </div>
          )}

          {previewThumbs.length > 0 && items.length === 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Pratinjau Halaman (klik halaman untuk memilih yang akan dikonversi):
                </p>
                <button
                  type="button"
                  onClick={() => setPageRange('')}
                  className="min-h-[42px] rounded-full border border-slate-300 bg-white px-3.5 text-xs font-bold text-slate-800 hover:border-[#2B82F6] hover:text-[#2B82F6] sm:min-h-[36px] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Pilih Semua
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {previewThumbs.map((thumb) => {
                  const isSelected = getSelectedPages().has(thumb.pageNumber);
                  return (
                    <button
                      key={thumb.id}
                      type="button"
                      onClick={() => togglePreviewPage(thumb.pageNumber)}
                      aria-pressed={isSelected}
                      className={`flex flex-col rounded-2xl border p-2 text-left transition-all ${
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

          {/* Options */}
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-3 dark:border-slate-700/80 dark:bg-slate-900/50">
            <label className="block">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Format Gambar
              </span>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as ImageOutputFormat)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="image/jpeg">JPG</option>
                <option value="image/png">PNG</option>
                <option value="image/webp">WebP</option>
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Resolusi (DPI)
              </span>
              <select
                value={scale}
                onChange={(e) => setScale(Number(e.target.value))}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value={1}>Standar (72 DPI)</option>
                <option value={1.5}>Menengah (108 DPI)</option>
                <option value={2}>Tajam (144 DPI)</option>
                <option value={3}>Ekstra Tajam (216 DPI)</option>
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Rentang Halaman (opsional)
              </span>
              <input
                type="text"
                value={pageRange}
                onChange={(e) => setPageRange(e.target.value)}
                placeholder="Kosongkan untuk semua (mis. 1-3, 5)"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </label>
          </div>

          {format !== 'image/png' && (
            <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-700/80 dark:bg-slate-900/50">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                <span>Kualitas Gambar</span>
                <span>{Math.round(quality * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.3}
                max={1}
                step={0.05}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="mt-2 w-full accent-[#2B82F6]"
              />
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleConvert}
              disabled={loading}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#2B82F6] px-7 text-sm font-bold text-white hover:bg-blue-600 disabled:opacity-60 sm:w-auto"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{progress.label}</span>
                </>
              ) : (
                <span>Konversi ke Gambar</span>
              )}
            </button>

            {items.length > 1 && (
              <button
                type="button"
                onClick={handleDownloadZip}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-slate-950 px-6 text-sm font-bold text-white hover:bg-slate-800 sm:w-auto dark:bg-white dark:text-slate-950"
              >
                <Archive className="h-4 w-4" />
                <span>Unduh Semua ({items.length}) ZIP</span>
              </button>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{error}</p>
            </div>
          )}

          {/* Converted Pages Gallery with Tap-to-Zoom */}
          {items.length > 0 && (
            <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3">
              {items.map((item) => (
                <div
                  key={item.pageNumber}
                  className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white p-2.5 sm:p-3 dark:border-slate-700/80 dark:bg-slate-900/60"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setModalPreview({
                        kind: 'image',
                        title: item.filename,
                        afterUrl: item.previewUrl,
                        dimensionsLabel: `${item.width} x ${item.height} px (${formatBytes(item.blob.size)})`,
                      })
                    }
                    aria-label={`Perbesar pratinjau halaman ${item.pageNumber}`}
                    className="group relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800"
                  >
                    <img
                      src={item.previewUrl}
                      alt={`Halaman ${item.pageNumber}`}
                      className="h-full w-full object-contain"
                    />
                    <span className="absolute bottom-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-slate-950/70 text-white backdrop-blur-xs">
                      <ZoomIn className="h-4 w-4" />
                    </span>
                  </button>
                  <div className="mt-2.5 flex flex-col gap-2 sm:mt-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        Halaman {item.pageNumber}
                      </p>
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {item.width}x{item.height} px ({formatBytes(item.blob.size)})
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => downloadBlob(item.blob, item.filename)}
                      className="inline-flex min-h-[40px] w-full shrink-0 items-center justify-center gap-1.5 rounded-full border border-slate-300 bg-white px-3.5 text-xs font-bold text-slate-900 shadow-2xs transition-colors hover:border-[#2B82F6] hover:bg-blue-50 hover:text-[#2B82F6] sm:w-auto dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Unduh
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <PreviewModal data={modalPreview} onClose={() => setModalPreview(null)} />
        </div>
      )}
    </div>
  );
}

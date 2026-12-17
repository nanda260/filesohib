import { useEffect, useState } from 'react';
import { AlertCircle, Archive, Download, Loader2, Trash2, ZoomIn } from 'lucide-react';
import { DropZone } from '../DropZone';
import { PreviewModal, PreviewModalData } from '../PreviewModal';
import { SizeRangeSelector, TargetSizeState } from '../SizeRangeSelector';
import {
  compressImageToTarget,
  CompressImageResult,
  ImageOutputFormat,
} from '../../lib/imageEngine';
import { calcSavingsPercent, downloadAsZip, downloadBlob, formatBytes } from '../../lib/format';

interface ImageQueueItem {
  id: string;
  file: File;
  originalUrl: string;
  result?: CompressImageResult;
  resultUrl?: string;
  error?: string;
}

export function CompressImageTool() {
  const [items, setItems] = useState<ImageQueueItem[]>([]);
  const [format, setFormat] = useState<ImageOutputFormat>('image/jpeg');
  const [allowDownscale, setAllowDownscale] = useState(true);
  const [target, setTarget] = useState<TargetSizeState>({
    presetId: 'under-200',
    minKB: 80,
    maxKB: 200,
    unit: 'KB',
  });
  const [loading, setLoading] = useState(false);
  const [modalPreview, setModalPreview] = useState<PreviewModalData | null>(null);

  useEffect(() => {
    return () => {
      items.forEach((it) => {
        URL.revokeObjectURL(it.originalUrl);
        if (it.resultUrl) URL.revokeObjectURL(it.resultUrl);
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addFiles = (files: File[]) => {
    const valid = files.filter((f) => f.type.startsWith('image/'));
    if (valid.length === 0) return;

    const newItems: ImageQueueItem[] = valid.map((file) => ({
      id: `${file.name}-${crypto.randomUUID()}`,
      file,
      originalUrl: URL.createObjectURL(file),
    }));
    setItems((prev) => [...prev, ...newItems]);
  };

  const removeItem = (id: string) => {
    setItems((prev) => {
      const targetItem = prev.find((i) => i.id === id);
      if (targetItem) {
        URL.revokeObjectURL(targetItem.originalUrl);
        if (targetItem.resultUrl) URL.revokeObjectURL(targetItem.resultUrl);
      }
      return prev.filter((i) => i.id !== id);
    });
  };

  const handleCompressAll = async () => {
    if (items.length === 0) return;
    setLoading(true);

    const updated: ImageQueueItem[] = [];
    for (const item of items) {
      if (item.resultUrl) URL.revokeObjectURL(item.resultUrl);
      try {
        const res = await compressImageToTarget(item.file, {
          minBytes: target.minKB * 1024,
          maxBytes: target.maxKB * 1024,
          format,
          allowDownscale,
        });
        updated.push({
          ...item,
          result: res,
          resultUrl: URL.createObjectURL(res.blob),
          error: undefined,
        });
      } catch (err) {
        updated.push({
          ...item,
          result: undefined,
          resultUrl: undefined,
          error: err instanceof Error ? err.message : 'Gagal mengompres gambar.',
        });
      }
    }

    setItems(updated);
    setLoading(false);
  };

  const completedResults = items.filter((i) => i.result);

  const handleDownloadZip = async () => {
    const zipEntries = completedResults.map((i) => ({
      name: i.result!.filename,
      blob: i.result!.blob,
    }));
    await downloadAsZip(zipEntries, 'filesohib-gambar-kompres.zip');
  };

  return (
    <div className="space-y-6">
      <DropZone
        accept="image/jpeg,image/png,image/webp"
        multiple
        compact={items.length > 0}
        title={
          items.length > 0
            ? 'Tambah gambar lain untuk dikompres sekaligus'
            : 'Tarik satu atau banyak gambar (JPG, PNG, WebP)'
        }
        subtitle="Mendukung pemrosesan batch. Bandingkan hasil sebelum & sesudah lalu unduh satuan atau ZIP."
        onFiles={addFiles}
      />

      {items.length > 0 && (
        <>
          <SizeRangeSelector value={target} onChange={setTarget} />

          {/* Format & Scale Options */}
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 dark:border-slate-700/80 dark:bg-slate-900/50">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Format Output
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {(
                  [
                    { mime: 'image/jpeg', label: 'JPG (Paling Ringan)' },
                    { mime: 'image/webp', label: 'WebP (Modern)' },
                    { mime: 'image/png', label: 'PNG (Lossless)' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.mime}
                    type="button"
                    onClick={() => setFormat(opt.mime)}
                    className={`min-h-[44px] rounded-full border px-4 text-xs font-bold transition-colors sm:min-h-[38px] ${
                      format === opt.mime
                        ? 'border-slate-950 bg-slate-950 text-white dark:border-white dark:bg-white dark:text-slate-950'
                        : 'border-slate-300 bg-white text-slate-800 shadow-2xs hover:border-slate-400 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 sm:justify-end">
              <label className="flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={allowDownscale}
                  onChange={(e) => setAllowDownscale(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#2B82F6]"
                />
                <span>Izinkan perkecil resolusi jika target sangat ketat</span>
              </label>
            </div>
          </div>

          {/* Action Bar */}
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
              <button
                type="button"
                onClick={handleCompressAll}
                disabled={loading}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#2B82F6] px-7 text-sm font-bold text-white shadow-sm hover:bg-blue-600 active:scale-[0.99] disabled:opacity-60 sm:w-auto"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Mengompres {items.length} gambar...</span>
                  </>
                ) : (
                  <span>Kompres {items.length} Gambar</span>
                )}
              </button>

              {completedResults.length > 1 && (
                <button
                  type="button"
                  onClick={handleDownloadZip}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-slate-950 px-6 text-sm font-bold text-white hover:bg-slate-800 sm:w-auto dark:bg-white dark:text-slate-950"
                >
                  <Archive className="h-4 w-4" />
                  <span>Unduh Semua ({completedResults.length}) ZIP</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                items.forEach((i) => {
                  URL.revokeObjectURL(i.originalUrl);
                  if (i.resultUrl) URL.revokeObjectURL(i.resultUrl);
                });
                setItems([]);
              }}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full border border-red-200 bg-red-50/80 px-4 text-xs font-bold text-red-600 transition-colors hover:border-red-300 hover:bg-red-100 active:scale-[0.98] sm:w-auto dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-400 dark:hover:bg-red-950/70"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Bersihkan Daftar</span>
            </button>
          </div>

          {/* Queue & Before/After Preview Cards */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {items.map((item) => {
              const savings = item.result
                ? calcSavingsPercent(item.result.originalBytes, item.result.resultBytes)
                : null;

              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700/80 dark:bg-slate-900/60"
                >
                  <div className="flex items-start gap-3.5">
                    <button
                      type="button"
                      onClick={() =>
                        setModalPreview({
                          kind: 'image',
                          title: item.result?.filename ?? item.file.name,
                          afterUrl: item.resultUrl ?? item.originalUrl,
                          beforeUrl: item.resultUrl ? item.originalUrl : undefined,
                          originalBytes: item.file.size,
                          resultBytes: item.result?.resultBytes,
                          dimensionsLabel: item.result
                            ? `${item.result.width} x ${item.result.height} px, Kualitas ${Math.round(item.result.qualityUsed * 100)}%`
                            : `Asli (${formatBytes(item.file.size)})`,
                        })
                      }
                      aria-label={`Perbesar pratinjau ${item.file.name}`}
                      className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 transition-transform hover:scale-105 dark:border-slate-700 dark:bg-slate-800"
                    >
                      <img
                        src={item.resultUrl ?? item.originalUrl}
                        alt={item.file.name}
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute bottom-1 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-slate-950/70 text-white">
                        <ZoomIn className="h-3.5 w-3.5" />
                      </span>
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="truncate text-sm font-bold text-slate-950 dark:text-white">
                          {item.file.name}
                        </p>
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          aria-label={`Hapus ${item.file.name}`}
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 sm:h-9 sm:w-9 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-red-900 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                        <span className="text-slate-500 dark:text-slate-400">
                          Asli: {formatBytes(item.file.size)}
                        </span>
                        {item.result && (
                          <>
                            <span className="text-slate-400">&rarr;</span>
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">
                              {formatBytes(item.result.resultBytes)}
                            </span>
                            {savings !== null && savings > 0 && (
                              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                                -{savings}%
                              </span>
                            )}
                          </>
                        )}
                      </div>

                      {item.result && (
                        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                          {item.result.width} x {item.result.height} px, Kualitas{' '}
                          {Math.round(item.result.qualityUsed * 100)}%
                        </p>
                      )}

                      {item.result?.note && (
                        <p className="mt-1 text-[11px] text-amber-600 dark:text-amber-400">
                          {item.result.note}
                        </p>
                      )}

                      {item.error && (
                        <p className="mt-1.5 flex items-center gap-1 text-xs text-red-600 dark:text-red-400">
                          <AlertCircle className="h-3.5 w-3.5" />
                          {item.error}
                        </p>
                      )}
                    </div>
                  </div>

                  {item.result && (
                    <button
                      type="button"
                      onClick={() => downloadBlob(item.result!.blob, item.result!.filename)}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-900 transition-colors hover:border-[#2B82F6] hover:bg-blue-50 hover:text-[#2B82F6] dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:border-blue-400"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Unduh {item.result.filename}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <PreviewModal data={modalPreview} onClose={() => setModalPreview(null)} />
        </>
      )}
    </div>
  );
}

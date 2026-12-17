import { useEffect, useState } from 'react';
import { AlertCircle, Archive, Download, Loader2, Trash2, ZoomIn } from 'lucide-react';
import { DropZone } from '../DropZone';
import { PreviewModal, PreviewModalData } from '../PreviewModal';
import {
  convertAndResizeImage,
  ConvertResizeResult,
  ImageOutputFormat,
} from '../../lib/imageEngine';
import { downloadAsZip, downloadBlob, formatBytes } from '../../lib/format';

interface QueueItem {
  id: string;
  file: File;
  originalUrl: string;
  result?: ConvertResizeResult;
  resultUrl?: string;
  error?: string;
}

export function ConvertResizeImageTool() {
  const [items, setItems] = useState<QueueItem[]>([]);
  const [format, setFormat] = useState<ImageOutputFormat>('image/webp');
  const [quality, setQuality] = useState(0.88);
  const [resizeMode, setResizeMode] = useState<'none' | 'dimensions' | 'percent'>('none');
  const [width, setWidth] = useState<number>(1280);
  const [height, setHeight] = useState<number>(0);
  const [percent, setPercent] = useState<number>(50);
  const [maintainAspect, setMaintainAspect] = useState(true);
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
    setItems((prev) => [
      ...prev,
      ...valid.map((file) => ({
        id: `${file.name}-${crypto.randomUUID()}`,
        file,
        originalUrl: URL.createObjectURL(file),
      })),
    ]);
  };

  const removeItem = (id: string) => {
    setItems((prev) => {
      const found = prev.find((i) => i.id === id);
      if (found) {
        URL.revokeObjectURL(found.originalUrl);
        if (found.resultUrl) URL.revokeObjectURL(found.resultUrl);
      }
      return prev.filter((i) => i.id !== id);
    });
  };

  const handleProcessAll = async () => {
    if (items.length === 0) return;
    setLoading(true);
    const next: QueueItem[] = [];

    for (const item of items) {
      if (item.resultUrl) URL.revokeObjectURL(item.resultUrl);
      try {
        const res = await convertAndResizeImage(item.file, {
          format,
          quality,
          resizeMode,
          width: width > 0 ? width : undefined,
          height: height > 0 ? height : undefined,
          percent,
          maintainAspect,
        });
        next.push({
          ...item,
          result: res,
          resultUrl: URL.createObjectURL(res.blob),
          error: undefined,
        });
      } catch (err) {
        next.push({
          ...item,
          result: undefined,
          resultUrl: undefined,
          error: err instanceof Error ? err.message : 'Gagal memproses gambar.',
        });
      }
    }

    setItems(next);
    setLoading(false);
  };

  const completed = items.filter((i) => i.result);

  return (
    <div className="space-y-6">
      <DropZone
        accept="image/jpeg,image/png,image/webp,image/gif,image/bmp"
        multiple
        compact={items.length > 0}
        title={
          items.length > 0
            ? 'Tambah gambar lain untuk dikonversi atau di-resize'
            : 'Tarik satu atau banyak gambar untuk ubah format & dimensi'
        }
        subtitle="Konversi antar JPG, PNG, WebP sekaligus ubah resolusi piksel atau persentase skala."
        onFiles={addFiles}
      />

      {items.length > 0 && (
        <>
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-4 md:grid-cols-2 dark:border-slate-700/80 dark:bg-slate-900/50">
            <div className="space-y-3">
              <label className="block">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Format Tujuan
                </span>
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as ImageOutputFormat)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="image/webp">WebP (Ukuran kecil, tajam)</option>
                  <option value="image/jpeg">JPG (Kompatibel semua platform)</option>
                  <option value="image/png">PNG (Mendukung transparansi)</option>
                </select>
              </label>

              {format !== 'image/png' && (
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <span>Kualitas Output</span>
                    <span>{Math.round(quality * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={1}
                    step={0.04}
                    value={quality}
                    onChange={(e) => setQuality(Number(e.target.value))}
                    className="mt-1.5 w-full accent-[#2B82F6]"
                  />
                </div>
              )}
            </div>

            <div className="space-y-3">
              <label className="block">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Mode Resize
                </span>
                <select
                  value={resizeMode}
                  onChange={(e) =>
                    setResizeMode(e.target.value as 'none' | 'dimensions' | 'percent')
                  }
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="none">Pertahankan Dimensi Asli</option>
                  <option value="dimensions">Atur Lebar / Tinggi (Piksel)</option>
                  <option value="percent">Skala Persentase (%)</option>
                </select>
              </label>

              {resizeMode === 'dimensions' && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="block">
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Lebar (px, 0 = auto)
                      </span>
                      <input
                        type="number"
                        min={0}
                        value={width}
                        onChange={(e) => setWidth(Math.max(0, Number(e.target.value) || 0))}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Tinggi (px, 0 = auto)
                      </span>
                      <input
                        type="number"
                        min={0}
                        value={height}
                        onChange={(e) => setHeight(Math.max(0, Number(e.target.value) || 0))}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                    </label>
                  </div>
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={maintainAspect}
                      onChange={(e) => setMaintainAspect(e.target.checked)}
                      className="h-4 w-4 rounded accent-[#2B82F6]"
                    />
                    <span>Kunci rasio aspek agar gambar tidak gepeng</span>
                  </label>
                </div>
              )}

              {resizeMode === 'percent' && (
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <span>Persentase Skala</span>
                    <span>{percent}%</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={200}
                    step={5}
                    value={percent}
                    onChange={(e) => setPercent(Number(e.target.value))}
                    className="mt-1.5 w-full accent-[#2B82F6]"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
              <button
                type="button"
                onClick={handleProcessAll}
                disabled={loading}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#2B82F6] px-7 text-sm font-bold text-white hover:bg-blue-600 disabled:opacity-60 sm:w-auto"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Memproses...</span>
                  </>
                ) : (
                  <span>Proses {items.length} Gambar</span>
                )}
              </button>

              {completed.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    downloadAsZip(
                      completed.map((i) => ({
                        name: i.result!.filename,
                        blob: i.result!.blob,
                      })),
                      'filesohib-konversi-gambar.zip'
                    )
                  }
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-slate-950 px-6 text-sm font-bold text-white hover:bg-slate-800 sm:w-auto dark:bg-white dark:text-slate-950"
                >
                  <Archive className="h-4 w-4" />
                  <span>Unduh Semua ({completed.length}) ZIP</span>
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

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700/80 dark:bg-slate-900/60"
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
                          ? `${item.result.width} x ${item.result.height} px`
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

                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Asli: {formatBytes(item.file.size)}
                      {item.result && (
                        <>
                          {' '}
                          &rarr;{' '}
                          <strong className="text-slate-900 dark:text-white">
                            {formatBytes(item.result.resultBytes)}
                          </strong>
                        </>
                      )}
                    </p>

                    {item.result && (
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        Dimensi: {item.result.originalWidth}x{item.result.originalHeight} &rarr;{' '}
                        <strong className="text-[#2B82F6]">
                          {item.result.width}x{item.result.height} px
                        </strong>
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
            ))}
          </div>

          <PreviewModal data={modalPreview} onClose={() => setModalPreview(null)} />
        </>
      )}
    </div>
  );
}

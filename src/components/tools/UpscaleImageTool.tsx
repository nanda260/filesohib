import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Archive,
  Download,
  Loader2,
  SlidersHorizontal,
  Trash2,
  ZoomIn,
} from 'lucide-react';
import { DropZone } from '../DropZone';
import { PreviewModal, PreviewModalData } from '../PreviewModal';
import { ImageOutputFormat, loadImageFromFile } from '../../lib/imageEngine';
import {
  calculateTargetDimensions,
  UPSCALE_PRESETS,
  upscaleImageToHD,
  UpscaleImageResult,
  UpscalePreset,
} from '../../lib/upscaleEngine';
import { downloadAsZip, downloadBlob, formatBytes } from '../../lib/format';

interface UpscaleQueueItem {
  id: string;
  file: File;
  originalUrl: string;
  origWidth: number;
  origHeight: number;
  result?: UpscaleImageResult;
  resultUrl?: string;
  error?: string;
}

export function UpscaleImageTool() {
  const [items, setItems] = useState<UpscaleQueueItem[]>([]);
  const [scale, setScale] = useState<2 | 3 | 4>(2);
  const [preset, setPreset] = useState<UpscalePreset>('photo');
  const [denoise, setDenoise] = useState<number>(UPSCALE_PRESETS[0].denoise);
  const [sharpen, setSharpen] = useState<number>(UPSCALE_PRESETS[0].sharpen);
  const [clarity, setClarity] = useState<number>(UPSCALE_PRESETS[0].clarity);
  const [format, setFormat] = useState<ImageOutputFormat>('image/png');
  const [quality, setQuality] = useState<number>(0.92);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState({ label: '', percent: 0 });
  const [modalPreview, setModalPreview] = useState<PreviewModalData | null>(null);

  const itemsRef = useRef<UpscaleQueueItem[]>([]);
  itemsRef.current = items;

  useEffect(() => {
    return () => {
      itemsRef.current.forEach((it) => {
        URL.revokeObjectURL(it.originalUrl);
        if (it.resultUrl) URL.revokeObjectURL(it.resultUrl);
      });
    };
  }, []);

  const handleSelectPreset = (nextPreset: UpscalePreset) => {
    setPreset(nextPreset);
    const config = UPSCALE_PRESETS.find((p) => p.id === nextPreset);
    if (config) {
      setDenoise(config.denoise);
      setSharpen(config.sharpen);
      setClarity(config.clarity);
    }
  };

  const addFiles = async (files: File[]) => {
    const valid = files.filter((f) => f.type.startsWith('image/'));
    if (valid.length === 0) return;

    const newItems: UpscaleQueueItem[] = [];
    for (const file of valid) {
      let origWidth = 0;
      let origHeight = 0;
      try {
        const img = await loadImageFromFile(file);
        origWidth = img.naturalWidth;
        origHeight = img.naturalHeight;
      } catch {
        // Dimensions stay 0 if unreadable; error will surface on processing
      }
      newItems.push({
        id: `${file.name}-${crypto.randomUUID()}`,
        file,
        originalUrl: URL.createObjectURL(file),
        origWidth,
        origHeight,
      });
    }

    setItems((prev) => [...prev, ...newItems]);
  };

  const removeItem = (id: string) => {
    setItems((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) {
        URL.revokeObjectURL(target.originalUrl);
        if (target.resultUrl) URL.revokeObjectURL(target.resultUrl);
      }
      return prev.filter((i) => i.id !== id);
    });
  };

  const clearAll = () => {
    items.forEach((i) => {
      URL.revokeObjectURL(i.originalUrl);
      if (i.resultUrl) URL.revokeObjectURL(i.resultUrl);
    });
    setItems([]);
    setProgress({ label: '', percent: 0 });
  };

  const handleUpscaleAll = async () => {
    if (items.length === 0) return;
    setLoading(true);
    setProgress({ label: 'Menyiapkan gambar...', percent: 2 });

    const nextItems: UpscaleQueueItem[] = [...items];

    for (let i = 0; i < nextItems.length; i++) {
      const item = nextItems[i];
      if (item.resultUrl) URL.revokeObjectURL(item.resultUrl);

      try {
        const res = await upscaleImageToHD(
          item.file,
          { scale, preset, denoise, sharpen, clarity, format, quality },
          (label, pct) => {
            const overall = Math.round(((i + pct / 100) / nextItems.length) * 100);
            setProgress({
              label:
                nextItems.length > 1
                  ? `Gambar ${i + 1}/${nextItems.length}: ${label}`
                  : label,
              percent: overall,
            });
          }
        );

        nextItems[i] = {
          ...item,
          origWidth: res.originalWidth,
          origHeight: res.originalHeight,
          result: res,
          resultUrl: URL.createObjectURL(res.blob),
          error: undefined,
        };
      } catch (err) {
        nextItems[i] = {
          ...item,
          result: undefined,
          resultUrl: undefined,
          error: err instanceof Error ? err.message : 'Gagal memperbesar gambar.',
        };
      }

      setItems([...nextItems]);
    }

    setLoading(false);
    setProgress({ label: 'Selesai memproses semua gambar.', percent: 100 });
  };

  const completed = items.filter((i) => i.result);

  const openCompareModal = (item: UpscaleQueueItem) => {
    setModalPreview({
      kind: 'image',
      title: item.result?.filename ?? item.file.name,
      afterUrl: item.resultUrl ?? item.originalUrl,
      beforeUrl: item.resultUrl ? item.originalUrl : undefined,
      originalBytes: item.file.size,
      resultBytes: item.result?.resultBytes,
      defaultCompareMode: item.resultUrl ? 'slider' : 'after',
      beforeLabel: 'Asli',
      afterLabel: item.result ? `HD ${item.result.effectiveScale}x` : 'HD',
      dimensionsLabel: item.result
        ? `${item.result.originalWidth}x${item.result.originalHeight} -> ${item.result.width}x${item.result.height} px (${formatBytes(item.file.size)} -> ${formatBytes(item.result.resultBytes)})`
        : item.origWidth > 0
          ? `Asli: ${item.origWidth}x${item.origHeight} px (${formatBytes(item.file.size)})`
          : `Asli (${formatBytes(item.file.size)})`,
    });
  };

  return (
    <div className="space-y-6">
      <DropZone
        accept="image/jpeg,image/png,image/webp"
        multiple
        compact={items.length > 0}
        title={
          items.length > 0
            ? 'Tambah gambar lain untuk diperbesar ke HD'
            : 'Tarik satu atau banyak gambar (JPG, PNG, WebP)'
        }
        subtitle="Perbesar resolusi hingga 4x lebih tajam dengan interpolasi Lanczos-3, reduksi noise, dan penajaman detail."
        onFiles={addFiles}
      />

      {items.length > 0 && (
        <>
          {/* Scale & Preset Controls */}
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700/80 dark:bg-slate-900/50">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {/* Scale Factor */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Skala Perbesaran
                </p>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {([2, 3, 4] as const).map((factor) => {
                    const active = scale === factor;
                    return (
                      <button
                        key={factor}
                        type="button"
                        onClick={() => setScale(factor)}
                        className={`flex min-h-[54px] flex-col items-center justify-center rounded-2xl border px-3 py-2 text-center transition-colors active:scale-[0.98] ${
                          active
                            ? 'border-[#2B82F6] bg-[#2B82F6] text-white shadow-xs'
                            : 'border-slate-300 bg-white text-slate-900 hover:border-[#2B82F6] hover:bg-blue-50/40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                        }`}
                      >
                        <span className="text-sm font-extrabold">{factor}x</span>
                        <span
                          className={`text-[10px] font-medium ${
                            active ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {factor === 2 ? 'Cepat & Tajam' : factor === 3 ? 'Lebih Besar' : 'Ekstra HD'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Optimization Preset */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Jenis Gambar
                </p>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {UPSCALE_PRESETS.map((p) => {
                    const active = preset === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleSelectPreset(p.id)}
                        className={`flex min-h-[54px] flex-col items-center justify-center rounded-2xl border px-2 py-2 text-center transition-colors active:scale-[0.98] ${
                          active
                            ? 'border-slate-950 bg-slate-950 text-white dark:border-white dark:bg-white dark:text-slate-950'
                            : 'border-slate-300 bg-white text-slate-900 hover:border-slate-400 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                        }`}
                      >
                        <span className="text-xs font-bold leading-tight">{p.label}</span>
                        <span
                          className={`mt-0.5 hidden text-[10px] sm:inline ${
                            active ? 'text-slate-300 dark:text-slate-600' : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {p.hint}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Fine-tune Sliders + Output Format */}
            <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 md:grid-cols-3 dark:border-slate-800">
              <div>
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>Ketajaman Detail</span>
                  <span>{Math.round(sharpen * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={sharpen}
                  onChange={(e) => setSharpen(Number(e.target.value))}
                  aria-label="Ketajaman Detail"
                  className="mt-2 w-full accent-[#2B82F6]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>Reduksi Noise</span>
                  <span>{Math.round(denoise * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={denoise}
                  onChange={(e) => setDenoise(Number(e.target.value))}
                  aria-label="Reduksi Noise"
                  className="mt-2 w-full accent-[#2B82F6]"
                />
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Format Output
                </p>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { mime: 'image/png', label: 'PNG' },
                      { mime: 'image/webp', label: 'WebP' },
                      { mime: 'image/jpeg', label: 'JPG' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.mime}
                      type="button"
                      onClick={() => setFormat(opt.mime)}
                      className={`min-h-[40px] rounded-xl border text-xs font-bold transition-colors sm:min-h-[36px] ${
                        format === opt.mime
                          ? 'border-slate-950 bg-slate-950 text-white dark:border-white dark:bg-white dark:text-slate-950'
                          : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {format !== 'image/png' && (
              <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>Kualitas Simpan ({format === 'image/webp' ? 'WebP' : 'JPG'})</span>
                  <span>{Math.round(quality * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={1}
                  step={0.02}
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  aria-label="Kualitas Simpan"
                  className="mt-1.5 w-full accent-[#2B82F6]"
                />
              </div>
            )}

            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              Menggunakan interpolasi Lanczos-3, reduksi noise halus, dan penajaman detail (bukan
              generasi AI). Resolusi output dibatasi maksimal 4096 px di sisi terpanjang (16 MP)
              agar tetap ringan di perangkat kamu.
            </p>
          </div>

          {/* Action Bar */}
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
              <button
                type="button"
                onClick={handleUpscaleAll}
                disabled={loading}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#2B82F6] px-7 text-sm font-bold text-white shadow-sm hover:bg-blue-600 active:scale-[0.99] disabled:opacity-60 sm:w-auto"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Memperbesar...</span>
                  </>
                ) : (
                  <span>Perbesar {items.length} Gambar ({scale}x)</span>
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
                      'filesohib-gambar-hd.zip'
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
              onClick={clearAll}
              disabled={loading}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full border border-red-200 bg-red-50/80 px-4 text-xs font-bold text-red-600 transition-colors hover:border-red-300 hover:bg-red-100 active:scale-[0.98] disabled:opacity-50 sm:w-auto dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-400 dark:hover:bg-red-950/70"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Bersihkan Daftar</span>
            </button>
          </div>

          {/* Progress Bar */}
          {loading && (
            <div className="rounded-2xl border border-blue-100 bg-blue-50/60 p-4 dark:border-blue-900/60 dark:bg-blue-950/30">
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-blue-800 dark:text-blue-200">
                <span className="truncate">{progress.label}</span>
                <span className="shrink-0">{progress.percent}%</span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-blue-200/70 dark:bg-blue-900">
                <div
                  className="h-full rounded-full bg-[#2B82F6] transition-all duration-200"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
            </div>
          )}

          {/* Queue & Before/After Cards */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {items.map((item) => {
              const estimate =
                item.origWidth > 0 && item.origHeight > 0
                  ? calculateTargetDimensions(item.origWidth, item.origHeight, scale)
                  : null;

              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700/80 dark:bg-slate-900/60"
                >
                  <div className="flex items-start gap-3.5">
                    <button
                      type="button"
                      onClick={() => openCompareModal(item)}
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
                        <p
                          title={item.file.name}
                          className="truncate text-sm font-bold text-slate-950 dark:text-white"
                        >
                          {item.file.name}
                        </p>
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          disabled={loading}
                          aria-label={`Hapus ${item.file.name}`}
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-40 sm:h-9 sm:w-9 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      {item.result ? (
                        <div className="mt-1 space-y-0.5 text-xs">
                          <p className="text-slate-600 dark:text-slate-300">
                            Resolusi:{' '}
                            <span className="text-slate-500 dark:text-slate-400">
                              {item.result.originalWidth}x{item.result.originalHeight}
                            </span>{' '}
                            &rarr;{' '}
                            <strong className="text-[#2B82F6]">
                              {item.result.width}x{item.result.height} px
                            </strong>
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Ukuran file: {formatBytes(item.file.size)} &rarr;{' '}
                            <strong className="text-slate-900 dark:text-white">
                              {formatBytes(item.result.resultBytes)}
                            </strong>
                          </p>
                          {item.result.note && (
                            <p className="pt-0.5 text-[11px] text-amber-600 dark:text-amber-400">
                              {item.result.note}
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="mt-1 space-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                          <p>
                            Asli: {formatBytes(item.file.size)}
                            {item.origWidth > 0
                              ? ` (${item.origWidth}x${item.origHeight} px)`
                              : ''}
                          </p>
                          {estimate && (
                            <p className="text-[11px] font-semibold text-[#2B82F6]">
                              Target {scale}x: {estimate.width}x{estimate.height} px
                              {estimate.wasCapped ? ' (dibatasi otomatis)' : ''}
                            </p>
                          )}
                        </div>
                      )}

                      {item.error && (
                        <p className="mt-1.5 flex items-center gap-1 text-xs text-red-600 dark:text-red-400">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                          <span>{item.error}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {item.result && (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => openCompareModal(item)}
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-900 transition-colors hover:border-[#2B82F6] hover:bg-blue-50 hover:text-[#2B82F6] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        <span>Bandingkan HD</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadBlob(item.result!.blob, item.result!.filename)}
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-slate-950 text-xs font-bold text-white transition-colors hover:bg-slate-800 dark:bg-white dark:text-slate-950"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span className="truncate px-1">Unduh</span>
                      </button>
                    </div>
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

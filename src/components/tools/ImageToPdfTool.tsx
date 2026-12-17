import { useEffect, useState } from 'react';
import { AlertCircle, ArrowDown, ArrowUp, Download, Loader2, Trash2, ZoomIn } from 'lucide-react';
import { DropZone } from '../DropZone';
import { PreviewModal, PreviewModalData } from '../PreviewModal';
import { imagesToPdf, ImageToPdfOptions } from '../../lib/pdfEngine';
import { downloadBlob, formatBytes } from '../../lib/format';

interface QueuedImage {
  id: string;
  file: File;
  previewUrl: string;
}

export function ImageToPdfTool() {
  const [images, setImages] = useState<QueuedImage[]>([]);
  const [options, setOptions] = useState<ImageToPdfOptions>({
    pageSize: 'a4',
    orientation: 'auto',
    marginPt: 16,
  });
  const [filename, setFilename] = useState('filesohib-gabungan.pdf');
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState({ label: '', percent: 0 });
  const [error, setError] = useState<string | null>(null);
  const [outputBlob, setOutputBlob] = useState<Blob | null>(null);
  const [modalPreview, setModalPreview] = useState<PreviewModalData | null>(null);

  useEffect(() => {
    return () => {
      images.forEach((img) => URL.revokeObjectURL(img.previewUrl));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addFiles = (files: File[]) => {
    const valid = files.filter((f) => f.type.startsWith('image/'));
    if (valid.length === 0) {
      setError('Pilih file gambar berformat JPG, PNG, atau WebP.');
      return;
    }
    setError(null);
    setOutputBlob(null);
    setImages((prev) => [
      ...prev,
      ...valid.map((file) => ({
        id: `${file.name}-${crypto.randomUUID()}`,
        file,
        previewUrl: URL.createObjectURL(file),
      })),
    ]);
  };

  const moveItem = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= images.length) return;
    setOutputBlob(null);
    setImages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const removeItem = (id: string) => {
    setOutputBlob(null);
    setImages((prev) => {
      const found = prev.find((i) => i.id === id);
      if (found) URL.revokeObjectURL(found.previewUrl);
      return prev.filter((i) => i.id !== id);
    });
  };

  const handleGenerate = async () => {
    if (images.length === 0) return;
    setLoading(true);
    setError(null);
    try {
      const blob = await imagesToPdf(
        images.map((i) => i.file),
        options,
        (label, percent) => setProgress({ label, percent })
      );
      setOutputBlob(blob);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat PDF dari gambar.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <DropZone
        accept="image/jpeg,image/png,image/webp"
        multiple
        compact={images.length > 0}
        title={
          images.length > 0
            ? 'Tambah gambar lagi ke daftar halaman PDF'
            : 'Tarik beberapa gambar (JPG, PNG, WebP) untuk dijadikan PDF'
        }
        subtitle="Urutkan halaman sesuai keinginan, atur ukuran kertas A4 atau sesuai gambar, lalu ekspor."
        onFiles={addFiles}
      />

      {images.length > 0 && (
        <>
          {/* Layout Options */}
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-3 dark:border-slate-700/80 dark:bg-slate-900/50">
            <label className="block">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Ukuran Kertas
              </span>
              <select
                value={options.pageSize}
                onChange={(e) =>
                  setOptions((o) => ({
                    ...o,
                    pageSize: e.target.value as ImageToPdfOptions['pageSize'],
                  }))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="a4">A4 (Standar Dokumen)</option>
                <option value="letter">Letter</option>
                <option value="fit">Sesuai Ukuran Gambar</option>
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Orientasi Halaman
              </span>
              <select
                value={options.orientation}
                disabled={options.pageSize === 'fit'}
                onChange={(e) =>
                  setOptions((o) => ({
                    ...o,
                    orientation: e.target.value as ImageToPdfOptions['orientation'],
                  }))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-900 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="auto">Otomatis sesuai foto</option>
                <option value="portrait">Portrait (Tegak)</option>
                <option value="landscape">Landscape (Mendatar)</option>
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Margin Halaman
              </span>
              <select
                value={options.marginPt}
                onChange={(e) => setOptions((o) => ({ ...o, marginPt: Number(e.target.value) }))}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value={0}>Tanpa Margin (0 pt)</option>
                <option value={16}>Tipis (16 pt)</option>
                <option value={32}>Sedang (32 pt)</option>
              </select>
            </label>
          </div>

          {/* Ordered Image List */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Urutan Halaman ({images.length} gambar)
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {images.map((img, idx) => (
                <div
                  key={img.id}
                  className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700/80 dark:bg-slate-900/60"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setModalPreview({
                          kind: 'image',
                          title: img.file.name,
                          afterUrl: img.previewUrl,
                          dimensionsLabel: `Halaman ${idx + 1} (${formatBytes(img.file.size)})`,
                        })
                      }
                      aria-label={`Perbesar pratinjau ${img.file.name}`}
                      className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700"
                    >
                      <img
                        src={img.previewUrl}
                        alt={img.file.name}
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute bottom-0.5 right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-slate-950/70 text-white">
                        <ZoomIn className="h-3 w-3" />
                      </span>
                    </button>
                    <div className="min-w-0 flex-1">
                      <p
                        title={img.file.name}
                        className="truncate text-xs font-bold text-slate-900 dark:text-white"
                      >
                        {img.file.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {formatBytes(img.file.size)}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 sm:flex sm:items-center sm:gap-1">
                    <button
                      type="button"
                      onClick={() => moveItem(idx, -1)}
                      disabled={idx === 0}
                      aria-label="Pindah ke atas"
                      className="flex h-10 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 disabled:opacity-35 sm:h-9 sm:w-9 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveItem(idx, 1)}
                      disabled={idx === images.length - 1}
                      aria-label="Pindah ke bawah"
                      className="flex h-10 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 disabled:opacity-35 sm:h-9 sm:w-9 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeItem(img.id)}
                      aria-label={`Hapus ${img.file.name}`}
                      className="flex h-10 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 sm:h-9 sm:w-9 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-red-900 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Output Name + Generate */}
          <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700/80 dark:bg-slate-900/50">
            <label className="w-full sm:min-w-[220px] sm:flex-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Nama File Output
              </span>
              <input
                type="text"
                value={filename}
                onChange={(e) => setFilename(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </label>

            <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
              <button
                type="button"
                onClick={handleGenerate}
                disabled={loading}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#2B82F6] px-7 text-sm font-bold text-white hover:bg-blue-600 disabled:opacity-60 sm:w-auto"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{progress.label || 'Membuat PDF...'}</span>
                  </>
                ) : (
                  <span>Buat PDF ({images.length} hal)</span>
                )}
              </button>

              {outputBlob && (
                <button
                  type="button"
                  onClick={() =>
                    downloadBlob(
                      outputBlob,
                      filename.toLowerCase().endsWith('.pdf') ? filename : `${filename}.pdf`
                    )
                  }
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-slate-950 px-6 text-sm font-bold text-white hover:bg-slate-800 sm:w-auto dark:bg-white dark:text-slate-950"
                >
                  <Download className="h-4 w-4" />
                  <span>Unduh PDF ({formatBytes(outputBlob.size)})</span>
                </button>
              )}
            </div>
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
          <PreviewModal data={modalPreview} onClose={() => setModalPreview(null)} />
        </>
      )}
    </div>
  );
}

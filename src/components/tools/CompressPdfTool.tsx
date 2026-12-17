import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, Eye, FileText, Loader2, RotateCcw } from 'lucide-react';
import { DropZone } from '../DropZone';
import { PreviewModal, PreviewModalData } from '../PreviewModal';
import { SizeRangeSelector, TargetSizeState } from '../SizeRangeSelector';
import {
  compressPdfToTarget,
  CompressPdfResult,
  loadPdfFirstPagePreview,
} from '../../lib/pdfEngine';
import { calcSavingsPercent, downloadBlob, formatBytes } from '../../lib/format';

export function CompressPdfTool() {
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<'target' | 'lossless'>('target');
  const [target, setTarget] = useState<TargetSizeState>({
    presetId: 'under-500',
    minKB: 200,
    maxKB: 500,
    unit: 'KB',
  });
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState({ label: '', percent: 0 });
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CompressPdfResult | null>(null);
  const [modalPreview, setModalPreview] = useState<PreviewModalData | null>(null);
  const [coverThumb, setCoverThumb] = useState<{ url: string; pageCount: number } | null>(null);

  useEffect(() => {
    return () => {
      if (coverThumb) URL.revokeObjectURL(coverThumb.url);
    };
  }, [coverThumb]);

  const handleSelectFiles = async (files: File[]) => {
    const picked = files[0];
    if (!picked) return;
    if (picked.type !== 'application/pdf' && !picked.name.toLowerCase().endsWith('.pdf')) {
      setError('File harus berformat PDF (.pdf).');
      return;
    }
    setFile(picked);
    setResult(null);
    setError(null);
    setModalPreview(null);
    if (coverThumb) {
      URL.revokeObjectURL(coverThumb.url);
      setCoverThumb(null);
    }
    try {
      const thumb = await loadPdfFirstPagePreview(picked);
      setCoverThumb({ url: thumb.thumbnailUrl, pageCount: thumb.pageCount });
    } catch {
      // Fallback silently to icon if thumbnail fails
    }
  };

  const handleCompress = async () => {
    if (!file) return;
    setLoading(true);
    setError(null);
    setResult(null);
    setProgress({ label: 'Memulai kompresi PDF...', percent: 5 });

    try {
      const res = await compressPdfToTarget(
        file,
        {
          mode,
          minBytes: target.minKB * 1024,
          maxBytes: target.maxKB * 1024,
        },
        (label, percent) => setProgress({ label, percent })
      );
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat mengompres PDF.');
    } finally {
      setLoading(false);
    }
  };

  const savings = result ? calcSavingsPercent(result.originalBytes, result.resultBytes) : 0;

  return (
    <div className="space-y-6">
      {!file ? (
        <DropZone
          accept="application/pdf,.pdf"
          title="Tarik file PDF ke sini atau klik untuk memilih"
          subtitle="Mendukung kompresi dengan target rentang KB/MB atau mode optimasi ringan."
          onFiles={handleSelectFiles}
        />
      ) : (
        <div className="space-y-6">
          {/* Selected File Bar with Fast Cover Preview */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700/80 dark:bg-slate-900/60">
            <div className="flex min-w-0 flex-1 items-center gap-3.5">
              {coverThumb ? (
                <button
                  type="button"
                  onClick={() =>
                    setModalPreview({
                      kind: 'pdf',
                      title: file.name,
                      blob: file,
                      subtitle: `File asli (${formatBytes(file.size)})`,
                    })
                  }
                  aria-label={`Lihat pratinjau ${file.name}`}
                  className="shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 p-0.5 transition-transform hover:scale-105 dark:border-slate-700 dark:bg-slate-800"
                >
                  <img
                    src={coverThumb.url}
                    alt={`Pratinjau halaman 1 ${file.name}`}
                    className="h-16 w-12 object-contain"
                  />
                </button>
              ) : (
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#2B82F6] dark:bg-blue-950/60">
                  <FileText className="h-5 w-5" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p
                  title={file.name}
                  className="truncate text-sm font-bold text-slate-950 dark:text-white"
                >
                  {file.name}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Ukuran asli:{' '}
                  <strong className="text-slate-800 dark:text-slate-200">
                    {formatBytes(file.size)}
                  </strong>
                  {coverThumb ? `, ${coverThumb.pageCount} halaman` : ''}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (coverThumb) URL.revokeObjectURL(coverThumb.url);
                setCoverThumb(null);
                setFile(null);
                setResult(null);
                setError(null);
              }}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 text-xs font-bold text-slate-800 shadow-2xs transition-colors hover:border-slate-400 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Ganti File
            </button>
          </div>

          {/* Mode Selector */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setMode('target')}
              className={`rounded-2xl border p-4 text-left transition-all ${
                mode === 'target'
                  ? 'border-[#2B82F6] bg-blue-50/60 dark:bg-blue-950/30'
                  : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900/50'
              }`}
            >
              <p className="text-sm font-bold text-slate-950 dark:text-white">
                Mode Target Rentang Ukuran (KB / MB)
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Pilih preset atau rentang ukuran sendiri. Ideal untuk syarat upload CPNS, lamaran, dan berkas scan.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setMode('lossless')}
              className={`rounded-2xl border p-4 text-left transition-all ${
                mode === 'lossless'
                  ? 'border-[#2B82F6] bg-blue-50/60 dark:bg-blue-950/30'
                  : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900/50'
              }`}
            >
              <p className="text-sm font-bold text-slate-950 dark:text-white">
                Mode Ringan (Teks Tetap Bisa Diseleksi)
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Membersihkan metadata dan mengoptimasi struktur objek PDF tanpa rasterisasi halaman.
              </p>
            </button>
          </div>

          {/* Target Range Controls */}
          {mode === 'target' && <SizeRangeSelector value={target} onChange={setTarget} />}

          {/* Action Button */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleCompress}
              disabled={loading}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#2B82F6] px-7 text-sm font-bold text-white shadow-sm transition-colors hover:bg-blue-600 active:scale-[0.99] disabled:opacity-60 sm:w-auto"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Memproses PDF...</span>
                </>
              ) : (
                <span>Kompres PDF Sekarang</span>
              )}
            </button>
          </div>

          {/* Loading Progress */}
          {loading && (
            <div className="rounded-2xl border border-blue-100 bg-blue-50/60 p-4 dark:border-blue-900/60 dark:bg-blue-950/30">
              <div className="flex items-center justify-between text-xs font-semibold text-blue-800 dark:text-blue-200">
                <span>{progress.label}</span>
                <span>{progress.percent}%</span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-blue-200/70 dark:bg-blue-900">
                <div
                  className="h-full rounded-full bg-[#2B82F6] transition-all duration-300"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
            </div>
          )}

          {/* Error State */}
          {error && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{error}</p>
            </div>
          )}

          {/* Result Card */}
          {result && (
            <div className="rounded-3xl border border-emerald-200 bg-emerald-50/60 p-5 dark:border-emerald-900/60 dark:bg-emerald-950/20">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <div>
                    <p className="text-base font-bold text-slate-950 dark:text-white">
                      Kompresi Selesai ({result.pageCount} halaman)
                    </p>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                      {formatBytes(result.originalBytes)} &rarr;{' '}
                      <strong className="text-emerald-700 dark:text-emerald-300">
                        {formatBytes(result.resultBytes)}
                      </strong>{' '}
                      {savings > 0 ? `(Hemat ${savings}%)` : '(Sudah sangat ringkas)'}
                      {result.dpiUsed ? `, ${result.dpiUsed} DPI, Kualitas ${Math.round((result.qualityUsed ?? 0) * 100)}%` : ''}
                      {result.preservedLinks && result.preservedLinks > 0
                        ? `, ${result.preservedLinks} tautan aktif dipertahankan`
                        : ''}
                    </p>
                    {result.note && (
                      <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                        Catatan: {result.note}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
                  <button
                    type="button"
                    onClick={() =>
                      setModalPreview({
                        kind: 'pdf',
                        title: result.filename,
                        blob: result.blob,
                        subtitle: `${formatBytes(result.resultBytes)} (${result.pageCount} halaman)`,
                      })
                    }
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-slate-300 bg-white px-4 text-xs font-bold text-slate-900 shadow-2xs hover:bg-slate-50 sm:w-auto dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <Eye className="h-4 w-4" />
                    Lihat Pratinjau
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadBlob(result.blob, result.filename)}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-slate-950 px-5 text-xs font-bold text-white hover:bg-slate-800 sm:w-auto dark:bg-white dark:text-slate-950"
                  >
                    <Download className="h-4 w-4" />
                    Unduh PDF
                  </button>
                </div>
              </div>
            </div>
          )}

          <PreviewModal data={modalPreview} onClose={() => setModalPreview(null)} />
        </div>
      )}
    </div>
  );
}

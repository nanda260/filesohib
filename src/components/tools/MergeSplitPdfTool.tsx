import { useState } from 'react';
import {
  AlertCircle,
  Archive,
  ArrowDown,
  ArrowUp,
  Download,
  FileText,
  Loader2,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { DropZone } from '../DropZone';
import { mergePdfs, splitPdf } from '../../lib/pdfEngine';
import { downloadAsZip, downloadBlob, formatBytes, stripExtension } from '../../lib/format';
import { PDFDocument } from 'pdf-lib';

interface MergeFileItem {
  id: string;
  file: File;
}

export function MergeSplitPdfTool() {
  const [tab, setTab] = useState<'merge' | 'split'>('merge');

  // Merge state
  const [mergeFiles, setMergeFiles] = useState<MergeFileItem[]>([]);
  const [mergeFilename, setMergeFilename] = useState('filesohib-gabung.pdf');
  const [mergeLoading, setMergeLoading] = useState(false);
  const [mergeResult, setMergeResult] = useState<{ blob: Blob; totalPages: number } | null>(null);
  const [mergeError, setMergeError] = useState<string | null>(null);

  // Split state
  const [splitFile, setSplitFile] = useState<File | null>(null);
  const [splitTotalPages, setSplitTotalPages] = useState<number>(0);
  const [rangeInput, setRangeInput] = useState('');
  const [splitMode, setSplitMode] = useState<'extract-one' | 'each-page'>('extract-one');
  const [splitLoading, setSplitLoading] = useState(false);
  const [splitResults, setSplitResults] = useState<{ name: string; blob: Blob; pageCount: number }[]>([]);
  const [splitError, setSplitError] = useState<string | null>(null);

  const addMergeFiles = (files: File[]) => {
    const valid = files.filter((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));
    if (valid.length === 0) {
      setMergeError('Pilih file berformat PDF.');
      return;
    }
    setMergeError(null);
    setMergeResult(null);
    setMergeFiles((prev) => [
      ...prev,
      ...valid.map((file) => ({ id: `${file.name}-${crypto.randomUUID()}`, file })),
    ]);
  };

  const moveMergeFile = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= mergeFiles.length) return;
    setMergeResult(null);
    setMergeFiles((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const handleMerge = async () => {
    setMergeLoading(true);
    setMergeError(null);
    try {
      const res = await mergePdfs(mergeFiles.map((f) => f.file));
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
    setSplitError(null);
    setSplitResults([]);
    setSplitFile(picked);
    try {
      const buf = await picked.arrayBuffer();
      const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
      const count = doc.getPageCount();
      setSplitTotalPages(count);
      setRangeInput(count > 1 ? `1-${Math.min(2, count)}` : '1');
    } catch {
      setSplitTotalPages(0);
      setSplitError('Tidak dapat membaca jumlah halaman PDF ini.');
    }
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
                : 'Tarik 2 atau lebih file PDF untuk digabungkan'
            }
            subtitle="Atur urutan file PDF sesuai keinginan lalu gabungkan menjadi satu dokumen."
            onFiles={addMergeFiles}
          />

          {mergeFiles.length > 0 && (
            <>
              <div className="space-y-2.5">
                {mergeFiles.map((item, idx) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-700/80 dark:bg-slate-900/60"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-[#2B82F6] dark:bg-blue-950/60">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                          {item.file.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {formatBytes(item.file.size)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveMergeFile(idx, -1)}
                        disabled={idx === 0}
                        aria-label="Naikkan urutan"
                        className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 disabled:opacity-35 sm:h-9 sm:w-9 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveMergeFile(idx, 1)}
                        disabled={idx === mergeFiles.length - 1}
                        aria-label="Turunkan urutan"
                        className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 disabled:opacity-35 sm:h-9 sm:w-9 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMergeResult(null);
                          setMergeFiles((prev) => prev.filter((f) => f.id !== item.id));
                        }}
                        aria-label={`Hapus ${item.file.name}`}
                        className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 sm:h-9 sm:w-9 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-red-900 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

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

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleMerge}
                    disabled={mergeLoading || mergeFiles.length < 2}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#2B82F6] px-7 text-sm font-bold text-white hover:bg-blue-600 disabled:opacity-50"
                  >
                    {mergeLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Menggabungkan...</span>
                      </>
                    ) : (
                      <span>Gabung {mergeFiles.length} PDF</span>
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
                      className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-slate-950 px-6 text-sm font-bold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950"
                    >
                      <Download className="h-4 w-4" />
                      <span>
                        Unduh ({mergeResult.totalPages} hal • {formatBytes(mergeResult.blob.size)})
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </>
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
                <div className="flex items-center gap-3.5">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#2B82F6] dark:bg-blue-950/60">
                    <FileText className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-slate-950 dark:text-white">
                      {splitFile.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {splitTotalPages} halaman • {formatBytes(splitFile.size)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSplitFile(null);
                    setSplitResults([]);
                    setSplitError(null);
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 text-xs font-bold text-slate-800 shadow-2xs transition-colors hover:border-slate-400 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Ganti File
                </button>
              </div>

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
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#2B82F6] px-7 text-sm font-bold text-white hover:bg-blue-600 disabled:opacity-60"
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
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-slate-950 px-6 text-sm font-bold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950"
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
                          {res.pageCount} halaman • {formatBytes(res.blob.size)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => downloadBlob(res.blob, res.name)}
                        className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full bg-slate-950 px-4 text-xs font-bold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950"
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

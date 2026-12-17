import { useRef, useState } from 'react';
import { Upload } from 'lucide-react';

interface DropZoneProps {
  accept: string;
  multiple?: boolean;
  title: string;
  subtitle: string;
  onFiles: (files: File[]) => void;
  compact?: boolean;
}

export function DropZone({
  accept,
  multiple = false,
  title,
  subtitle,
  onFiles,
  compact = false,
}: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const arr = Array.from(fileList);
    onFiles(multiple ? arr : [arr[0]]);
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => inputRef.current?.click()}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
      className={`group flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed text-center transition-colors active:scale-[0.99] sm:rounded-3xl ${
        compact ? 'px-4 py-5 sm:px-5 sm:py-6' : 'px-5 py-9 sm:px-6 sm:py-14'
      } ${
        isDragging
          ? 'border-[#2B82F6] bg-blue-50/70 dark:bg-blue-950/30'
          : 'border-slate-200 bg-[#F7F9FC] hover:border-[#2B82F6]/60 hover:bg-blue-50/30 dark:border-slate-700/80 dark:bg-[#121824] dark:hover:border-[#2B82F6]/70'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        onChange={(e) => handleFiles(e.target.files)}
        className="hidden"
        aria-label={title}
      />

      <div
        className={`flex items-center justify-center rounded-2xl bg-white text-[#2B82F6] shadow-sm transition-transform group-hover:scale-105 dark:bg-slate-800 ${
          compact ? 'mb-3 h-11 w-11' : 'mb-4 h-14 w-14'
        }`}
      >
        <Upload className={compact ? 'h-5 w-5' : 'h-6 w-6'} />
      </div>

      <p className={`font-bold text-slate-900 dark:text-white ${compact ? 'text-sm' : 'text-base sm:text-lg'}`}>
        {title}
      </p>
      <p className="mt-1 max-w-md text-xs text-slate-600 sm:text-sm dark:text-slate-400">
        {subtitle}
      </p>

      <span className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-[#2B82F6] px-5 text-xs font-semibold text-white transition-colors group-hover:bg-blue-600">
        Pilih File dari Perangkat
      </span>
    </div>
  );
}

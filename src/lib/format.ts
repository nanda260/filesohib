import JSZip from 'jszip';

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb >= 100 ? Math.round(kb) : kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export function calcSavingsPercent(originalBytes: number, resultBytes: number): number {
  if (originalBytes <= 0) return 0;
  return Math.round(((originalBytes - resultBytes) / originalBytes) * 100);
}

export function stripExtension(filename: string): string {
  return filename.replace(/\.[^/.]+$/, '');
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function downloadAsZip(
  items: { name: string; blob: Blob }[],
  zipFilename: string
): Promise<void> {
  const zip = new JSZip();
  const usedNames = new Map<string, number>();

  for (const item of items) {
    let safeName = item.name;
    const count = usedNames.get(safeName) ?? 0;
    if (count > 0) {
      const dotIndex = safeName.lastIndexOf('.');
      if (dotIndex > 0) {
        safeName = `${safeName.slice(0, dotIndex)}-${count + 1}${safeName.slice(dotIndex)}`;
      } else {
        safeName = `${safeName}-${count + 1}`;
      }
    }
    usedNames.set(item.name, count + 1);
    zip.file(safeName, item.blob);
  }

  const content = await zip.generateAsync({ type: 'blob' });
  downloadBlob(content, zipFilename);
}

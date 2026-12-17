export type ToolId =
  | 'compress-pdf'
  | 'compress-image'
  | 'image-to-pdf'
  | 'pdf-to-image'
  | 'merge-split-pdf'
  | 'organize-pdf'
  | 'convert-resize-image'
  | 'upscale-image';

export type ToolCategory = 'PDF' | 'Gambar' | 'Konversi';

export interface CategoryMeta {
  id: ToolCategory;
  slug: string;
  label: string;
  shortLabel: string;
  description: string;
  badgeClass: string;
  dotClass: string;
  surfaceClass: string;
  defaultTool: ToolId;
}

export const TOOL_CATEGORIES: CategoryMeta[] = [
  {
    id: 'PDF',
    slug: 'kategori-pdf',
    label: 'Alat PDF',
    shortLabel: 'PDF',
    description: 'Kompres PDF sesuai rentang ukuran KB/MB, gabung beberapa dokumen, pisah halaman, hingga putar dan susun ulang.',
    badgeClass: 'bg-[#2B82F6] text-white',
    dotClass: 'bg-[#2B82F6]',
    surfaceClass: 'bg-blue-50/70 text-[#2B82F6] dark:bg-blue-950/50 dark:text-blue-300',
    defaultTool: 'compress-pdf',
  },
  {
    id: 'Gambar',
    slug: 'kategori-gambar',
    label: 'Alat Gambar',
    shortLabel: 'Gambar',
    description: 'Kecilkan ukuran foto sesuai batas portal, perbesar resolusi hingga 4x lebih HD, ubah format JPG/PNG/WebP, dan atur dimensi piksel secara massal.',
    badgeClass: 'bg-teal-600 text-white dark:bg-teal-500',
    dotClass: 'bg-teal-500',
    surfaceClass: 'bg-teal-50/80 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300',
    defaultTool: 'compress-image',
  },
  {
    id: 'Konversi',
    slug: 'kategori-konversi',
    label: 'Konversi PDF & Gambar',
    shortLabel: 'Konversi',
    description: 'Ubah banyak foto menjadi satu berkas PDF yang rapi, atau ekstrak halaman PDF menjadi gambar resolusi tinggi.',
    badgeClass: 'bg-indigo-600 text-white dark:bg-indigo-500',
    dotClass: 'bg-indigo-500',
    surfaceClass: 'bg-indigo-50/80 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300',
    defaultTool: 'image-to-pdf',
  },
];

export interface ToolDefinition {
  id: ToolId;
  title: string;
  shortTitle: string;
  category: ToolCategory;
  badge: string;
  subtitle: string;
  description: string;
  accentTone: 'sky' | 'indigo' | 'teal' | 'amber' | 'slate';
}

export interface SizePreset {
  id: string;
  label: string;
  hint: string;
  minKB: number;
  maxKB: number;
}

export const SIZE_PRESETS: SizePreset[] = [
  { id: 'under-200', label: '< 200 KB', hint: 'Pas foto / KTP / CPNS', minKB: 80, maxKB: 200 },
  { id: 'under-500', label: '< 500 KB', hint: 'CV / Surat lamaran', minKB: 200, maxKB: 500 },
  { id: 'under-1mb', label: '< 1 MB', hint: 'Berkas ijazah / portal', minKB: 500, maxKB: 1024 },
  { id: 'under-2mb', label: '< 2 MB', hint: 'Dokumen banyak halaman', minKB: 1024, maxKB: 2048 },
];

export const TOOLS: ToolDefinition[] = [
  {
    id: 'compress-pdf',
    title: 'Kompres PDF',
    shortTitle: 'Kompres PDF',
    category: 'PDF',
    badge: 'Target KB/MB',
    subtitle: 'Pilih rentang ukuran file yang kamu mau',
    description: 'Kecilkan ukuran PDF sesuai batas portal CPNS, lamaran kerja, atau rentang KB/MB pilihanmu.',
    accentTone: 'sky',
  },
  {
    id: 'merge-split-pdf',
    title: 'Gabung & Pisah PDF',
    shortTitle: 'Gabung & Pisah',
    category: 'PDF',
    badge: 'Merge / Split',
    subtitle: 'Satukan berkas atau ambil halaman tertentu',
    description: 'Gabungkan beberapa PDF dalam urutan pilihanmu, atau ekstrak rentang halaman seperti 1-3, 5.',
    accentTone: 'sky',
  },
  {
    id: 'organize-pdf',
    title: 'Atur Halaman PDF',
    shortTitle: 'Atur Halaman',
    category: 'PDF',
    badge: 'Putar & Susun',
    subtitle: 'Putar, hapus, dan geser urutan halaman',
    description: 'Lihat pratinjau thumbnail setiap halaman PDF, putar yang miring, hapus, lalu simpan ulang.',
    accentTone: 'slate',
  },
  {
    id: 'compress-image',
    title: 'Kompres Gambar',
    shortTitle: 'Kompres Gambar',
    category: 'Gambar',
    badge: 'Batch ZIP',
    subtitle: 'Target ukuran presisi untuk banyak foto',
    description: 'Kompres JPG, PNG, dan WebP sekaligus agar pas di target ukuran dengan kualitas tetap tajam.',
    accentTone: 'teal',
  },
  {
    id: 'convert-resize-image',
    title: 'Konversi & Resize Gambar',
    shortTitle: 'Konversi & Resize',
    category: 'Gambar',
    badge: 'JPG / PNG / WebP',
    subtitle: 'Ubah format dan dimensi piksel dengan presisi',
    description: 'Ubah format gambar secara massal dan atur lebar atau tinggi piksel dengan kunci rasio aspek.',
    accentTone: 'teal',
  },
  {
    id: 'upscale-image',
    title: 'Scale Up / HD Gambar',
    shortTitle: 'HD Gambar',
    category: 'Gambar',
    badge: '2x / 3x / 4x',
    subtitle: 'Perbesar resolusi & tajamkan detail foto',
    description: 'Perbesar dimensi gambar hingga 4x lebih tajam dengan interpolasi Lanczos-3, reduksi noise, dan penajaman detail lokal.',
    accentTone: 'teal',
  },
  {
    id: 'image-to-pdf',
    title: 'Image ke PDF',
    shortTitle: 'Image ke PDF',
    category: 'Konversi',
    badge: 'Multi Foto',
    subtitle: 'Gabung banyak foto jadi satu dokumen PDF',
    description: 'Susun urutan gambar, pilih ukuran kertas A4 atau sesuai foto, dan atur margin rapi.',
    accentTone: 'indigo',
  },
  {
    id: 'pdf-to-image',
    title: 'PDF ke Image',
    shortTitle: 'PDF ke Image',
    category: 'Konversi',
    badge: 'JPG / PNG / WebP',
    subtitle: 'Ubah tiap halaman PDF jadi gambar tajam',
    description: 'Ekstrak semua atau sebagian halaman PDF ke gambar beresolusi tinggi, unduh satuan atau ZIP.',
    accentTone: 'amber',
  },
];

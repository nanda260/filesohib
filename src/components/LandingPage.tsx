import {
  ArrowRight,
  ArrowUpRight,
  FileDown,
  FileImage,
  FileStack,
  ImageDown,
  Layers,
  Minimize2,
  Sliders,
} from 'lucide-react';
import { TOOLS, ToolCategory, ToolId } from '../types/tools';

interface LandingPageProps {
  onSelectTool: (tool: ToolId) => void;
}

function PdfFileEmblem({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 56 56" fill="none" className={className} aria-hidden="true">
      <path
        d="M13 8C13 5.79086 14.7909 4 17 4H33L45 16V48C45 50.2091 43.2091 52 41 52H17C14.7909 52 13 50.2091 13 48V8Z"
        className="fill-blue-50 stroke-[#2B82F6] dark:fill-blue-950/70 dark:stroke-[#38BDF8]"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M33 4V14C33 15.1046 33.8954 16 35 16H45"
        className="stroke-[#2B82F6] dark:stroke-[#38BDF8]"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <rect x="8" y="25" width="32" height="15" rx="5" className="fill-[#2B82F6]" />
      <text
        x="24"
        y="35.5"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="10"
        fontWeight="800"
        fontFamily="Plus Jakarta Sans, sans-serif"
      >
        PDF
      </text>
    </svg>
  );
}

function ImageFileEmblem({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 56 56" fill="none" className={className} aria-hidden="true">
      <rect
        x="7"
        y="9"
        width="42"
        height="38"
        rx="9"
        className="fill-sky-50 stroke-[#2B82F6] dark:fill-sky-950/60 dark:stroke-[#38BDF8]"
        strokeWidth="2.4"
      />
      <circle cx="20" cy="21" r="4" className="fill-[#38BDF8]" />
      <path
        d="M11 40L21.5 29.5C22.6716 28.3284 24.5711 28.3284 25.7426 29.5L31.5 35.2574C32.6716 36.4289 34.5711 36.4289 35.7426 35.2574L39.5 31.5C40.6716 30.3284 42.5711 30.3284 43.7426 31.5L48 35.7574V40C48 43.866 44.866 47 41 47H15C11.8 47 11 43.5 11 40Z"
        className="fill-[#2B82F6]"
      />
    </svg>
  );
}

export function LandingPage({ onSelectTool }: LandingPageProps) {
  const pdfTools = TOOLS.filter((t) => t.category === 'PDF');
  const imageTools = TOOLS.filter((t) => t.category === 'Gambar');
  const convertTools = TOOLS.filter((t) => t.category === 'Konversi');

  const categoryCards: {
    id: ToolCategory;
    title: string;
    description: string;
    featured?: boolean;
    defaultTool: ToolId;
    tools: typeof TOOLS;
  }[] = [
    {
      id: 'PDF',
      title: 'Alat PDF',
      description: 'Untuk kompres target KB/MB, gabung, pisah, dan atur halaman dokumen PDF.',
      defaultTool: 'compress-pdf',
      tools: pdfTools,
    },
    {
      id: 'Gambar',
      title: 'Alat Gambar',
      description: 'Untuk kompres banyak foto ke target ukuran, ubah format, dan resize piksel.',
      featured: true,
      defaultTool: 'compress-image',
      tools: imageTools,
    },
    {
      id: 'Konversi',
      title: 'Konversi File',
      description: 'Untuk ubah banyak foto jadi satu PDF atau ekstrak halaman PDF jadi gambar.',
      defaultTool: 'image-to-pdf',
      tools: convertTools,
    },
  ];

  const getToolIcon = (id: ToolId) => {
    switch (id) {
      case 'compress-pdf':
        return <FileDown className="h-4 w-4" />;
      case 'merge-split-pdf':
        return <FileStack className="h-4 w-4" />;
      case 'organize-pdf':
        return <Sliders className="h-4 w-4" />;
      case 'compress-image':
        return <ImageDown className="h-4 w-4" />;
      case 'convert-resize-image':
        return <Minimize2 className="h-4 w-4" />;
      case 'image-to-pdf':
        return <FileImage className="h-4 w-4" />;
      case 'pdf-to-image':
        return <Layers className="h-4 w-4" />;
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 pb-12 pt-7 sm:px-6 sm:pb-16 sm:pt-14">
      {/* HERO: Centered Editorial Headline with Mobile-Register Scale */}
      <section className="relative mx-auto max-w-4xl text-center">
        <PdfFileEmblem className="pointer-events-none absolute -top-3 right-3 hidden h-14 w-14 rotate-12 drop-shadow-xs md:block lg:right-10" />
        <ImageFileEmblem className="pointer-events-none absolute bottom-1 left-3 hidden h-13 w-13 -rotate-12 drop-shadow-xs md:block lg:left-10" />

        <h1 className="text-[2rem] font-extrabold leading-[1.14] tracking-tight text-slate-950 sm:text-5xl md:text-6xl dark:text-white">
          <span className="block">Kelola Semua</span>
          <span className="mt-1 inline-flex flex-wrap items-center justify-center gap-2 sm:gap-3.5">
            <span>File</span>
            <button
              type="button"
              onClick={() => onSelectTool('compress-pdf')}
              aria-label="Mulai kompres file"
              className="inline-flex h-8 w-12 items-center justify-center rounded-full bg-[#38BDF8] text-slate-950 transition-transform hover:scale-105 hover:bg-[#2B82F6] hover:text-white active:scale-95 sm:h-11 sm:w-20"
            >
              <ArrowRight className="h-4 w-4 stroke-[2.5] sm:h-6 sm:w-6" />
            </button>
            <span>Jadi Lebih</span>
          </span>
          <span className="mt-1 block">Cepat &amp; Ringkas</span>
        </h1>
      </section>

      {/* SUB-HERO ROW: Reflows cleanly on mobile (centered/stacked) -> split on sm+ */}
      <section className="mx-auto mt-7 flex max-w-5xl flex-col items-stretch justify-between gap-4 sm:mt-10 sm:flex-row sm:items-center sm:gap-6 sm:px-1">
        <div className="text-center sm:text-left">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Kelola dokumen harian lebih praktis
          </p>
          <div className="mt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 sm:block">
            <p className="text-sm font-extrabold tracking-tight text-slate-950 dark:text-white">
              7 ALAT PDF &amp; GAMBAR
            </p>
            <p className="text-sm font-extrabold tracking-tight text-[#2B82F6]">
              TARGET RENTANG KB / MB
            </p>
          </div>
        </div>

        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => onSelectTool('compress-pdf')}
            className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-full border-[1.5px] border-[#38BDF8] bg-white px-6 text-sm font-bold text-slate-950 transition-colors hover:bg-blue-50 active:scale-[0.98] sm:flex-none dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800"
          >
            Mulai Sekarang
          </button>
          <button
            type="button"
            onClick={() => onSelectTool('compress-pdf')}
            aria-label="Buka alat Kompres PDF"
            className="inline-flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-full bg-[#38BDF8] text-slate-950 transition-colors hover:bg-[#2B82F6] hover:text-white active:scale-95"
          >
            <ArrowUpRight className="h-5 w-5 stroke-[2.3]" />
          </button>
        </div>
      </section>

      {/* SIGNATURE 5-PILLAR SHOWCASE — 3 responsive states:
          Phone (<640px): Featured banner first + 2x2 compact grid
          Tablet (640-1023px): Clean 2-col / 3-col balanced grid
          Desktop (1024px+): Stepped 5-pillar pyramid */}
      <section
        aria-label="Pintasan alat unggulan"
        className="mx-auto mt-7 grid max-w-5xl grid-cols-2 gap-3 sm:mt-10 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-5 lg:items-center lg:gap-4"
      >
        {/* Pillar 1: Kompres PDF */}
        <button
          type="button"
          onClick={() => onSelectTool('compress-pdf')}
          className="group order-2 flex h-32 flex-col items-center justify-center gap-2.5 rounded-[22px] bg-[#2B82F6] p-3.5 text-center text-white transition-transform duration-200 hover:-translate-y-1 active:scale-[0.98] sm:h-40 sm:rounded-[28px] lg:order-1 lg:h-44 lg:p-4"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 sm:h-12 sm:w-12 sm:rounded-2xl">
            <FileDown className="h-5 w-5 sm:h-6 sm:w-6" />
          </span>
          <div>
            <p className="text-xs font-extrabold">Kompres PDF</p>
            <p className="mt-0.5 text-[10px] font-medium text-blue-100">Target KB/MB</p>
          </div>
        </button>

        {/* Pillar 2: Gabung & Pisah */}
        <button
          type="button"
          onClick={() => onSelectTool('merge-split-pdf')}
          className="group order-3 flex h-32 flex-col items-center justify-center gap-2 rounded-[22px] bg-[#181C24] p-3.5 text-center text-white transition-transform duration-200 hover:-translate-y-1 active:scale-[0.98] sm:h-40 sm:rounded-[28px] lg:order-2 lg:h-56 lg:justify-between lg:p-5 dark:border dark:border-slate-800"
        >
          <span className="hidden rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold text-[#38BDF8] lg:inline-block">
            PDF
          </span>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2B82F6]/20 text-[#38BDF8] sm:h-12 sm:w-12 lg:h-14 lg:w-14 lg:rounded-2xl">
            <FileStack className="h-5 w-5 sm:h-6 sm:w-6 lg:h-7 lg:w-7" />
          </span>
          <div>
            <p className="text-xs font-extrabold">Gabung &amp; Pisah</p>
            <p className="mt-0.5 text-[10px] text-slate-400">Atur halaman PDF</p>
          </div>
        </button>

        {/* Pillar 3: Center Tall Hero Pillar — Full-width featured lead card on mobile/tablet */}
        <button
          type="button"
          onClick={() => onSelectTool('compress-pdf')}
          className="group order-1 col-span-2 flex flex-col items-center justify-between gap-3.5 rounded-[24px] bg-[#2B82F6] p-4 text-center text-white shadow-md transition-transform duration-200 hover:-translate-y-1 active:scale-[0.99] sm:p-5 md:col-span-4 lg:order-3 lg:col-span-1 lg:h-72 lg:rounded-[30px]"
        >
          <span className="rounded-full bg-white/20 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider">
            Paling Dicari
          </span>

          <div className="w-full max-w-xs rounded-2xl bg-white/15 p-3 text-left backdrop-blur-xs">
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span className="text-blue-100 line-through">3.4 MB</span>
              <span className="rounded-full bg-[#38BDF8] px-2 py-0.5 text-slate-950">184 KB</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/25">
              <div className="h-full w-[22%] rounded-full bg-[#38BDF8]" />
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-center text-[10px] font-bold">
              <span className="rounded-lg bg-white/15 py-1">&lt; 200 KB</span>
              <span className="rounded-lg bg-white/15 py-1">&lt; 500 KB</span>
            </div>
          </div>

          <div>
            <p className="text-sm font-extrabold">Pilih Rentang Ukuran</p>
            <p className="mt-0.5 text-[11px] text-blue-100">Atur batas KB/MB sendiri</p>
          </div>
        </button>

        {/* Pillar 4: Kompres & Resize Gambar */}
        <button
          type="button"
          onClick={() => onSelectTool('compress-image')}
          className="group order-4 flex h-32 flex-col items-center justify-center gap-2 rounded-[22px] bg-[#181C24] p-3.5 text-center text-white transition-transform duration-200 hover:-translate-y-1 active:scale-[0.98] sm:h-40 sm:rounded-[28px] lg:order-4 lg:h-56 lg:justify-between lg:p-5 dark:border dark:border-slate-800"
        >
          <span className="hidden rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold text-[#38BDF8] lg:inline-block">
            GAMBAR
          </span>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2B82F6]/20 text-[#38BDF8] sm:h-12 sm:w-12 lg:h-14 lg:w-14 lg:rounded-2xl">
            <ImageDown className="h-5 w-5 sm:h-6 sm:w-6 lg:h-7 lg:w-7" />
          </span>
          <div>
            <p className="text-xs font-extrabold">Kompres &amp; Resize</p>
            <p className="mt-0.5 text-[10px] text-slate-400">JPG, PNG, WebP + ZIP</p>
          </div>
        </button>

        {/* Pillar 5: PDF <-> Image */}
        <button
          type="button"
          onClick={() => onSelectTool('image-to-pdf')}
          className="group order-5 flex h-32 flex-col items-center justify-center gap-2.5 rounded-[22px] bg-[#2B82F6] p-3.5 text-center text-white transition-transform duration-200 hover:-translate-y-1 active:scale-[0.98] sm:h-40 sm:rounded-[28px] lg:order-5 lg:h-44 lg:p-4"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 sm:h-12 sm:w-12 sm:rounded-2xl">
            <Layers className="h-5 w-5 sm:h-6 sm:w-6" />
          </span>
          <div>
            <p className="text-xs font-extrabold">PDF &harr; Image</p>
            <p className="mt-0.5 text-[10px] font-medium text-blue-100">Konversi cepat</p>
          </div>
        </button>
      </section>

      {/* FRAMED MAIN CATEGORY SECTION — 3 responsive states (1 col -> 2 col -> 3 col) */}
      <section
        id="kategori-alat"
        className="mt-10 scroll-mt-20 rounded-[28px] border border-slate-200/90 bg-white px-4 py-7 shadow-xs sm:mt-16 sm:rounded-[36px] sm:px-8 sm:py-10 lg:px-10 lg:py-12 dark:border-slate-800 dark:bg-[#101622]"
      >
        {/* Header Row */}
        <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-end sm:gap-4">
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-4xl dark:text-white">
            Kategori Alat
          </h2>
          <p className="max-w-sm text-xs leading-relaxed text-slate-600 sm:text-right sm:text-sm dark:text-slate-400">
            Semua alat dipisahkan rapi antara PDF, Gambar, dan Konversi agar kamu langsung
            menemukan yang dibutuhkan.
          </p>
        </div>

        {/* 3 Signature Category Cards */}
        <div className="mt-6 grid grid-cols-1 gap-5 sm:mt-9 md:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {categoryCards.map((card, index) => {
            const isFeatured = Boolean(card.featured);
            const tabletSpan = index === 2 ? 'md:col-span-2 lg:col-span-1' : '';

            return (
              <div
                key={card.id}
                className={`flex flex-col justify-between rounded-[24px] border-[1.5px] p-5 transition-transform duration-200 hover:-translate-y-0.5 sm:rounded-[28px] sm:p-6 ${tabletSpan} ${
                  isFeatured
                    ? 'border-[#2B82F6] bg-[#2B82F6] text-white shadow-md'
                    : 'border-slate-900 bg-white text-slate-950 dark:border-slate-700 dark:bg-[#151D2C] dark:text-white'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                          isFeatured
                            ? 'bg-white/20 text-white'
                            : 'bg-blue-50 text-[#2B82F6] dark:bg-blue-950/70 dark:text-blue-300'
                        }`}
                      >
                        {card.tools.length} Alat
                      </span>
                      <h3 className="mt-2 text-xl font-extrabold leading-tight tracking-tight sm:text-2xl">
                        {card.title}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectTool(card.defaultTool)}
                      aria-label={`Buka kategori ${card.title}`}
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-transform hover:scale-105 active:scale-95 ${
                        isFeatured
                          ? 'bg-[#38BDF8] text-slate-950'
                          : 'bg-[#2B82F6] text-white'
                      }`}
                    >
                      <ArrowUpRight className="h-5 w-5 stroke-[2.3]" />
                    </button>
                  </div>

                  <p
                    className={`mt-2.5 text-xs leading-relaxed ${
                      isFeatured ? 'text-blue-50' : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {card.description}
                  </p>
                </div>

                {/* Bottom Panel inside Card: Touch-Friendly Tool List */}
                <div
                  className={`mt-5 space-y-2.5 rounded-2xl border p-2.5 sm:mt-6 sm:p-3 ${
                    isFeatured
                      ? 'border-white/20 bg-white/10'
                      : 'border-slate-200 bg-[#F7F9FC] dark:border-slate-700/80 dark:bg-slate-900/70'
                  }`}
                >
                  {card.tools.map((tool) => (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => onSelectTool(tool.id)}
                      className={`group flex min-h-[50px] w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors active:scale-[0.99] ${
                        isFeatured
                          ? 'bg-white/95 text-slate-950 hover:bg-white dark:bg-slate-900/95 dark:text-white dark:hover:bg-slate-900'
                          : 'bg-white text-slate-950 hover:bg-blue-50/70 dark:bg-slate-800/90 dark:text-white dark:hover:bg-slate-800'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#2B82F6] dark:bg-blue-950/70 dark:text-blue-300">
                          {getToolIcon(tool.id)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold sm:text-[13px]">{tool.title}</p>
                          <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                            {tool.badge}
                          </p>
                        </div>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#2B82F6]" />
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Editorial Statement inside Frame */}
        <div className="relative mt-10 py-3 text-center sm:mt-14 sm:py-4">
          <ImageFileEmblem className="pointer-events-none absolute left-4 top-1/2 hidden h-12 w-12 -translate-y-1/2 -rotate-12 md:block lg:left-10" />
          <PdfFileEmblem className="pointer-events-none absolute right-4 top-1/2 hidden h-12 w-12 -translate-y-1/2 rotate-12 md:block lg:right-10" />

          <p className="mx-auto max-w-xl text-xl font-extrabold leading-snug tracking-tight text-slate-950 sm:text-3xl dark:text-white">
            Kompres{' '}
            <span className="inline-block rounded-full border-[1.5px] border-[#38BDF8] px-3 py-0.5 text-slate-950 sm:px-3.5 dark:text-white">
              presisi
            </span>{' '}
            tanpa ribet,
            <br className="hidden sm:inline" /> semua berkas aman di{' '}
            <span className="text-[#2B82F6]">perangkatmu</span>
          </p>
          <p className="mt-2.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
            FileSohib &bull; Praktis, Cepat, dan Rapi
          </p>
        </div>
      </section>

      {/* ABOUT SECTION */}
      <section
        id="tentang"
        className="mt-8 scroll-mt-20 rounded-[28px] border border-slate-200/90 bg-[#F8FAFD] px-5 py-7 sm:mt-14 sm:rounded-[36px] sm:px-10 sm:py-12 dark:border-slate-800 dark:bg-[#101622]"
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center lg:gap-8">
          <div className="lg:col-span-5">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#2B82F6]">
              Tentang FileSohib
            </p>
            <h2 className="mt-2 text-xl font-extrabold tracking-tight text-slate-950 sm:text-3xl dark:text-white">
              Alat file sederhana untuk kebutuhan dokumen harianmu.
            </h2>
          </div>

          <div className="space-y-4 lg:col-span-7">
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              FileSohib hadir untuk mempermudah urusan dokumen tanpa perlu instal aplikasi tambahan.
              Mulai dari mengecilkan PDF atau foto agar masuk syarat ukuran portal pendaftaran,
              menggabungkan berkas, hingga mengubah format gambar secara massal.
            </p>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#151D2C]">
                <p className="text-xs font-extrabold text-slate-950 dark:text-white">
                  Diproses 100% di browser kamu
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  File tidak pernah di-upload ke server mana pun. Dokumen pribadi seperti KTP,
                  ijazah, dan CV tetap aman di perangkatmu sendiri.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#151D2C]">
                <p className="text-xs font-extrabold text-slate-950 dark:text-white">
                  Fokus pada target ukuran
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Tidak perlu coba-coba berulang kali. Pilih preset atau tentukan rentang KB/MB
                  yang diminta, lalu unduh hasilnya langsung.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

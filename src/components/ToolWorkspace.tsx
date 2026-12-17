import { useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronUp } from 'lucide-react';
import { TOOL_CATEGORIES, TOOLS, ToolId } from '../types/tools';
import { CompressPdfTool } from './tools/CompressPdfTool';
import { CompressImageTool } from './tools/CompressImageTool';
import { ImageToPdfTool } from './tools/ImageToPdfTool';
import { PdfToImageTool } from './tools/PdfToImageTool';
import { MergeSplitPdfTool } from './tools/MergeSplitPdfTool';
import { OrganizePdfTool } from './tools/OrganizePdfTool';
import { ConvertResizeImageTool } from './tools/ConvertResizeImageTool';

interface ToolWorkspaceProps {
  activeTool: ToolId;
  onSelectTool: (tool: ToolId) => void;
  onGoHome: () => void;
}

export function ToolWorkspace({ activeTool, onSelectTool, onGoHome }: ToolWorkspaceProps) {
  const [mobileSwitcherOpen, setMobileSwitcherOpen] = useState(false);

  const current = TOOLS.find((t) => t.id === activeTool) ?? TOOLS[0];
  const currentCategory =
    TOOL_CATEGORIES.find((c) => c.id === current.category) ?? TOOL_CATEGORIES[0];

  const renderTool = () => {
    switch (activeTool) {
      case 'compress-pdf':
        return <CompressPdfTool />;
      case 'compress-image':
        return <CompressImageTool />;
      case 'image-to-pdf':
        return <ImageToPdfTool />;
      case 'pdf-to-image':
        return <PdfToImageTool />;
      case 'merge-split-pdf':
        return <MergeSplitPdfTool />;
      case 'organize-pdf':
        return <OrganizePdfTool />;
      case 'convert-resize-image':
        return <ConvertResizeImageTool />;
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 pb-16 pt-4 sm:px-6 sm:pb-20 sm:pt-6">
      {/* Top Bar: Back Button + Mobile Tool Switcher Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={onGoHome}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full border-[1.5px] border-slate-900 bg-white px-4 text-xs font-bold text-slate-950 transition-colors hover:bg-slate-950 hover:text-white active:scale-[0.98] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Kembali ke Beranda</span>
        </button>

        {/* Mobile-only collapsible switcher button so tool title + dropzone stay above the fold */}
        <button
          type="button"
          onClick={() => setMobileSwitcherOpen((prev) => !prev)}
          aria-expanded={mobileSwitcherOpen}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 text-xs font-bold text-slate-900 active:scale-[0.98] md:hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        >
          <span>Ganti Alat</span>
          {mobileSwitcherOpen ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Classified 3-Column Tool Switcher (Always visible on md+, collapsible on mobile) */}
      <div
        className={`${
          mobileSwitcherOpen ? 'grid' : 'hidden'
        } mt-4 grid-cols-1 gap-3 rounded-[24px] border border-slate-200 bg-white p-3.5 md:mt-5 md:grid md:grid-cols-3 md:gap-3.5 md:rounded-[28px] md:p-4 dark:border-slate-800 dark:bg-[#101622]`}
        role="tablist"
        aria-label="Pilih alat berdasarkan kategori"
      >
        {TOOL_CATEGORIES.map((cat) => {
          const catTools = TOOLS.filter((t) => t.category === cat.id);
          const isCatActive = current.category === cat.id;
          return (
            <div
              key={cat.id}
              className={`rounded-2xl border p-3.5 transition-colors ${
                isCatActive
                  ? 'border-[#2B82F6] bg-blue-50/45 dark:bg-blue-950/25'
                  : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/60'
              }`}
            >
              <p
                className={`mb-2.5 px-0.5 text-[11px] font-extrabold uppercase tracking-wider ${
                  isCatActive
                    ? 'text-[#2B82F6] dark:text-blue-400'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {cat.label}
              </p>
              <div className="flex flex-wrap gap-2">
                {catTools.map((tool) => {
                  const isActive = tool.id === activeTool;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => {
                        onSelectTool(tool.id);
                        setMobileSwitcherOpen(false);
                      }}
                      className={`min-h-[44px] rounded-full border px-4 text-xs font-bold transition-colors active:scale-[0.98] md:min-h-[38px] ${
                        isActive
                          ? 'border-[#2B82F6] bg-[#2B82F6] text-white shadow-xs'
                          : 'border-slate-300 bg-white text-slate-800 hover:border-[#2B82F6] hover:text-[#2B82F6] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-blue-400 dark:hover:text-blue-300'
                      }`}
                    >
                      {tool.shortTitle}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Tool Header Banner */}
      <section className="mt-4 rounded-[24px] bg-[#2B82F6] px-5 py-6 text-white sm:mt-5 sm:rounded-[28px] sm:px-8 sm:py-7">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-[#38BDF8] px-3 py-0.5 text-[11px] font-extrabold text-slate-950">
            {currentCategory.label}
          </span>
          <span className="rounded-full bg-white/20 px-3 py-0.5 text-[11px] font-bold text-white">
            {current.badge}
          </span>
        </div>
        <h1 className="mt-2.5 text-xl font-extrabold tracking-tight sm:text-3xl">
          {current.title}
        </h1>
        <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-blue-50 sm:text-sm">
          {current.description}
        </p>
      </section>

      {/* Active Tool Panel */}
      <section className="mt-4 rounded-[24px] border-[1.5px] border-slate-200 bg-white p-4 sm:mt-6 sm:rounded-[30px] sm:p-7 dark:border-slate-800 dark:bg-[#101622]">
        {renderTool()}
      </section>
    </main>
  );
}

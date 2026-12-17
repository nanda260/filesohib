import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, ChevronDown } from 'lucide-react';
import { TOOL_CATEGORIES, TOOLS, ToolId } from '../types/tools';
import { CompressPdfTool } from './tools/CompressPdfTool';
import { CompressImageTool } from './tools/CompressImageTool';
import { ImageToPdfTool } from './tools/ImageToPdfTool';
import { PdfToImageTool } from './tools/PdfToImageTool';
import { MergeSplitPdfTool } from './tools/MergeSplitPdfTool';
import { OrganizePdfTool } from './tools/OrganizePdfTool';
import { ConvertResizeImageTool } from './tools/ConvertResizeImageTool';
import { UpscaleImageTool } from './tools/UpscaleImageTool';

interface ToolWorkspaceProps {
  activeTool: ToolId;
  onSelectTool: (tool: ToolId) => void;
  onGoHome: () => void;
}

export function ToolWorkspace({ activeTool, onSelectTool, onGoHome }: ToolWorkspaceProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const current = TOOLS.find((t) => t.id === activeTool) ?? TOOLS[0];
  const currentCategory =
    TOOL_CATEGORIES.find((c) => c.id === current.category) ?? TOOL_CATEGORIES[0];

  useEffect(() => {
    if (!dropdownOpen) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [dropdownOpen]);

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
      case 'upscale-image':
        return <UpscaleImageTool />;
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 pb-16 pt-4 sm:px-6 sm:pb-20 sm:pt-6">
      {/* Top Bar: Back Button + Collapsible Tool Dropdown List */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onGoHome}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full border-[1.5px] border-slate-900 bg-white px-4 text-xs font-bold text-slate-950 transition-colors hover:bg-slate-950 hover:text-white active:scale-[0.98] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Kembali ke Beranda</span>
        </button>

        {/* Minimized-by-default Dropdown Tool List */}
        <div ref={dropdownRef} className="relative w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setDropdownOpen((prev) => !prev)}
            aria-expanded={dropdownOpen}
            aria-haspopup="listbox"
            className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-full border border-slate-300 bg-white px-4 text-xs font-bold text-slate-900 transition-colors hover:border-[#2B82F6] active:scale-[0.99] sm:min-w-[240px] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-blue-400"
          >
            <span className="truncate">
              <span className="font-medium text-slate-500 dark:text-slate-400">Alat: </span>
              {current.title}
            </span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-slate-500 transition-transform duration-200 ${
                dropdownOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {dropdownOpen && (
            <div
              role="listbox"
              aria-label="Daftar alat berdasarkan kategori"
              className="absolute right-0 top-full z-30 mt-2 w-full overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-xl sm:w-80 dark:border-slate-700 dark:bg-[#101622]"
            >
              <div className="max-h-[70vh] space-y-2 overflow-y-auto">
                {TOOL_CATEGORIES.map((cat) => {
                  const catTools = TOOLS.filter((t) => t.category === cat.id);
                  return (
                    <div key={cat.id} className="space-y-0.5">
                      <p className="px-3 pb-1 pt-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {cat.label}
                      </p>
                      {catTools.map((tool) => {
                        const isActive = tool.id === activeTool;
                        return (
                          <button
                            key={tool.id}
                            type="button"
                            role="option"
                            aria-selected={isActive}
                            onClick={() => {
                              onSelectTool(tool.id);
                              setDropdownOpen(false);
                            }}
                            className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl px-3 text-left text-xs font-semibold transition-colors ${
                              isActive
                                ? 'bg-blue-50 font-bold text-[#2B82F6] dark:bg-blue-950/60 dark:text-blue-300'
                                : 'text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/80'
                            }`}
                          >
                            <span>{tool.title}</span>
                            {isActive && <Check className="h-4 w-4 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Tool Header Banner */}
      <section className="mt-4 rounded-[24px] bg-[#2B82F6] px-5 py-6 text-white sm:mt-5 sm:rounded-[28px] sm:px-8 sm:py-7">
        <span className="inline-block rounded-full bg-[#38BDF8] px-3 py-0.5 text-[11px] font-extrabold text-slate-950">
          {currentCategory.label}
        </span>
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

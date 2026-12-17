import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Menu, Moon, Sun, X } from 'lucide-react';
import { ToolId } from '../types/tools';

interface NavbarProps {
  activeTool: ToolId | null;
  darkMode: boolean;
  onToggleDark: () => void;
  onGoHome: () => void;
  onSelectTool: (tool: ToolId) => void;
}

export function Navbar({
  activeTool,
  darkMode,
  onToggleDark,
  onGoHome,
  onSelectTool,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const headerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!mobileOpen) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setMobileOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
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
  }, [mobileOpen]);

  const handleToolsClick = () => {
    setMobileOpen(false);
    if (activeTool === null) {
      const el = document.getElementById('kategori-alat');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    onSelectTool(activeTool ?? 'compress-pdf');
  };

  const handleAboutClick = () => {
    setMobileOpen(false);
    if (activeTool !== null) {
      onGoHome();
      window.setTimeout(() => {
        document.getElementById('tentang')?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
      return;
    }
    document.getElementById('tentang')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm dark:bg-[#0B0F17]/95"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid h-16 grid-cols-2 items-center border-b border-slate-200/80 md:h-20 md:grid-cols-3 dark:border-slate-800">
          {/* Left: Desktop Navigation */}
          <nav className="hidden items-center gap-6 md:flex" aria-label="Navigasi utama">
            <button
              type="button"
              onClick={() => {
                onGoHome();
                setMobileOpen(false);
              }}
              className={`min-h-[44px] text-xs font-semibold transition-colors ${
                activeTool === null
                  ? 'text-[#2B82F6]'
                  : 'text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              Beranda
            </button>
            <button
              type="button"
              onClick={handleToolsClick}
              className={`min-h-[44px] text-xs font-semibold transition-colors ${
                activeTool !== null
                  ? 'text-[#2B82F6]'
                  : 'text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              Alat
            </button>
            <button
              type="button"
              onClick={handleAboutClick}
              className="min-h-[44px] whitespace-nowrap text-xs font-semibold text-slate-600 transition-colors hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
            >
              Tentang File Sohib
            </button>
          </nav>

          {/* Center (Desktop) / Left (Mobile): Brand Wordmark */}
          <div className="flex items-center md:justify-center">
            <button
              type="button"
              onClick={() => {
                onGoHome();
                setMobileOpen(false);
              }}
              className="inline-flex min-h-[44px] items-center gap-2 text-lg font-extrabold tracking-tight text-slate-950 dark:text-white"
              aria-label="Kembali ke Beranda FileSohib"
            >
              <img
                src="/logo.png"
                alt=""
                width={32}
                height={32}
                className="h-8 w-8 object-contain"
              />
              <span>FileSohib</span>
            </button>
          </div>

          {/* Right: Theme Toggle (44px) + Outlined CTA / Labeled Mobile Menu */}
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onToggleDark}
              aria-label={darkMode ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition-colors hover:border-[#2B82F6] hover:text-[#2B82F6] active:scale-95 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => onSelectTool(activeTool ?? 'compress-pdf')}
              className="hidden min-h-[44px] items-center gap-1.5 rounded-full border-[1.5px] border-[#2B82F6] bg-white px-4 text-xs font-bold text-slate-950 transition-colors hover:bg-[#2B82F6] hover:text-white md:inline-flex dark:bg-slate-900 dark:text-white dark:hover:bg-[#2B82F6]"
            >
              <span>Mulai Kompres</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              aria-expanded={mobileOpen}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-900 transition-colors active:scale-95 md:hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              <span>{mobileOpen ? 'Tutup' : 'Menu'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Overlay (does not push page content down; closes on outside tap) */}
      {mobileOpen && (
        <>
          <div
            aria-hidden="true"
            onClick={() => setMobileOpen(false)}
            className="fixed inset-x-0 bottom-0 top-16 z-40 bg-slate-950/25 backdrop-blur-[1px] md:hidden"
          />
          <div className="absolute inset-x-0 top-full z-50 border-b border-slate-200 bg-white px-4 pb-5 pt-3 shadow-lg md:hidden dark:border-slate-800 dark:bg-[#0B0F17]">
            <nav className="flex flex-col gap-1.5" aria-label="Navigasi seluler">
              <button
                type="button"
                onClick={() => {
                  onGoHome();
                  setMobileOpen(false);
                }}
                className={`flex min-h-[46px] items-center rounded-xl px-4 text-left text-sm font-semibold active:scale-[0.99] ${
                  activeTool === null
                    ? 'bg-blue-50 text-[#2B82F6] dark:bg-blue-950/50'
                    : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/60'
                }`}
              >
                Beranda
              </button>

              <button
                type="button"
                onClick={handleToolsClick}
                className={`flex min-h-[46px] items-center rounded-xl px-4 text-left text-sm font-semibold active:scale-[0.99] ${
                  activeTool !== null
                    ? 'bg-blue-50 text-[#2B82F6] dark:bg-blue-950/50'
                    : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/60'
                }`}
              >
                Alat
              </button>

              <button
                type="button"
                onClick={handleAboutClick}
                className="flex min-h-[46px] items-center rounded-xl px-4 text-left text-sm font-semibold text-slate-700 hover:bg-slate-50 active:scale-[0.99] dark:text-slate-200 dark:hover:bg-slate-800/60"
              >
                Tentang File Sohib
              </button>

              <button
                type="button"
                onClick={() => {
                  onSelectTool('compress-pdf');
                  setMobileOpen(false);
                }}
                className="mt-2 flex min-h-[48px] items-center justify-center gap-1.5 rounded-full bg-[#2B82F6] px-5 text-sm font-bold text-white active:scale-[0.99]"
              >
                <span>Mulai Kompres PDF</span>
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </nav>
          </div>
        </>
      )}
    </header>
  );
}

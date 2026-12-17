interface FooterProps {
  onGoHome: () => void;
}

export function Footer({ onGoHome }: FooterProps) {
  return (
    <footer className="bg-white dark:bg-[#0B0F17]">
      <div className="mx-auto max-w-6xl px-4 pb-8 pt-4 sm:px-6 sm:pb-10 sm:pt-6">
        <div className="flex items-center justify-between border-t border-slate-200/80 pt-5 sm:pt-7 dark:border-slate-800">
          <button
            type="button"
            onClick={onGoHome}
            className="inline-flex min-h-[44px] items-center gap-2 text-sm font-extrabold tracking-tight text-slate-950 dark:text-white"
          >
            <img
              src="/logo.png"
              alt=""
              width={24}
              height={24}
              className="h-6 w-6 object-contain"
            />
            <span>FileSohib</span>
          </button>

          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            &copy; {new Date().getFullYear()} FileSohib
          </p>
        </div>
      </div>
    </footer>
  );
}

import { useEffect, useState } from 'react';
import { Navbar } from './components/Navbar';
import { LandingPage } from './components/LandingPage';
import { ToolWorkspace } from './components/ToolWorkspace';
import { Footer } from './components/Footer';
import { TOOLS, ToolId } from './types/tools';

function readToolFromUrl(): ToolId | null {
  const path = window.location.pathname.replace(/^\/+|\/+$/g, '');
  if (path.startsWith('alat/')) {
    const slug = path.slice('alat/'.length) as ToolId;
    if (TOOLS.some((t) => t.id === slug)) {
      return slug;
    }
  }
  return null;
}

export function App() {
  const [activeTool, setActiveTool] = useState<ToolId | null>(() => readToolFromUrl());
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = window.localStorage.getItem('filesohib-theme');
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
    return false;
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      window.localStorage.setItem('filesohib-theme', 'dark');
    } else {
      root.classList.remove('dark');
      window.localStorage.setItem('filesohib-theme', 'light');
    }
  }, [darkMode]);

  useEffect(() => {
    const handlePop = () => {
      setActiveTool(readToolFromUrl());
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  const navigateToTool = (tool: ToolId) => {
    setActiveTool(tool);
    window.history.pushState({}, '', `/alat/${tool}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateHome = () => {
    setActiveTool(null);
    window.history.pushState({}, '', '/');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900 dark:bg-[#0B0F17] dark:text-slate-100">
      <Navbar
        activeTool={activeTool}
        darkMode={darkMode}
        onToggleDark={() => setDarkMode((d) => !d)}
        onGoHome={navigateHome}
        onSelectTool={navigateToTool}
      />

      <div className="flex-1">
        {activeTool ? (
          <ToolWorkspace
            activeTool={activeTool}
            onSelectTool={navigateToTool}
            onGoHome={navigateHome}
          />
        ) : (
          <LandingPage onSelectTool={navigateToTool} />
        )}
      </div>

      <Footer onGoHome={navigateHome} />
    </div>
  );
}

export default App;

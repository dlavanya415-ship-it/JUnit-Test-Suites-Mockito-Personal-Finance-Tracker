import { useState } from 'react';
import { Download } from 'lucide-react';
import { PROJECT_FILES } from './data/projectFiles';
import { buildProjectZip, triggerFileDownload } from './lib/zipBuilder';
import { OverviewSection } from './components/OverviewSection';
import { SourceBrowserSection } from './components/SourceBrowserSection';
import { HygieneLabSection } from './components/HygieneLabSection';
import { ScaleBenchmarkSection } from './components/ScaleBenchmarkSection';

type TabKey = 'overview' | 'source' | 'hygiene' | 'benchmark';

const NAV_ITEMS: Array<{ key: TabKey; label: string }> = [
  { key: 'overview', label: 'Overview' },
  { key: 'source', label: 'Source Files' },
  { key: 'hygiene', label: 'Hygiene Lab' },
  { key: 'benchmark', label: 'Scale Benchmark' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [selectedPath, setSelectedPath] = useState('src/main/java/com/financetracker/service/LedgerService.java');

  const handleOpenFile = (path: string) => {
    setSelectedPath(path);
    setActiveTab('source');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDownloadZip = () => {
    const zipBlob = buildProjectZip(
      PROJECT_FILES.map((file) => ({ path: file.path, content: file.content })),
      'personal-finance-tracker-mockito',
    );
    triggerFileDownload('personal-finance-tracker-mockito.zip', zipBlob, 'application/zip');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            onClick={() => setActiveTab('overview')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            LedgerSuite
          </button>

          <nav className="hidden md:flex items-center gap-6" aria-label="Primary">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.key}
                onClick={() => setActiveTab(item.key)}
                className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 py-1 ${
                  activeTab === item.key
                    ? 'text-slate-900 border-teal-700'
                    : 'text-slate-600 border-transparent hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <button
            onClick={handleDownloadZip}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download Project
          </button>
        </div>

        {/* Compact mobile navigation row */}
        <nav className="md:hidden flex items-center gap-4 px-6 pb-2.5 overflow-x-auto" aria-label="Mobile Primary">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.key}
              onClick={() => setActiveTab(item.key)}
              className={`text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer pb-1 border-b-2 ${
                activeTab === item.key
                  ? 'text-slate-900 border-teal-700'
                  : 'text-slate-600 border-transparent'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8">
        {activeTab === 'overview' && (
          <OverviewSection onOpenFile={handleOpenFile} onNavigate={setActiveTab} />
        )}
        {activeTab === 'source' && (
          <SourceBrowserSection selectedPath={selectedPath} onSelectPath={setSelectedPath} />
        )}
        {activeTab === 'hygiene' && <HygieneLabSection />}
        {activeTab === 'benchmark' && <ScaleBenchmarkSection />}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span>Personal Finance Tracker · Java 21 · JUnit 5 Platform Suite · Mockito 5</span>
          <div className="flex items-center gap-4">
            <button
              onClick={() => handleOpenFile('README.md')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              README.md
            </button>
            <button
              onClick={() => handleOpenFile('.github/workflows/ci.yml')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              CI Workflow
            </button>
            <button
              onClick={handleDownloadZip}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Export ZIP
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

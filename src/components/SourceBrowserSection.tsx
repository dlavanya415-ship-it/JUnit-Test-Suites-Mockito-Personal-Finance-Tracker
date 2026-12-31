import { useMemo, useState } from 'react';
import { Check, Copy, Download, Search } from 'lucide-react';
import { PROJECT_FILES, type FileGroup, type ProjectFile } from '../data/projectFiles';
import { triggerFileDownload } from '../lib/zipBuilder';

interface SourceBrowserSectionProps {
  selectedPath: string;
  onSelectPath: (path: string) => void;
}

const GROUPS: FileGroup[] = ['Config & Build', 'Main Java', 'Test Suite', 'CI & Docs'];

export function SourceBrowserSection({ selectedPath, onSelectPath }: SourceBrowserSectionProps) {
  const [filterText, setFilterText] = useState('');
  const [groupFilter, setGroupFilter] = useState<FileGroup | 'All'>('All');
  const [copied, setCopied] = useState(false);

  const filteredFiles = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return PROJECT_FILES.filter((file) => {
      if (groupFilter !== 'All' && file.group !== groupFilter) return false;
      if (!q) return true;
      return file.path.toLowerCase().includes(q) || file.description.toLowerCase().includes(q);
    });
  }, [filterText, groupFilter]);

  const activeFile: ProjectFile | undefined =
    PROJECT_FILES.find((f) => f.path === selectedPath) ?? filteredFiles[0] ?? PROJECT_FILES[0];

  const handleCopy = async () => {
    if (!activeFile) return;
    await navigator.clipboard.writeText(activeFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    if (!activeFile) return;
    triggerFileDownload(activeFile.name, activeFile.content);
  };

  const codeLines = activeFile ? activeFile.content.split('\n') : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Repository Source Files</h1>
          <p className="text-sm text-slate-600 mt-1">
            Live raw files loaded straight from disk — {PROJECT_FILES.length} files across Maven, Java 21, JUnit 5, Mockito 5, and GitHub Actions.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-md overflow-x-auto">
          {(['All', ...GROUPS] as const).map((grp) => (
            <button
              key={grp}
              onClick={() => setGroupFilter(grp)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                groupFilter === grp
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {grp}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* File List Sidebar */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="p-3 border-b border-slate-200">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="Filter files by path..."
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
              />
            </div>
          </div>

          <div className="max-h-[600px] overflow-y-auto divide-y divide-slate-100 code-scroll">
            {filteredFiles.length === 0 ? (
              <div className="p-6 text-center space-y-2">
                <p className="text-xs text-slate-500">No files match "{filterText}".</p>
                <button
                  onClick={() => {
                    setFilterText('');
                    setGroupFilter('All');
                  }}
                  className="text-xs font-medium text-teal-700 underline cursor-pointer"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              filteredFiles.map((file) => {
                const isSelected = activeFile?.path === file.path;
                return (
                  <button
                    key={file.path}
                    onClick={() => onSelectPath(file.path)}
                    className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-teal-50/70 text-slate-900'
                        : 'hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono text-xs font-medium truncate">{file.name}</span>
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                        {file.lines}L
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">{file.path}</p>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Code Viewer */}
        {activeFile && (
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/60">
              <div className="min-w-0">
                <p className="font-mono text-xs font-semibold text-slate-900 truncate">{activeFile.path}</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {activeFile.group} · {activeFile.language} · {activeFile.lines} lines
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-teal-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download File
                </button>
              </div>
            </div>

            <div className="px-4 py-2.5 border-b border-slate-200 bg-white">
              <p className="text-xs text-slate-600">{activeFile.description}</p>
            </div>

            <div className="bg-slate-950 text-slate-100 overflow-x-auto max-h-[560px] overflow-y-auto code-scroll">
              <table className="w-full font-mono text-xs leading-5 border-collapse">
                <tbody>
                  {codeLines.map((line, idx) => (
                    <tr key={idx} className="hover:bg-slate-900/70">
                      <td className="select-none text-right pl-4 pr-3 py-0 text-slate-500 tabular-nums align-top w-12">
                        {idx + 1}
                      </td>
                      <td className="pr-4 py-0 whitespace-pre text-slate-100">{line || ' '}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

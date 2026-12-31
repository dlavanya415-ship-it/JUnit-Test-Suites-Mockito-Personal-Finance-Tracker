import { useState } from 'react';
import { Play } from 'lucide-react';
import { APP_CONFIG } from '../data/projectFiles';
import { runBrowserScaleBenchmark, type BrowserBenchmarkResult } from '../lib/ledgerMirror';

const RECORD_OPTIONS = [20000, 80000, 160000];
const CATEGORY_OPTIONS = ['', 'Dining', 'Groceries', 'Rent', 'Utilities', 'Transport', 'Salary'];

export function ScaleBenchmarkSection() {
  const [recordCount, setRecordCount] = useState(APP_CONFIG.datasetSize);
  const [rawQuery, setRawQuery] = useState('  Blue\tBottle  ');
  const [category, setCategory] = useState('Dining');
  const [running, setRunning] = useState(false);
  const [history, setHistory] = useState<BrowserBenchmarkResult[]>([]);

  const latest = history[0] ?? null;

  const handleRun = () => {
    setRunning(true);
    // Yield one frame so the button updates cleanly before synchronous CPU pass
    setTimeout(() => {
      const result = runBrowserScaleBenchmark(rawQuery, category, recordCount);
      setHistory((prev) => [result, ...prev].slice(0, 6));
      setRunning(false);
    }, 16);
  };

  const budgetBarWidth = (actual: number, budget: number) =>
    `${Math.min(100, Math.max(2, (actual / budget) * 100))}%`;

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5 space-y-2">
        <p className="text-xs font-medium text-slate-500">
          Browser JS Simulation · Distinct from JVM <span className="font-mono text-slate-700">LedgerServiceScaleTimingTest</span>
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">80,000-Record Scale Timing Harness</h1>
        <p className="text-sm text-slate-600 max-w-3xl">
          Executes a real in-memory generation, linear query filter, and exact integer-cent balance summary in your browser
          using <span className="font-mono text-xs">performance.now()</span>, comparing results against the externalized
          budgets from <span className="font-mono text-xs">config/application.properties</span> ({APP_CONFIG.seedBudgetMs} ms seed / {APP_CONFIG.queryBudgetMs} ms query).
        </p>
      </div>

      {/* Controls */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
        <label className="md:col-span-3 space-y-1">
          <span className="text-xs font-medium text-slate-600">Dataset Size</span>
          <select
            value={recordCount}
            onChange={(e) => setRecordCount(Number(e.target.value))}
            className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
          >
            {RECORD_OPTIONS.map((n) => (
              <option key={n} value={n}>
                {n.toLocaleString('en-US')} records
              </option>
            ))}
          </select>
        </label>

        <label className="md:col-span-4 space-y-1">
          <span className="text-xs font-medium text-slate-600">Raw Query (sanitized to max {APP_CONFIG.maxQueryLength})</span>
          <input
            type="text"
            value={rawQuery}
            onChange={(e) => setRawQuery(e.target.value)}
            className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
          />
        </label>

        <label className="md:col-span-3 space-y-1">
          <span className="text-xs font-medium text-slate-600">Category Filter</span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
          >
            {CATEGORY_OPTIONS.map((c) => (
              <option key={c || 'all'} value={c}>
                {c || 'All categories'}
              </option>
            ))}
          </select>
        </label>

        <div className="md:col-span-2">
          <button
            onClick={handleRun}
            disabled={running}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            {running ? 'Running…' : 'Run Benchmark'}
          </button>
        </div>
      </div>

      {/* Results or Empty State */}
      {!latest ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center space-y-3">
          <p className="text-sm font-medium text-slate-800">No browser benchmark runs yet</p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Click &quot;Run Benchmark&quot; to generate {recordCount.toLocaleString('en-US')} synthetic ledger records directly in memory and measure seed, query, and summary timing.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Timing Bars */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-px bg-slate-200 border border-slate-200 rounded-lg overflow-hidden">
            <div className="bg-white p-5 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-medium text-slate-500">Seed {latest.recordCount.toLocaleString('en-US')} Records</span>
                <span className={`text-xs font-semibold ${latest.seedWithinBudget ? 'text-teal-700' : 'text-red-700'}`}>
                  {latest.seedWithinBudget ? 'Within Budget' : 'Over Budget'}
                </span>
              </div>
              <p className="font-mono text-2xl font-semibold tabular-nums text-slate-900">
                {latest.seedMs.toFixed(2)} ms
              </p>
              <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full ${latest.seedWithinBudget ? 'bg-teal-600' : 'bg-red-600'}`}
                  style={{ width: budgetBarWidth(latest.seedMs, latest.seedBudgetMs) }}
                />
              </div>
              <p className="text-xs text-slate-500 font-mono tabular-nums">
                Budget: &lt;= {latest.seedBudgetMs} ms
              </p>
            </div>

            <div className="bg-white p-5 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-medium text-slate-500">Filtered Query Scan</span>
                <span className={`text-xs font-semibold ${latest.queryWithinBudget ? 'text-teal-700' : 'text-red-700'}`}>
                  {latest.queryWithinBudget ? 'Within Budget' : 'Over Budget'}
                </span>
              </div>
              <p className="font-mono text-2xl font-semibold tabular-nums text-slate-900">
                {latest.queryMs.toFixed(2)} ms
              </p>
              <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full ${latest.queryWithinBudget ? 'bg-teal-600' : 'bg-red-600'}`}
                  style={{ width: budgetBarWidth(latest.queryMs, latest.queryBudgetMs) }}
                />
              </div>
              <p className="text-xs text-slate-500 font-mono tabular-nums">
                Budget: &lt;= {latest.queryBudgetMs} ms · {latest.queryMatches} matched
              </p>
            </div>

            <div className="bg-white p-5 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-medium text-slate-500">Exact Summary Pass</span>
                <span className="text-xs text-slate-500">Informational</span>
              </div>
              <p className="font-mono text-2xl font-semibold tabular-nums text-slate-900">
                {latest.summaryMs.toFixed(2)} ms
              </p>
              <p className="text-xs text-slate-600 font-mono tabular-nums">
                Net: {latest.netBalance}
              </p>
              <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                In {latest.totalIncome} · Out {latest.totalExpense}
              </p>
            </div>
          </div>

          {/* Sample matches & history */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-baseline justify-between gap-2">
                <h2 className="text-xs font-semibold text-slate-900">Sample Matched Entries</h2>
                <span className="font-mono text-[11px] text-slate-500">
                  query=&quot;{latest.sanitizedQuery}&quot;
                </span>
              </div>
              {latest.sampleMatches.length === 0 ? (
                <p className="p-6 text-xs text-slate-500">No entries matched the sanitized query and category filter.</p>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 px-4 font-medium">ID</th>
                      <th className="py-2 px-4 font-medium">Merchant</th>
                      <th className="py-2 px-4 font-medium">Category</th>
                      <th className="py-2 px-4 font-medium text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {latest.sampleMatches.map((m) => (
                      <tr key={m.id}>
                        <td className="py-2 px-4 font-mono text-slate-600">{m.id}</td>
                        <td className="py-2 px-4 text-slate-900">{m.merchant}</td>
                        <td className="py-2 px-4 text-slate-600">{m.category}</td>
                        <td className="py-2 px-4 font-mono tabular-nums text-right text-slate-900">{m.amount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
                <h2 className="text-xs font-semibold text-slate-900">Session Run History (Browser JS)</h2>
              </div>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 px-4 font-medium">Time</th>
                    <th className="py-2 px-4 font-medium text-right">Records</th>
                    <th className="py-2 px-4 font-medium text-right">Seed</th>
                    <th className="py-2 px-4 font-medium text-right">Query</th>
                    <th className="py-2 px-4 font-medium text-right">Summary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {history.map((run, idx) => (
                    <tr key={`${run.executedAt}-${idx}`}>
                      <td className="py-2 px-4 text-slate-500">{run.executedAt}</td>
                      <td className="py-2 px-4 text-right text-slate-700">{run.recordCount.toLocaleString('en-US')}</td>
                      <td className="py-2 px-4 text-right text-slate-900">{run.seedMs.toFixed(1)} ms</td>
                      <td className="py-2 px-4 text-right text-slate-900">{run.queryMs.toFixed(2)} ms</td>
                      <td className="py-2 px-4 text-right text-slate-700">{run.summaryMs.toFixed(1)} ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import { useMemo, useState } from 'react';
import { APP_CONFIG } from '../data/projectFiles';
import { evaluateDraftHygiene, type DraftInput } from '../lib/ledgerMirror';

interface Preset {
  label: string;
  input: DraftInput;
}

const PRESETS: Preset[] = [
  {
    label: 'Sanitize Control Chars',
    input: {
      id: '  tx-1001\t',
      category: '  Groceries\r\n ',
      merchant: '  Fresh\u0000Market\u200B  Co.  ',
      amount: '42.5',
      currency: ' usd ',
      description: 'Weekly\t produce\u0007 run',
      query: '  Blue\tBottle   Cafe ',
      limit: '50',
      simulateRepoError: false,
    },
  },
  {
    label: 'Clamp 180-Char Query',
    input: {
      id: 'tx-2002',
      category: 'Dining',
      merchant: 'Roasteria',
      amount: '18.75',
      currency: 'USD',
      description: 'Overlong query verification',
      query: 'espresso-pour-over-'.repeat(10),
      limit: '9999',
      simulateRepoError: false,
    },
  },
  {
    label: 'Negative BigDecimal',
    input: {
      id: 'tx-err-neg',
      category: 'Food',
      merchant: 'Corner Cafe',
      amount: '-0.01',
      currency: 'USD',
      description: 'Must fail before repository call',
      query: 'cafe',
      limit: '25',
      simulateRepoError: false,
    },
  },
  {
    label: 'Unsafe ID Injection',
    input: {
      id: 'tx; DROP TABLE ledger;--',
      category: 'Food',
      merchant: 'Shop',
      amount: '5.00',
      currency: 'USD',
      description: 'Allowlist rejects punctuation',
      query: '',
      limit: '10',
      simulateRepoError: false,
    },
  },
  {
    label: 'Repository Failure Wrap',
    input: {
      id: 'tx-repo-err',
      category: 'Rent',
      merchant: 'Landlord LLC',
      amount: '1850.00',
      currency: 'USD',
      description: 'Simulated JDBC exception hidden from caller',
      query: 'rent',
      limit: '10',
      simulateRepoError: true,
    },
  },
];

export function HygieneLabSection() {
  const [draft, setDraft] = useState<DraftInput>(PRESETS[0].input);
  const evaluation = useMemo(() => evaluateDraftHygiene(draft), [draft]);

  const update = <K extends keyof DraftInput>(key: K, value: DraftInput[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5 space-y-2">
        <p className="text-xs font-medium text-slate-500">
          Browser JS Mirror · Mirrors <span className="font-mono text-slate-700">InputSanitizer.java</span> &amp; <span className="font-mono text-slate-700">LedgerService.java</span>
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Input Hygiene &amp; Error-Wrapping Lab</h1>
        <p className="text-sm text-slate-600 max-w-3xl">
          Test control-character stripping, whitespace collapsing, length clamping (<span className="font-mono text-xs">{APP_CONFIG.maxQueryLength}</span> chars max query),
          <span className="font-mono text-xs"> BigDecimal</span> precision rules, and repository interaction guards interactively.
        </p>
      </div>

      {/* Presets */}
      <div className="flex flex-wrap items-center gap-2">
        {PRESETS.map((preset) => (
          <button
            key={preset.label}
            onClick={() => setDraft(preset.input)}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Input Form */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">Raw Untrusted Draft</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600">Entry ID</span>
              <input
                type="text"
                value={draft.id}
                onChange={(e) => update('id', e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600">Currency (3-letter ISO)</span>
              <input
                type="text"
                value={draft.currency}
                onChange={(e) => update('currency', e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600">Category (max {APP_CONFIG.maxCategoryLength})</span>
              <input
                type="text"
                value={draft.category}
                onChange={(e) => update('category', e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600">Merchant (max {APP_CONFIG.maxMerchantLength})</span>
              <input
                type="text"
                value={draft.merchant}
                onChange={(e) => update('merchant', e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600">BigDecimal Amount</span>
              <input
                type="text"
                value={draft.amount}
                onChange={(e) => update('amount', e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600">Query Limit (max {APP_CONFIG.maxQueryLimit})</span>
              <input
                type="text"
                value={draft.limit}
                onChange={(e) => update('limit', e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600">Description (max {APP_CONFIG.maxDescriptionLength})</span>
            <input
              type="text"
              value={draft.description}
              onChange={(e) => update('description', e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
            />
          </label>

          <label className="block space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600">Search Query (max {APP_CONFIG.maxQueryLength})</span>
              <span className="font-mono tabular-nums text-slate-400">
                {draft.query.length} / {APP_CONFIG.maxQueryLength} raw chars
              </span>
            </div>
            <textarea
              rows={2}
              value={draft.query}
              onChange={(e) => update('query', e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
            />
          </label>

          <label className="flex items-center gap-2.5 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.simulateRepoError}
              onChange={(e) => update('simulateRepoError', e.target.checked)}
              className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
            />
            <span className="text-xs text-slate-700">
              Simulate underlying <span className="font-mono">RuntimeException</span> in mocked repository
            </span>
          </label>
        </div>

        {/* Live Outcome */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5 space-y-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-3">
            <h2 className="text-sm font-semibold text-slate-900">Service Boundary Outcome</h2>
            <span className={`text-xs font-semibold ${evaluation.ok ? 'text-teal-700' : 'text-red-700'}`}>
              {evaluation.ok ? 'Accepted & Sanitized' : `Rejected: ${evaluation.errorType}`}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-4 text-xs">
            <div>
              <p className="text-slate-500">Mockito Guard</p>
              <p className="font-mono font-medium text-slate-900 mt-1">
                {evaluation.repositoryCalled ? 'verify(save)' : 'verifyNoInteractions'}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Control Chars Stripped</p>
              <p className="font-mono font-medium tabular-nums text-slate-900 mt-1">
                {evaluation.removedControlChars}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Query Clamped</p>
              <p className="font-mono font-medium text-slate-900 mt-1">
                {evaluation.queryClamped ? `Yes (<= ${APP_CONFIG.maxQueryLength})` : 'No'}
              </p>
            </div>
          </div>

          {evaluation.ok && evaluation.sanitized ? (
            <div className="bg-slate-950 text-slate-100 rounded-md p-4 font-mono text-xs leading-6 overflow-x-auto">
              <div><span className="text-slate-400">id:          </span>{evaluation.sanitized.id}</div>
              <div><span className="text-slate-400">category:    </span>{evaluation.sanitized.category}</div>
              <div><span className="text-slate-400">merchant:    </span>{evaluation.sanitized.merchant}</div>
              <div><span className="text-slate-400">amount:      </span>{evaluation.sanitized.amount} <span className="text-slate-500">(scale 2)</span></div>
              <div><span className="text-slate-400">currency:    </span>{evaluation.sanitized.currency}</div>
              <div><span className="text-slate-400">description: </span>{evaluation.sanitized.description || '(empty)'}</div>
              <div><span className="text-slate-400">query:       </span>{evaluation.sanitized.query || '(empty)'} <span className="text-slate-500">({evaluation.sanitized.query.length} chars)</span></div>
              <div><span className="text-slate-400">limit:       </span>{evaluation.sanitized.limit}</div>
            </div>
          ) : (
            <div className="bg-red-50 border border-red-200 rounded-md p-4 space-y-1.5">
              <p className="font-mono text-xs font-semibold text-red-800">
                {evaluation.errorType} · field=&quot;{evaluation.field}&quot;
              </p>
              <p className="text-xs text-red-900">{evaluation.message}</p>
              {evaluation.errorType === 'RepositoryFailureException' && (
                <p className="text-xs text-red-700 pt-1">
                  Original cause (for example <span className="font-mono">jdbc:postgresql://secret-host password=...</span>) is retained server-side on <span className="font-mono">getCause()</span> and never echoed in the safe caller message.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

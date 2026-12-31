import { useState } from 'react';
import { Check, Copy, ArrowRight } from 'lucide-react';
import { APP_CONFIG, PROJECT_FILES } from '../data/projectFiles';

interface OverviewSectionProps {
  onOpenFile: (path: string) => void;
  onNavigate: (tab: 'overview' | 'source' | 'hygiene' | 'benchmark') => void;
}

const SUITE_CLASSES = [
  {
    name: 'LedgerServiceUnitTest',
    path: 'src/test/java/com/financetracker/LedgerServiceUnitTest.java',
    tests: 5,
    focus: 'Mockito 5 stubs, ArgumentCaptor inspection, BigDecimal scale normalization, verifyNoMoreInteractions',
  },
  {
    name: 'LedgerServiceEdgeCaseTest',
    path: 'src/test/java/com/financetracker/LedgerServiceEdgeCaseTest.java',
    tests: 10,
    focus: 'Null/negative amounts, control-char stripping, 120-char query clamping, RepositoryFailureException wrapping, verifyNoInteractions',
  },
  {
    name: 'LedgerServiceScaleTimingTest',
    path: 'src/test/java/com/financetracker/LedgerServiceScaleTimingTest.java',
    tests: 1,
    focus: '80,000-record seed, query, and summary measured via System.nanoTime() against externalized budgets',
  },
];

const SECURITY_CHECKS = [
  {
    control: 'Input Bounds & Clamping',
    rule: `Query <= ${APP_CONFIG.maxQueryLength}, Merchant <= ${APP_CONFIG.maxMerchantLength}, Category <= ${APP_CONFIG.maxCategoryLength}, Description <= ${APP_CONFIG.maxDescriptionLength}, Limit <= ${APP_CONFIG.maxQueryLimit}`,
    enforcement: 'InputSanitizer.cleanAndClamp & normalizeLimit',
  },
  {
    control: 'Control & Format Stripping',
    rule: 'Removes ASCII 0x00–0x1F, 0x7F, C1 controls, and invisible Unicode format chars (U+200B, BOM)',
    enforcement: 'Regex [\\p{Cc}\\p{Cf}]+ before whitespace collapse & trim',
  },
  {
    control: 'Identifier Allowlist',
    rule: 'Restricts IDs to ^[A-Za-z0-9._:-]{1,64}$ to block SQL/shell metacharacters',
    enforcement: 'InputSanitizer.requireValidId',
  },
  {
    control: 'Monetary Integrity',
    rule: 'Non-null, non-negative, max 9,999,999,999.99, exact scale 2 (rejects >2 decimal digits)',
    enforcement: 'InputSanitizer.requireValidAmount (BigDecimal)',
  },
  {
    control: 'Safe Error Wrapping',
    rule: 'Catches storage RuntimeExceptions and wraps into RepositoryFailureException with generic messages',
    enforcement: 'LedgerService (no JDBC URLs or passwords echoed)',
  },
  {
    control: 'Credential Hygiene',
    rule: 'Zero hardcoded keys, tokens, or passwords across config, Java, Maven, or CI',
    enforcement: 'CI workflow scoped to permissions: contents: read',
  },
];

const CONFIG_ROWS = [
  { key: 'dataset.size', value: APP_CONFIG.datasetSize.toLocaleString('en-US'), purpose: 'Synthetic records seeded in scale timing test' },
  { key: 'max.query.length', value: String(APP_CONFIG.maxQueryLength), purpose: 'Maximum allowed characters for sanitized search query' },
  { key: 'timing.seed.budget.ms', value: `${APP_CONFIG.seedBudgetMs} ms`, purpose: 'Upper budget enforced around seedEntries(80,000)' },
  { key: 'timing.query.budget.ms', value: `${APP_CONFIG.queryBudgetMs} ms`, purpose: 'Upper budget enforced around searchEntries(...) on 80,000 records' },
  { key: 'query.default.limit', value: String(APP_CONFIG.defaultQueryLimit), purpose: 'Default page limit when caller passes null or 0' },
  { key: 'query.max.limit', value: String(APP_CONFIG.maxQueryLimit), purpose: 'Hard ceiling applied to caller-requested search limits' },
  { key: 'currency.default', value: APP_CONFIG.defaultCurrency, purpose: 'Allowlisted ISO currency code for synthetic records' },
];

const TRADEOFF_ROWS = [
  {
    dimension: 'Execution Speed',
    mockito: 'Fast in-memory execution (sub-second to a few seconds including 80,000-record scan)',
    sqlJpa: 'Slower (container boot, schema migrations, connection pool, disk/network I/O)',
  },
  {
    dimension: 'CI Determinism',
    mockito: 'Fully deterministic with zero Docker daemon or external service dependencies',
    sqlJpa: 'Sensitive to runner I/O noise, image pulls, and port allocation',
  },
  {
    dimension: 'Verification Scope',
    mockito: 'Input hygiene, clamping, error wrapping, BigDecimal precision, exact mock interactions',
    sqlJpa: 'SQL/JPQL syntax, DB indexes, constraints, transactions, isolation, lazy loading',
  },
  {
    dimension: 'Blind Spots',
    mockito: 'Does not catch broken migrations, missing indexes, N+1 queries, or deadlocks',
    sqlJpa: 'Excessive overhead for combinatorial input-hygiene or exception-wrapping matrices',
  },
];

export function OverviewSection({ onOpenFile, onNavigate }: OverviewSectionProps) {
  const [copiedCmd, setCopiedCmd] = useState(false);
  const totalLines = PROJECT_FILES.reduce((sum, f) => sum + f.lines, 0);
  const javaCount = PROJECT_FILES.filter((f) => f.path.endsWith('.java')).length;

  const handleCopyCommand = async () => {
    await navigator.clipboard.writeText('chmod +x run.sh && ./run.sh');
    setCopiedCmd(true);
    setTimeout(() => setCopiedCmd(false), 1800);
  };

  return (
    <div className="space-y-12">
      {/* Hero Summary */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start border-b border-slate-200 pb-10">
        <div className="lg:col-span-8 space-y-4">
          <p className="text-xs font-medium tracking-wide text-teal-700">
            Java 21 · JUnit Platform Suite · Mockito 5 · GitHub Actions CI
          </p>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 leading-tight max-w-2xl">
            Personal Finance Tracker Test Suite
          </h1>
          <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
            A complete Maven project implementing <span className="font-mono text-sm text-slate-800">LedgerService</span>{' '}
            with strict input hygiene, explicit error wrapping, monotonic <span className="font-mono text-sm text-slate-800">System.nanoTime()</span>{' '}
            timing budgets, and an 80,000-record mocked repository benchmark under <span className="font-mono text-sm text-slate-800">FinanceTrackerTestSuite</span>.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              onClick={() => onNavigate('source')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Browse Source Files
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => onNavigate('hygiene')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Hygiene Lab
            </button>
            <button
              onClick={() => onNavigate('benchmark')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Run 80k Browser Simulation
            </button>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-slate-900">One-Command Runner</h2>
            <p className="text-xs text-slate-500">
              Requires JDK 21 and Maven 3.9+ locally or via GitHub Actions.
            </p>
          </div>
          <div className="flex items-center justify-between gap-2 bg-slate-950 text-slate-100 px-3.5 py-2.5 rounded-md font-mono text-xs">
            <span className="truncate">chmod +x run.sh &amp;&amp; ./run.sh</span>
            <button
              onClick={handleCopyCommand}
              className="text-slate-400 hover:text-white transition-colors shrink-0 cursor-pointer"
              aria-label="Copy run command"
            >
              {copiedCmd ? <Check className="w-3.5 h-3.5 text-teal-400" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">
            Java and Maven are not installed in this web preview sandbox, so no JVM{' '}
            <span className="font-mono text-slate-700">mvn test</span> run was executed here.
            Measured JVM timings are documented honestly as pending local or CI execution in{' '}
            <button
              onClick={() => onOpenFile('README.md')}
              className="text-teal-700 underline underline-offset-2 hover:text-teal-800 cursor-pointer"
            >
              README.md
            </button>.
          </p>
        </div>
      </section>

      {/* Key Metrics Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 border border-slate-200 rounded-lg overflow-hidden">
        {[
          { label: 'Project Files', value: `${PROJECT_FILES.length}`, sub: `${javaCount} Java · ${totalLines} lines` },
          { label: 'Scale Dataset', value: APP_CONFIG.datasetSize.toLocaleString('en-US'), sub: 'dataset.size in application.properties' },
          { label: 'Max Query Length', value: `${APP_CONFIG.maxQueryLength} chars`, sub: 'Clamped before repository call' },
          { label: 'Enforced Budgets', value: `${APP_CONFIG.seedBudgetMs} / ${APP_CONFIG.queryBudgetMs} ms`, sub: 'Seed / query ceiling via nanoTime()' },
        ].map((metric) => (
          <div key={metric.label} className="bg-white p-5 space-y-1">
            <p className="text-xs font-medium text-slate-500">{metric.label}</p>
            <p className="text-2xl font-semibold tracking-tight text-slate-900 font-mono tabular-nums">
              {metric.value}
            </p>
            <p className="text-xs text-slate-500">{metric.sub}</p>
          </div>
        ))}
      </section>

      {/* Suite Architecture */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">01. JUnit Platform Test Suite</h2>
            <p className="text-sm text-slate-600 mt-1">
              Surefire targets <span className="font-mono text-xs text-slate-800">FinanceTrackerTestSuite</span> once so individual classes are never executed twice.
            </p>
          </div>
          <button
            onClick={() => onOpenFile('src/test/java/com/financetracker/FinanceTrackerTestSuite.java')}
            className="text-xs font-medium text-teal-700 hover:text-teal-800 underline underline-offset-2 whitespace-nowrap cursor-pointer"
          >
            View @Suite class
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[640px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="py-2.5 px-4">Test Class</th>
                <th className="py-2.5 px-4 text-right">Methods</th>
                <th className="py-2.5 px-4">Verification Scope</th>
                <th className="py-2.5 px-4 text-right">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {SUITE_CLASSES.map((row) => (
                <tr key={row.name} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3 px-4 font-mono text-xs font-medium text-slate-900">{row.name}</td>
                  <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-700">{row.tests}</td>
                  <td className="py-3 px-4 text-xs text-slate-600">{row.focus}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={() => onOpenFile(row.path)}
                      className="text-xs font-medium text-teal-700 hover:text-teal-900 underline underline-offset-2 whitespace-nowrap cursor-pointer"
                    >
                      Inspect
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Externalized Config */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">02. Externalized Configuration</h2>
            <p className="text-sm text-slate-600 mt-1">
              Bound and validated at load time by <span className="font-mono text-xs text-slate-800">AppConfig</span> from <span className="font-mono text-xs text-slate-800">config/application.properties</span>.
            </p>
          </div>
          <button
            onClick={() => onOpenFile('config/application.properties')}
            className="text-xs font-medium text-teal-700 hover:text-teal-800 underline underline-offset-2 whitespace-nowrap cursor-pointer"
          >
            View properties
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[560px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="py-2.5 px-4">Property Key</th>
                <th className="py-2.5 px-4 text-right">Configured Value</th>
                <th className="py-2.5 px-4">Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {CONFIG_ROWS.map((row) => (
                <tr key={row.key} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-2.5 px-4 font-mono text-xs text-slate-900">{row.key}</td>
                  <td className="py-2.5 px-4 text-right font-mono text-xs font-medium tabular-nums text-teal-800">{row.value}</td>
                  <td className="py-2.5 px-4 text-xs text-slate-600">{row.purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Security Check & Trade-offs side-by-side */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-slate-900">03. Security Check</h2>
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="py-2.5 px-4">Control</th>
                  <th className="py-2.5 px-4">Policy &amp; Enforcement</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {SECURITY_CHECKS.map((item) => (
                  <tr key={item.control}>
                    <td className="py-3 px-4 align-top text-xs font-semibold text-slate-900 whitespace-nowrap">
                      {item.control}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 space-y-0.5">
                      <p>{item.rule}</p>
                      <p className="font-mono text-[11px] text-slate-500">{item.enforcement}</p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-slate-900">04. Mockito vs. Real SQL / JPA</h2>
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="py-2.5 px-4">Dimension</th>
                  <th className="py-2.5 px-4">Mockito 5 Suite</th>
                  <th className="py-2.5 px-4">Real SQL / JPA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {TRADEOFF_ROWS.map((row) => (
                  <tr key={row.dimension}>
                    <td className="py-3 px-4 align-top font-semibold text-slate-900 whitespace-nowrap">{row.dimension}</td>
                    <td className="py-3 px-4 align-top text-slate-600">{row.mockito}</td>
                    <td className="py-3 px-4 align-top text-slate-600">{row.sqlJpa}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">
            Recommended layering: run this fast Mockito 5 suite on every push, pair it with a focused Testcontainers /
            <span className="font-mono text-slate-700"> @DataJpaTest</span> integration gate on pull requests, and use JMH or staging load tests for real DB p95/p99 latency.
          </p>
        </div>
      </section>
    </div>
  );
}

export type FileGroup = 'Config & Build' | 'Main Java' | 'Test Suite' | 'CI & Docs';

export interface ProjectFile {
  path: string;
  name: string;
  group: FileGroup;
  language: string;
  description: string;
  content: string;
  lines: number;
}

const rawRootFiles = import.meta.glob<string>(
  [
    '../../pom.xml',
    '../../config/application.properties',
    '../../run.sh',
    '../../README.md',
    '../../.gitignore',
    '../../.github/workflows/ci.yml',
  ],
  { query: '?raw', import: 'default', eager: true },
);

const rawMainJava = import.meta.glob<string>(
  '../../src/main/java/**/*.java',
  { query: '?raw', import: 'default', eager: true },
);

const rawTestJava = import.meta.glob<string>(
  '../../src/test/java/**/*.java',
  { query: '?raw', import: 'default', eager: true },
);

const DESCRIPTIONS: Record<string, string> = {
  'pom.xml': 'Maven build descriptor for Java 21, JUnit 5, JUnit Platform Suite, Mockito 5, and Surefire.',
  'config/application.properties': 'Externalized dataset size (80,000), max query length (120), and timing budgets.',
  'run.sh': 'One-command test runner verifying Java/Maven tooling and invoking FinanceTrackerTestSuite.',
  '.github/workflows/ci.yml': 'GitHub Actions workflow running tests on every push with Temurin 21 and Maven cache.',
  '.gitignore': 'Ignore rules for Maven target artifacts, Java bytecode, IDE files, and local logs.',
  'README.md': 'Architecture guide, timing table, security checklist, and Mockito vs. SQL/JPA trade-offs.',
  'src/main/java/com/financetracker/config/AppConfig.java': 'Immutable configuration loader validating bounds from config/application.properties.',
  'src/main/java/com/financetracker/model/TransactionType.java': 'Transaction classification enum (INCOME, EXPENSE, TRANSFER).',
  'src/main/java/com/financetracker/model/LedgerEntry.java': 'Self-validating immutable Java 21 record representing a ledger transaction.',
  'src/main/java/com/financetracker/model/LedgerEntryDraft.java': 'Unvalidated service-boundary input record allowing raw strings and nullable amounts.',
  'src/main/java/com/financetracker/model/LedgerSummary.java': 'Aggregated income, expense, transfer, net balance, and entry count summary.',
  'src/main/java/com/financetracker/model/TimedResult.java': 'Pairs operation results with monotonic System.nanoTime() elapsed duration.',
  'src/main/java/com/financetracker/exception/InvalidInputException.java': 'Safe domain exception raised on hygiene, bounds, or BigDecimal violations.',
  'src/main/java/com/financetracker/exception/RepositoryFailureException.java': 'Wraps storage errors safely without leaking JDBC strings or credentials.',
  'src/main/java/com/financetracker/repository/LedgerRepository.java': 'Repository interface isolated and verified via Mockito 5.',
  'src/main/java/com/financetracker/util/InputSanitizer.java': 'Control-character stripping, whitespace collapsing, length clamping, and BigDecimal validation.',
  'src/main/java/com/financetracker/service/LedgerService.java': 'Core service orchestrating hygiene checks, error wrapping, and timed repository calls.',
  'src/test/java/com/financetracker/FinanceTrackerTestSuite.java': 'Master JUnit 5 @Suite aggregating unit, edge-case, and scale-timing classes.',
  'src/test/java/com/financetracker/LedgerServiceUnitTest.java': 'Mockito 5 unit tests verifying stubs, ArgumentCaptor payloads, and verifyNoMoreInteractions.',
  'src/test/java/com/financetracker/LedgerServiceEdgeCaseTest.java': 'Hygiene, clamping, negative/null amount, error-wrapping, and verifyNoInteractions tests.',
  'src/test/java/com/financetracker/LedgerServiceScaleTimingTest.java': '80,000-record seed, query, and summary benchmark enforcing externalized timing budgets.',
};

function detectGroup(path: string): FileGroup {
  if (path.startsWith('src/main/java/')) return 'Main Java';
  if (path.startsWith('src/test/java/')) return 'Test Suite';
  if (path.startsWith('.github/') || path === 'README.md' || path === '.gitignore') return 'CI & Docs';
  return 'Config & Build';
}

function detectLanguage(path: string): string {
  if (path.endsWith('.java')) return 'java';
  if (path.endsWith('.xml')) return 'xml';
  if (path.endsWith('.yml') || path.endsWith('.yaml')) return 'yaml';
  if (path.endsWith('.properties')) return 'properties';
  if (path.endsWith('.sh')) return 'bash';
  if (path.endsWith('.md')) return 'markdown';
  return 'text';
}

function normalizeEntries(record: Record<string, string>): ProjectFile[] {
  return Object.entries(record).map(([rawKey, content]) => {
    const path = rawKey.replace(/^\.\.\/\.\.\//, '');
    const segments = path.split('/');
    const name = segments[segments.length - 1];
    return {
      path,
      name,
      group: detectGroup(path),
      language: detectLanguage(path),
      description: DESCRIPTIONS[path] ?? 'Project source file.',
      content: typeof content === 'string' ? content : '',
      lines: typeof content === 'string' ? content.split('\n').length : 0,
    };
  });
}

const GROUP_ORDER: Record<FileGroup, number> = {
  'Config & Build': 0,
  'Main Java': 1,
  'Test Suite': 2,
  'CI & Docs': 3,
};

export const PROJECT_FILES: ProjectFile[] = [
  ...normalizeEntries(rawRootFiles),
  ...normalizeEntries(rawMainJava),
  ...normalizeEntries(rawTestJava),
].sort((a, b) => {
  const gDiff = GROUP_ORDER[a.group] - GROUP_ORDER[b.group];
  if (gDiff !== 0) return gDiff;
  return a.path.localeCompare(b.path);
});

export const APP_CONFIG = (() => {
  const propsFile = PROJECT_FILES.find((f) => f.path === 'config/application.properties');
  const map: Record<string, string> = {};
  if (propsFile) {
    for (const line of propsFile.content.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq > 0) {
        map[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
      }
    }
  }
  return {
    datasetSize: Number(map['dataset.size'] || 80000),
    maxQueryLength: Number(map['max.query.length'] || 120),
    maxMerchantLength: Number(map['max.merchant.length'] || 80),
    maxCategoryLength: Number(map['max.category.length'] || 40),
    maxDescriptionLength: Number(map['max.description.length'] || 240),
    seedBudgetMs: Number(map['timing.seed.budget.ms'] || 2500),
    queryBudgetMs: Number(map['timing.query.budget.ms'] || 500),
    defaultCurrency: map['currency.default'] || 'USD',
    defaultQueryLimit: Number(map['query.default.limit'] || 50),
    maxQueryLimit: Number(map['query.max.limit'] || 500),
  };
})();

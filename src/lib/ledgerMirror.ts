import { APP_CONFIG } from '../data/projectFiles';

/**
 * Browser TypeScript mirror of Java's InputSanitizer & LedgerServiceScaleTimingTest logic.
 * Allows interactive inspection of hygiene rules and browser-engine timing (clearly distinguished
 * from real JVM mvn test execution).
 */

const CONTROL_AND_FORMAT_REGEX = /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]+/g;
const MULTI_WHITESPACE_REGEX = /\s+/g;
const SAFE_ID_REGEX = /^[A-Za-z0-9._:-]{1,64}$/;
const MAX_AMOUNT_CENTS = 999_999_999_999n; // 9,999,999,999.99

export type TransactionType = 'INCOME' | 'EXPENSE' | 'TRANSFER';

export interface HygieneEvaluation {
  ok: boolean;
  sanitized?: {
    id: string;
    category: string;
    merchant: string;
    amount: string;
    currency: string;
    description: string;
    query: string;
    limit: number;
  };
  errorType?: 'InvalidInputException' | 'RepositoryFailureException';
  field?: string;
  message?: string;
  repositoryCalled: boolean;
  removedControlChars: number;
  queryClamped: boolean;
}

export function cleanAndClamp(raw: string, maxLength: number): { cleaned: string; removedCount: number; clamped: boolean } {
  const matches = raw.match(CONTROL_AND_FORMAT_REGEX);
  const removedCount = matches ? matches.reduce((sum, m) => sum + m.length, 0) : 0;
  const withoutControls = raw.replace(CONTROL_AND_FORMAT_REGEX, ' ');
  const collapsed = withoutControls.replace(MULTI_WHITESPACE_REGEX, ' ').trim();
  const clamped = collapsed.length > maxLength;
  const cleaned = clamped ? collapsed.slice(0, maxLength).trim() : collapsed;
  return { cleaned, removedCount, clamped };
}

function validateAmount(rawAmount: string): { ok: true; formatted: string } | { ok: false; message: string } {
  const trimmed = rawAmount.trim();
  if (!trimmed) {
    return { ok: false, message: "Field 'amount' must not be null." };
  }
  if (!/^-?\d+(\.\d+)?$/.test(trimmed)) {
    return { ok: false, message: "Field 'amount' must be a valid decimal BigDecimal value." };
  }
  if (trimmed.startsWith('-')) {
    return { ok: false, message: "Field 'amount' must be non-negative." };
  }
  const [intPart, fracRaw = ''] = trimmed.split('.');
  const fracTrimmed = fracRaw.replace(/0+$/, '');
  if (fracTrimmed.length > 2) {
    return { ok: false, message: "Field 'amount' supports at most 2 decimal places." };
  }
  const paddedFrac = fracTrimmed.padEnd(2, '0');
  const cents = BigInt(intPart) * 100n + BigInt(paddedFrac);
  if (cents > MAX_AMOUNT_CENTS) {
    return { ok: false, message: "Field 'amount' exceeds maximum allowed ledger value." };
  }
  const formattedInt = intPart.replace(/^0+(?=\d)/, '') || '0';
  return { ok: true, formatted: `${formattedInt}.${paddedFrac}` };
}

export interface DraftInput {
  id: string;
  category: string;
  merchant: string;
  amount: string;
  currency: string;
  description: string;
  query: string;
  limit: string;
  simulateRepoError: boolean;
}

export function evaluateDraftHygiene(input: DraftInput): HygieneEvaluation {
  const idRes = cleanAndClamp(input.id, 64);
  const catRes = cleanAndClamp(input.category, APP_CONFIG.maxCategoryLength);
  const merchRes = cleanAndClamp(input.merchant, APP_CONFIG.maxMerchantLength);
  const descRes = cleanAndClamp(input.description, APP_CONFIG.maxDescriptionLength);
  const currRes = cleanAndClamp(input.currency, 3);
  const queryRes = cleanAndClamp(input.query, APP_CONFIG.maxQueryLength);
  const removedControlChars =
    idRes.removedCount +
    catRes.removedCount +
    merchRes.removedCount +
    descRes.removedCount +
    currRes.removedCount +
    queryRes.removedCount;

  if (!idRes.cleaned || !SAFE_ID_REGEX.test(idRes.cleaned)) {
    return {
      ok: false,
      errorType: 'InvalidInputException',
      field: 'id',
      message: "Field 'id' must be 1-64 characters matching [A-Za-z0-9._:-].",
      repositoryCalled: false,
      removedControlChars,
      queryClamped: queryRes.clamped,
    };
  }

  if (!catRes.cleaned) {
    return {
      ok: false,
      errorType: 'InvalidInputException',
      field: 'category',
      message: "Field 'category' must not be null, blank, or control-only.",
      repositoryCalled: false,
      removedControlChars,
      queryClamped: queryRes.clamped,
    };
  }

  if (!merchRes.cleaned) {
    return {
      ok: false,
      errorType: 'InvalidInputException',
      field: 'merchant',
      message: "Field 'merchant' must not be null, blank, or control-only.",
      repositoryCalled: false,
      removedControlChars,
      queryClamped: queryRes.clamped,
    };
  }

  const amountRes = validateAmount(input.amount);
  if (!amountRes.ok) {
    return {
      ok: false,
      errorType: 'InvalidInputException',
      field: 'amount',
      message: amountRes.message,
      repositoryCalled: false,
      removedControlChars,
      queryClamped: queryRes.clamped,
    };
  }

  const currency = currRes.cleaned.toUpperCase();
  if (currency.length !== 3) {
    return {
      ok: false,
      errorType: 'InvalidInputException',
      field: 'currency',
      message: "Field 'currency' must be a 3-letter ISO currency code.",
      repositoryCalled: false,
      removedControlChars,
      queryClamped: queryRes.clamped,
    };
  }

  const parsedLimit = input.limit.trim() === '' ? 0 : Number(input.limit);
  if (!Number.isInteger(parsedLimit) || parsedLimit < 0) {
    return {
      ok: false,
      errorType: 'InvalidInputException',
      field: 'limit',
      message: "Field 'limit' must be positive.",
      repositoryCalled: false,
      removedControlChars,
      queryClamped: queryRes.clamped,
    };
  }
  const effectiveLimit =
    parsedLimit === 0 ? APP_CONFIG.defaultQueryLimit : Math.min(parsedLimit, APP_CONFIG.maxQueryLimit);

  if (input.simulateRepoError) {
    return {
      ok: false,
      errorType: 'RepositoryFailureException',
      field: 'save',
      message: 'Unable to persist ledger entry due to a storage error.',
      repositoryCalled: true,
      removedControlChars,
      queryClamped: queryRes.clamped,
    };
  }

  return {
    ok: true,
    sanitized: {
      id: idRes.cleaned,
      category: catRes.cleaned,
      merchant: merchRes.cleaned,
      amount: amountRes.formatted,
      currency,
      description: descRes.cleaned,
      query: queryRes.cleaned,
      limit: effectiveLimit,
    },
    repositoryCalled: true,
    removedControlChars,
    queryClamped: queryRes.clamped,
  };
}

export interface BrowserBenchmarkResult {
  recordCount: number;
  seedMs: number;
  queryMs: number;
  summaryMs: number;
  seedBudgetMs: number;
  queryBudgetMs: number;
  seedWithinBudget: boolean;
  queryWithinBudget: boolean;
  sanitizedQuery: string;
  queryMatches: number;
  totalIncome: string;
  totalExpense: string;
  netBalance: string;
  sampleMatches: Array<{ id: string; category: string; merchant: string; amount: string; type: TransactionType }>;
  executedAt: string;
}

const CATEGORIES = ['Groceries', 'Dining', 'Rent', 'Utilities', 'Transport', 'Salary', 'Investments', 'Savings'];
const MERCHANTS = ['Northwind Market', 'Blue Bottle Cafe', 'Metro Transit', 'City Power', 'Acme Payroll', 'Harbor Books'];
const TYPES: TransactionType[] = ['INCOME', 'EXPENSE', 'TRANSFER'];

function formatCents(cents: bigint): string {
  const neg = cents < 0n;
  const abs = neg ? -cents : cents;
  const dollars = abs / 100n;
  const rem = (abs % 100n).toString().padStart(2, '0');
  return `${neg ? '-' : ''}$${dollars.toLocaleString('en-US')}.${rem}`;
}

export function runBrowserScaleBenchmark(
  rawQuery: string,
  categoryFilter: string,
  recordCount = APP_CONFIG.datasetSize,
): BrowserBenchmarkResult {
  const { cleaned: sanitizedQuery } = cleanAndClamp(rawQuery, APP_CONFIG.maxQueryLength);
  const { cleaned: sanitizedCategory } = cleanAndClamp(categoryFilter, APP_CONFIG.maxCategoryLength);

  // 1. Seed & sanitize dataset
  const tSeedStart = performance.now();
  const entries = new Array<{
    id: string;
    type: TransactionType;
    category: string;
    merchant: string;
    cents: number;
    description: string;
  }>(recordCount);

  for (let i = 0; i < recordCount; i++) {
    let type = TYPES[i % 3];
    let category = CATEGORIES[i % 8];
    let merchant = MERCHANTS[i % 6];
    if (i % 64 === 0) {
      type = 'EXPENSE';
      category = 'Dining';
      merchant = 'Blue Bottle Cafe';
    }
    const cents = 100 + ((i * 73) % 250_000);
    entries[i] = {
      id: `tx-${i}`,
      type,
      category,
      merchant,
      cents,
      description: `Ledger transaction ${i} at ${merchant}`,
    };
  }
  const seedMs = performance.now() - tSeedStart;

  // 2. Query linear scan (mirroring LedgerServiceScaleTimingTest stub)
  const qLower = sanitizedQuery.toLowerCase();
  const cLower = sanitizedCategory.toLowerCase();
  const limit = APP_CONFIG.defaultQueryLimit;
  const tQueryStart = performance.now();
  const matches: typeof entries = [];
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (cLower && e.category.toLowerCase() !== cLower) continue;
    if (qLower && !e.merchant.toLowerCase().includes(qLower) && !e.description.toLowerCase().includes(qLower)) {
      continue;
    }
    matches.push(e);
    if (matches.length >= limit) break;
  }
  const queryMs = performance.now() - tQueryStart;

  // 3. Exact integer-cent summary (mirroring BigDecimal exactness)
  const tSummaryStart = performance.now();
  let income = 0n;
  let expense = 0n;
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (e.type === 'INCOME') income += BigInt(e.cents);
    else if (e.type === 'EXPENSE') expense += BigInt(e.cents);
  }
  const net = income - expense;
  const summaryMs = performance.now() - tSummaryStart;

  return {
    recordCount,
    seedMs,
    queryMs,
    summaryMs,
    seedBudgetMs: APP_CONFIG.seedBudgetMs,
    queryBudgetMs: APP_CONFIG.queryBudgetMs,
    seedWithinBudget: seedMs <= APP_CONFIG.seedBudgetMs,
    queryWithinBudget: queryMs <= APP_CONFIG.queryBudgetMs,
    sanitizedQuery,
    queryMatches: matches.length,
    totalIncome: formatCents(income),
    totalExpense: formatCents(expense),
    netBalance: formatCents(net),
    sampleMatches: matches.slice(0, 6).map((m) => ({
      id: m.id,
      category: m.category,
      merchant: m.merchant,
      amount: formatCents(BigInt(m.cents)),
      type: m.type,
    })),
    executedAt: new Date().toLocaleTimeString(),
  };
}

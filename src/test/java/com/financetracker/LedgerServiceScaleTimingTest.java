package com.financetracker;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

import com.financetracker.config.AppConfig;
import com.financetracker.model.LedgerEntry;
import com.financetracker.model.LedgerSummary;
import com.financetracker.model.TimedResult;
import com.financetracker.model.TransactionType;
import com.financetracker.repository.LedgerRepository;
import com.financetracker.service.LedgerService;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Captor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
@DisplayName("LedgerService 80,000-Record Scale & Timing Budget Tests")
class LedgerServiceScaleTimingTest {

    private static final String[] CATEGORIES = {
            "Groceries", "Dining", "Rent", "Utilities", "Transport", "Salary", "Investments", "Savings"
    };
    private static final String[] MERCHANTS = {
            "Northwind Market", "Blue Bottle Cafe", "Metro Transit", "City Power", "Acme Payroll", "Harbor Books"
    };

    @Mock
    private LedgerRepository repository;

    @Captor
    private ArgumentCaptor<List<LedgerEntry>> batchCaptor;

    private AppConfig config;
    private LedgerService service;

    @BeforeEach
    void setUp() {
        config = AppConfig.load();
        service = new LedgerService(repository, config);
    }

    @Test
    @DisplayName("Seeds, queries, and summarizes 80,000 records within externalized timing budgets")
    void scaleDatasetMeetsSeedAndQueryBudgets() {
        int datasetSize = config.datasetSize();
        long seedBudgetMs = config.seedBudgetMs();
        long queryBudgetMs = config.queryBudgetMs();

        List<LedgerEntry> syntheticDataset = generateDataset(datasetSize);

        // Stub bulk seed against mocked repository (returns sanitized batch)
        when(repository.saveAll(anyList())).thenAnswer(inv -> inv.getArgument(0));

        // Stub search against in-memory filter backed by the generated 80,000 records
        when(repository.search(any(String.class), any(String.class), any(), anyInt())).thenAnswer(inv -> {
            String query = inv.getArgument(0, String.class).toLowerCase(Locale.ROOT);
            String category = inv.getArgument(1, String.class);
            TransactionType type = inv.getArgument(2, TransactionType.class);
            int limit = inv.getArgument(3, Integer.class);

            List<LedgerEntry> matches = new ArrayList<>(Math.min(limit, 64));
            for (LedgerEntry entry : syntheticDataset) {
                if (type != null && entry.type() != type) {
                    continue;
                }
                if (!category.isEmpty() && !entry.category().equalsIgnoreCase(category)) {
                    continue;
                }
                if (!query.isEmpty()
                        && !entry.merchant().toLowerCase(Locale.ROOT).contains(query)
                        && !entry.description().toLowerCase(Locale.ROOT).contains(query)) {
                    continue;
                }
                matches.add(entry);
                if (matches.size() >= limit) {
                    break;
                }
            }
            return matches;
        });

        when(repository.findAll()).thenReturn(syntheticDataset);

        // 1. Seed 80,000 entries and assert timing budget
        TimedResult<List<LedgerEntry>> seeded = service.seedEntries(syntheticDataset);
        double seedMs = seeded.elapsedMillis();

        // 2. Query 80,000 entries and assert timing budget
        TimedResult<List<LedgerEntry>> queried = service.searchEntries(
                "  Blue\tBottle  ",
                "Dining",
                TransactionType.EXPENSE,
                config.defaultQueryLimit());
        double queryMs = queried.elapsedMillis();

        // 3. Summarize all 80,000 entries
        TimedResult<LedgerSummary> summaryResult = service.summarizeLedger();
        double summaryMs = summaryResult.elapsedMillis();

        System.out.printf(
                Locale.ROOT,
                "[ScaleTiming] records=%d | seed=%.2fms (budget=%dms) | query=%.2fms (budget=%dms) | summary=%.2fms%n",
                datasetSize,
                seedMs,
                seedBudgetMs,
                queryMs,
                queryBudgetMs,
                summaryMs);

        // Verify Mockito interactions and captured batch size
        verify(repository).saveAll(batchCaptor.capture());
        verify(repository).search("Blue Bottle", "Dining", TransactionType.EXPENSE, config.defaultQueryLimit());
        verify(repository).findAll();
        verifyNoMoreInteractions(repository);

        assertEquals(datasetSize, batchCaptor.getValue().size());
        assertEquals(datasetSize, seeded.value().size());
        assertEquals(datasetSize, summaryResult.value().entryCount());
        assertTrue(!queried.value().isEmpty(), "Expected matching entries for Blue Bottle / Dining");

        assertTrue(
                seedMs <= seedBudgetMs,
                String.format(Locale.ROOT, "Seed time %.2fms exceeded budget %dms", seedMs, seedBudgetMs));
        assertTrue(
                queryMs <= queryBudgetMs,
                String.format(Locale.ROOT, "Query time %.2fms exceeded budget %dms", queryMs, queryBudgetMs));
    }

    private List<LedgerEntry> generateDataset(int count) {
        List<LedgerEntry> entries = new ArrayList<>(count);
        Instant base = Instant.parse("2025-01-01T00:00:00Z");
        TransactionType[] types = TransactionType.values();
        for (int i = 0; i < count; i++) {
            TransactionType type = types[i % types.length];
            String category = CATEGORIES[i % CATEGORIES.length];
            String merchant = MERCHANTS[i % MERCHANTS.length];
            // Keep Dining + Blue Bottle Cafe guaranteed inside the synthetic distribution
            if (i % 64 == 0) {
                type = TransactionType.EXPENSE;
                category = "Dining";
                merchant = "Blue Bottle Cafe";
            }
            long cents = 100L + ((i * 73L) % 250_000L);
            BigDecimal amount = BigDecimal.valueOf(cents, 2);
            entries.add(new LedgerEntry(
                    "tx-" + i,
                    base.plusSeconds(i * 60L),
                    type,
                    category,
                    merchant,
                    amount,
                    config.defaultCurrency(),
                    "Ledger transaction " + i + " at " + merchant));
        }
        return entries;
    }
}

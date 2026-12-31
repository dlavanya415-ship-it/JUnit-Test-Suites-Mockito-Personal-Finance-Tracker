package com.financetracker;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

import com.financetracker.config.AppConfig;
import com.financetracker.model.LedgerEntry;
import com.financetracker.model.LedgerEntryDraft;
import com.financetracker.model.LedgerSummary;
import com.financetracker.model.TimedResult;
import com.financetracker.model.TransactionType;
import com.financetracker.repository.LedgerRepository;
import com.financetracker.service.LedgerService;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Captor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
@DisplayName("LedgerService Unit Tests (Mockito 5)")
class LedgerServiceUnitTest {

    private static final Instant FIXED_INSTANT = Instant.parse("2026-03-15T10:30:00Z");

    @Mock
    private LedgerRepository repository;

    @Captor
    private ArgumentCaptor<LedgerEntry> entryCaptor;

    @Captor
    private ArgumentCaptor<String> queryCaptor;

    @Captor
    private ArgumentCaptor<String> categoryCaptor;

    @Captor
    private ArgumentCaptor<TransactionType> typeCaptor;

    @Captor
    private ArgumentCaptor<Integer> limitCaptor;

    private AppConfig config;
    private LedgerService service;

    @BeforeEach
    void setUp() {
        config = AppConfig.load();
        service = new LedgerService(repository, config);
    }

    @Test
    @DisplayName("recordEntry sanitizes text fields, normalizes amount scale, and delegates once")
    void recordEntrySanitizesAndPersists() {
        LedgerEntryDraft draft = new LedgerEntryDraft(
                "  tx-1001\t",
                FIXED_INSTANT,
                TransactionType.EXPENSE,
                "  Groceries\r\n ",
                "  Fresh\u0000Market\u200B  Co.  ",
                new BigDecimal("42.5"),
                " usd ",
                "Weekly\t produce\u0007 run");

        when(repository.save(any(LedgerEntry.class))).thenAnswer(inv -> inv.getArgument(0));

        TimedResult<LedgerEntry> result = service.recordEntry(draft);

        verify(repository).save(entryCaptor.capture());
        verifyNoMoreInteractions(repository);

        LedgerEntry captured = entryCaptor.getValue();
        assertEquals("tx-1001", captured.id());
        assertEquals("Groceries", captured.category());
        assertEquals("Fresh Market Co.", captured.merchant());
        assertEquals(new BigDecimal("42.50"), captured.amount());
        assertEquals("USD", captured.currency());
        assertEquals("Weekly produce run", captured.description());
        assertEquals(captured, result.value());
        assertTrue(result.elapsedNanos() >= 0L);
    }

    @Test
    @DisplayName("searchEntries clamps query length to configured max and applies default limit")
    void searchEntriesSanitizesAndClampsQuery() {
        String longQuery = " coffee ".repeat(30); // > 120 chars after trimming
        LedgerEntry match = new LedgerEntry(
                "tx-2001",
                FIXED_INSTANT,
                TransactionType.EXPENSE,
                "Dining",
                "Roasteria",
                new BigDecimal("6.75"),
                "USD",
                "Pour over coffee");

        when(repository.search(any(String.class), any(String.class), any(), anyInt()))
                .thenReturn(List.of(match));

        TimedResult<List<LedgerEntry>> result = service.searchEntries(
                longQuery,
                "  Dining\n",
                TransactionType.EXPENSE,
                null);

        verify(repository).search(
                queryCaptor.capture(),
                categoryCaptor.capture(),
                typeCaptor.capture(),
                limitCaptor.capture());
        verifyNoMoreInteractions(repository);

        assertTrue(queryCaptor.getValue().length() <= config.maxQueryLength());
        assertEquals("Dining", categoryCaptor.getValue());
        assertEquals(TransactionType.EXPENSE, typeCaptor.getValue());
        assertEquals(config.defaultQueryLimit(), limitCaptor.getValue());
        assertEquals(1, result.value().size());
        assertEquals("tx-2001", result.value().getFirst().id());
        assertTrue(result.elapsedNanos() >= 0L);
    }

    @Test
    @DisplayName("findEntryById normalizes identifier and returns stubbed Optional")
    void findEntryByIdDelegatesWithCleanId() {
        LedgerEntry expected = new LedgerEntry(
                "tx-3001",
                FIXED_INSTANT,
                TransactionType.INCOME,
                "Salary",
                "Acme Payroll",
                new BigDecimal("3500.00"),
                "USD",
                "March paycheck");

        when(repository.findById("tx-3001")).thenReturn(Optional.of(expected));

        Optional<LedgerEntry> found = service.findEntryById("  tx-3001\u0000 ");

        verify(repository).findById(queryCaptor.capture());
        verifyNoMoreInteractions(repository);
        assertEquals("tx-3001", queryCaptor.getValue());
        assertTrue(found.isPresent());
        assertEquals(new BigDecimal("3500.00"), found.get().amount());
    }

    @Test
    @DisplayName("deleteEntry forwards validated id and returns repository outcome")
    void deleteEntryReturnsRepositoryBoolean() {
        when(repository.deleteById("tx-4001")).thenReturn(true);

        boolean deleted = service.deleteEntry("tx-4001");

        verify(repository).deleteById("tx-4001");
        verifyNoMoreInteractions(repository);
        assertTrue(deleted);
    }

    @Test
    @DisplayName("summarizeLedger computes exact BigDecimal totals and net balance")
    void summarizeLedgerComputesExactTotals() {
        List<LedgerEntry> entries = List.of(
                new LedgerEntry("tx-1", FIXED_INSTANT, TransactionType.INCOME, "Salary", "Employer", new BigDecimal("5000.00"), "USD", ""),
                new LedgerEntry("tx-2", FIXED_INSTANT, TransactionType.EXPENSE, "Rent", "Landlord", new BigDecimal("1850.25"), "USD", ""),
                new LedgerEntry("tx-3", FIXED_INSTANT, TransactionType.EXPENSE, "Utilities", "Power Co", new BigDecimal("149.75"), "USD", ""),
                new LedgerEntry("tx-4", FIXED_INSTANT, TransactionType.TRANSFER, "Savings", "Vault", new BigDecimal("500.00"), "USD", ""));

        when(repository.findAll()).thenReturn(entries);

        TimedResult<LedgerSummary> result = service.summarizeLedger();

        verify(repository).findAll();
        verifyNoMoreInteractions(repository);

        LedgerSummary summary = result.value();
        assertEquals(new BigDecimal("5000.00"), summary.totalIncome());
        assertEquals(new BigDecimal("2000.00"), summary.totalExpense());
        assertEquals(new BigDecimal("500.00"), summary.totalTransfers());
        assertEquals(new BigDecimal("3000.00"), summary.netBalance());
        assertEquals(4, summary.entryCount());
        assertTrue(result.elapsedNanos() >= 0L);
    }
}

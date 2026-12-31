package com.financetracker;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

import com.financetracker.config.AppConfig;
import com.financetracker.exception.InvalidInputException;
import com.financetracker.exception.RepositoryFailureException;
import com.financetracker.model.LedgerEntry;
import com.financetracker.model.LedgerEntryDraft;
import com.financetracker.model.LedgerSummary;
import com.financetracker.model.TimedResult;
import com.financetracker.model.TransactionType;
import com.financetracker.repository.LedgerRepository;
import com.financetracker.service.LedgerService;
import com.financetracker.util.InputSanitizer;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Properties;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Captor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
@DisplayName("LedgerService Edge-Case & Security Hygiene Tests")
class LedgerServiceEdgeCaseTest {

    private static final Instant FIXED_INSTANT = Instant.parse("2026-04-01T12:00:00Z");

    @Mock
    private LedgerRepository repository;

    @Captor
    private ArgumentCaptor<String> stringCaptor;

    @Captor
    private ArgumentCaptor<Integer> intCaptor;

    private AppConfig config;
    private LedgerService service;

    @BeforeEach
    void setUp() {
        config = AppConfig.load();
        service = new LedgerService(repository, config);
    }

    @Test
    @DisplayName("Rejects null draft without touching repository")
    void rejectsNullDraft() {
        InvalidInputException ex = assertThrows(
                InvalidInputException.class,
                () -> service.recordEntry((LedgerEntryDraft) null));
        assertEquals("entry", ex.field());
        verifyNoInteractions(repository);
    }

    @Test
    @DisplayName("Rejects null and negative BigDecimal amounts without touching repository")
    void rejectsNullAndNegativeAmounts() {
        LedgerEntryDraft nullAmount = new LedgerEntryDraft(
                "tx-err-1", FIXED_INSTANT, TransactionType.EXPENSE, "Food", "Cafe", null, "USD", "");
        LedgerEntryDraft negativeAmount = new LedgerEntryDraft(
                "tx-err-2", FIXED_INSTANT, TransactionType.EXPENSE, "Food", "Cafe", new BigDecimal("-0.01"), "USD", "");
        LedgerEntryDraft tooManyDecimals = new LedgerEntryDraft(
                "tx-err-3", FIXED_INSTANT, TransactionType.EXPENSE, "Food", "Cafe", new BigDecimal("12.345"), "USD", "");

        assertEquals("amount", assertThrows(InvalidInputException.class, () -> service.recordEntry(nullAmount)).field());
        assertEquals("amount", assertThrows(InvalidInputException.class, () -> service.recordEntry(negativeAmount)).field());
        assertEquals("amount", assertThrows(InvalidInputException.class, () -> service.recordEntry(tooManyDecimals)).field());
        verifyNoInteractions(repository);
    }

    @Test
    @DisplayName("Accepts zero-value BigDecimal boundary amount normalized to scale 2")
    void acceptsZeroAmountBoundary() {
        LedgerEntryDraft zeroDraft = new LedgerEntryDraft(
                "tx-zero", FIXED_INSTANT, TransactionType.TRANSFER, "Reconcile", "Internal", BigDecimal.ZERO, "USD", "Opening");
        when(repository.save(any(LedgerEntry.class))).thenAnswer(inv -> inv.getArgument(0));

        TimedResult<LedgerEntry> saved = service.recordEntry(zeroDraft);

        verify(repository).save(any(LedgerEntry.class));
        verifyNoMoreInteractions(repository);
        assertEquals(new BigDecimal("0.00"), saved.value().amount());
    }

    @Test
    @DisplayName("Rejects control-character-only category and unsafe id characters")
    void rejectsControlOnlyFieldsAndUnsafeIds() {
        LedgerEntryDraft controlCategory = new LedgerEntryDraft(
                "tx-ctrl-1", FIXED_INSTANT, TransactionType.EXPENSE, "\u0000\u0007\t\n\u200B", "Shop", new BigDecimal("5.00"), "USD", "");
        LedgerEntryDraft badId = new LedgerEntryDraft(
                "tx; DROP TABLE ledger;--", FIXED_INSTANT, TransactionType.EXPENSE, "Food", "Shop", new BigDecimal("5.00"), "USD", "");

        assertEquals("category", assertThrows(InvalidInputException.class, () -> service.recordEntry(controlCategory)).field());
        assertEquals("id", assertThrows(InvalidInputException.class, () -> service.recordEntry(badId)).field());
        verifyNoInteractions(repository);
    }

    @Test
    @DisplayName("searchEntries strips control chars, clamps to exactly 120 chars, and caps excessive limit")
    void searchEntriesHandlesExtremeInputs() {
        String rawQuery = "\u0000" + "a".repeat(250) + "\r\n\u007F";
        when(repository.search(any(String.class), any(String.class), any(), anyInt()))
                .thenReturn(List.of());

        TimedResult<List<LedgerEntry>> result = service.searchEntries(rawQuery, null, null, 99999);

        verify(repository).search(stringCaptor.capture(), any(String.class), any(), intCaptor.capture());
        verifyNoMoreInteractions(repository);
        assertEquals(config.maxQueryLength(), stringCaptor.getValue().length());
        assertEquals(config.maxQueryLimit(), intCaptor.getValue());
        assertTrue(result.value().isEmpty());
    }

    @Test
    @DisplayName("searchEntries rejects negative limit without calling repository")
    void searchEntriesRejectsNegativeLimit() {
        InvalidInputException ex = assertThrows(
                InvalidInputException.class,
                () -> service.searchEntries("coffee", "Dining", TransactionType.EXPENSE, -5));
        assertEquals("limit", ex.field());
        verifyNoInteractions(repository);
    }

    @Test
    @DisplayName("Wraps underlying repository RuntimeException safely in RepositoryFailureException")
    void wrapsRepositoryFailureSafely() {
        RuntimeException sensitiveCause = new RuntimeException("jdbc:postgresql://secret-host/db password=xyz");
        when(repository.search(any(String.class), any(String.class), any(), anyInt()))
                .thenThrow(sensitiveCause);

        RepositoryFailureException ex = assertThrows(
                RepositoryFailureException.class,
                () -> service.searchEntries("rent", "", null, 10));

        verify(repository).search(any(String.class), any(String.class), any(), anyInt());
        verifyNoMoreInteractions(repository);

        assertEquals("search", ex.operation());
        assertEquals(sensitiveCause, ex.getCause());
        assertFalse(ex.getMessage().contains("password"));
        assertFalse(ex.getMessage().contains("jdbc:"));
    }

    @Test
    @DisplayName("Wraps null save return value into RepositoryFailureException")
    void wrapsNullSaveResult() {
        LedgerEntryDraft draft = new LedgerEntryDraft(
                "tx-null-save", FIXED_INSTANT, TransactionType.INCOME, "Bonus", "Acme", new BigDecimal("100.00"), "USD", "");
        when(repository.save(any(LedgerEntry.class))).thenReturn(null);

        RepositoryFailureException ex = assertThrows(
                RepositoryFailureException.class,
                () -> service.recordEntry(draft));

        verify(repository).save(any(LedgerEntry.class));
        verifyNoMoreInteractions(repository);
        assertEquals("save", ex.operation());
        assertNotNull(ex.getMessage());
    }

    @Test
    @DisplayName("summarizeLedger returns zeroed summary on empty repository")
    void summarizeEmptyLedger() {
        when(repository.findAll()).thenReturn(List.of());

        TimedResult<LedgerSummary> result = service.summarizeLedger();

        verify(repository).findAll();
        verifyNoMoreInteractions(repository);
        assertEquals(0, result.value().entryCount());
        assertEquals(new BigDecimal("0.00"), result.value().netBalance());
    }

    @Test
    @DisplayName("AppConfig rejects invalid non-positive properties")
    void appConfigValidatesBounds() {
        Properties bad = new Properties();
        bad.setProperty("dataset.size", "0");
        bad.setProperty("max.query.length", "120");
        bad.setProperty("max.merchant.length", "80");
        bad.setProperty("max.category.length", "40");
        bad.setProperty("max.description.length", "240");
        bad.setProperty("timing.seed.budget.ms", "2500");
        bad.setProperty("timing.query.budget.ms", "500");
        bad.setProperty("currency.default", "USD");
        bad.setProperty("query.default.limit", "50");
        bad.setProperty("query.max.limit", "500");

        assertThrows(IllegalArgumentException.class, () -> AppConfig.fromProperties(bad));
        assertEquals("", InputSanitizer.cleanAndClamp("\u0000\u001F\u007F", 120));
    }
}

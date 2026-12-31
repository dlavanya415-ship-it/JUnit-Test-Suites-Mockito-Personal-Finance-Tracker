package com.financetracker.service;

import com.financetracker.config.AppConfig;
import com.financetracker.exception.InvalidInputException;
import com.financetracker.exception.RepositoryFailureException;
import com.financetracker.model.LedgerEntry;
import com.financetracker.model.LedgerEntryDraft;
import com.financetracker.model.LedgerSummary;
import com.financetracker.model.TimedResult;
import com.financetracker.model.TransactionType;
import com.financetracker.repository.LedgerRepository;
import com.financetracker.util.InputSanitizer;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

/**
 * Core application service for recording, seeding, querying, and summarizing personal finance entries.
 *
 * <p>Guarantees:
 * <ul>
 *   <li>All caller inputs are sanitized and bounded before reaching {@link LedgerRepository}.</li>
 *   <li>Validation failures raise {@link InvalidInputException} with zero repository interaction.</li>
 *   <li>Repository failures are wrapped in {@link RepositoryFailureException} without leaking internals.</li>
 *   <li>Key operations return {@link TimedResult} measured with {@link System#nanoTime()}.</li>
 * </ul>
 */
public final class LedgerService {

    private final LedgerRepository repository;
    private final AppConfig config;

    public LedgerService(LedgerRepository repository, AppConfig config) {
        this.repository = Objects.requireNonNull(repository, "repository must not be null");
        this.config = Objects.requireNonNull(config, "config must not be null");
    }

    /**
     * Validates, sanitizes, and persists a raw untrusted ledger draft.
     */
    public TimedResult<LedgerEntry> recordEntry(LedgerEntryDraft draft) {
        LedgerEntry sanitized = sanitizeDraft(draft);
        return persistSanitized(sanitized);
    }

    /**
     * Validates, sanitizes, and persists a single ledger entry.
     */
    public TimedResult<LedgerEntry> recordEntry(LedgerEntry rawEntry) {
        if (rawEntry == null) {
            throw new InvalidInputException("entry", "Ledger entry must not be null.");
        }
        LedgerEntry sanitized = sanitizeEntry(rawEntry);
        return persistSanitized(sanitized);
    }

    private TimedResult<LedgerEntry> persistSanitized(LedgerEntry sanitized) {

        long startNanos = System.nanoTime();
        try {
            LedgerEntry saved = repository.save(sanitized);
            if (saved == null) {
                throw new RepositoryFailureException(
                        "save",
                        "Unable to persist ledger entry: repository returned no record.",
                        null);
            }
            long elapsed = System.nanoTime() - startNanos;
            return new TimedResult<>(saved, elapsed);
        } catch (RepositoryFailureException e) {
            throw e;
        } catch (RuntimeException e) {
            throw new RepositoryFailureException(
                    "save",
                    "Unable to persist ledger entry due to a storage error.",
                    e);
        }
    }

    /**
     * Sanitizes and bulk-seeds a batch of entries (used for scale timing benchmarks such as 80,000 records).
     */
    public TimedResult<List<LedgerEntry>> seedEntries(List<LedgerEntry> rawEntries) {
        if (rawEntries == null || rawEntries.isEmpty()) {
            throw new InvalidInputException("entries", "Seed entry batch must not be null or empty.");
        }
        long startNanos = System.nanoTime();
        List<LedgerEntry> sanitized = new ArrayList<>(rawEntries.size());
        for (LedgerEntry entry : rawEntries) {
            if (entry == null) {
                throw new InvalidInputException("entries", "Seed entry batch must not contain null records.");
            }
            sanitized.add(sanitizeEntry(entry));
        }
        try {
            List<LedgerEntry> saved = repository.saveAll(List.copyOf(sanitized));
            if (saved == null) {
                throw new RepositoryFailureException(
                        "saveAll",
                        "Unable to seed ledger entries: repository returned no result.",
                        null);
            }
            long elapsed = System.nanoTime() - startNanos;
            return new TimedResult<>(saved, elapsed);
        } catch (RepositoryFailureException e) {
            throw e;
        } catch (RuntimeException e) {
            throw new RepositoryFailureException(
                    "saveAll",
                    "Unable to seed ledger entries due to a storage error.",
                    e);
        }
    }

    /**
     * Searches entries using sanitized query text, optional category/type filters, and clamped limit.
     * Queries longer than {@link AppConfig#maxQueryLength()} are trimmed and clamped cleanly.
     */
    public TimedResult<List<LedgerEntry>> searchEntries(
            String rawQuery,
            String rawCategory,
            TransactionType type,
            Integer requestedLimit) {
        String cleanQuery = InputSanitizer.cleanAndClamp(rawQuery, config.maxQueryLength());
        String cleanCategory = InputSanitizer.cleanAndClamp(rawCategory, config.maxCategoryLength());
        int effectiveLimit = InputSanitizer.normalizeLimit(
                requestedLimit, config.defaultQueryLimit(), config.maxQueryLimit());

        long startNanos = System.nanoTime();
        try {
            List<LedgerEntry> matches = repository.search(cleanQuery, cleanCategory, type, effectiveLimit);
            List<LedgerEntry> safeResult = (matches == null) ? List.of() : List.copyOf(matches);
            long elapsed = System.nanoTime() - startNanos;
            return new TimedResult<>(safeResult, elapsed);
        } catch (RuntimeException e) {
            throw new RepositoryFailureException(
                    "search",
                    "Unable to execute ledger search due to a storage error.",
                    e);
        }
    }

    /**
     * Looks up a single entry by validated identifier.
     */
    public Optional<LedgerEntry> findEntryById(String rawId) {
        String validId = InputSanitizer.requireValidId(rawId);
        try {
            Optional<LedgerEntry> found = repository.findById(validId);
            return (found == null) ? Optional.empty() : found;
        } catch (RuntimeException e) {
            throw new RepositoryFailureException(
                    "findById",
                    "Unable to retrieve ledger entry due to a storage error.",
                    e);
        }
    }

    /**
     * Deletes a single entry by validated identifier.
     */
    public boolean deleteEntry(String rawId) {
        String validId = InputSanitizer.requireValidId(rawId);
        try {
            return repository.deleteById(validId);
        } catch (RuntimeException e) {
            throw new RepositoryFailureException(
                    "deleteById",
                    "Unable to delete ledger entry due to a storage error.",
                    e);
        }
    }

    /**
     * Computes exact {@link BigDecimal} income, expense, transfer, and net balance totals across all entries.
     */
    public TimedResult<LedgerSummary> summarizeLedger() {
        long startNanos = System.nanoTime();
        List<LedgerEntry> allEntries;
        try {
            List<LedgerEntry> loaded = repository.findAll();
            allEntries = (loaded == null) ? List.of() : loaded;
        } catch (RuntimeException e) {
            throw new RepositoryFailureException(
                    "findAll",
                    "Unable to load ledger entries for summary due to a storage error.",
                    e);
        }

        BigDecimal income = BigDecimal.ZERO.setScale(2, RoundingMode.UNNECESSARY);
        BigDecimal expense = BigDecimal.ZERO.setScale(2, RoundingMode.UNNECESSARY);
        BigDecimal transfers = BigDecimal.ZERO.setScale(2, RoundingMode.UNNECESSARY);

        for (LedgerEntry entry : allEntries) {
            if (entry == null) {
                continue;
            }
            BigDecimal amount = InputSanitizer.requireValidAmount(entry.amount());
            switch (entry.type()) {
                case INCOME -> income = income.add(amount);
                case EXPENSE -> expense = expense.add(amount);
                case TRANSFER -> transfers = transfers.add(amount);
            }
        }

        BigDecimal netBalance = income.subtract(expense);
        LedgerSummary summary = new LedgerSummary(income, expense, transfers, netBalance, allEntries.size());
        long elapsed = System.nanoTime() - startNanos;
        return new TimedResult<>(summary, elapsed);
    }

    /**
     * Sanitizes and validates an untrusted draft into an immutable domain {@link LedgerEntry}.
     */
    public LedgerEntry sanitizeDraft(LedgerEntryDraft raw) {
        if (raw == null) {
            throw new InvalidInputException("entry", "Ledger entry draft must not be null.");
        }
        return buildSanitized(
                raw.id(),
                raw.occurredAt(),
                raw.type(),
                raw.category(),
                raw.merchant(),
                raw.amount(),
                raw.currency(),
                raw.description());
    }

    /**
     * Sanitizes an already-constructed {@link LedgerEntry} prior to repository delegation.
     */
    public LedgerEntry sanitizeEntry(LedgerEntry raw) {
        if (raw == null) {
            throw new InvalidInputException("entry", "Ledger entry must not be null.");
        }
        return buildSanitized(
                raw.id(),
                raw.occurredAt(),
                raw.type(),
                raw.category(),
                raw.merchant(),
                raw.amount(),
                raw.currency(),
                raw.description());
    }

    private LedgerEntry buildSanitized(
            String rawId,
            Instant occurredAt,
            TransactionType type,
            String rawCategory,
            String rawMerchant,
            BigDecimal rawAmount,
            String rawCurrency,
            String rawDescription) {
        String validId = InputSanitizer.requireValidId(rawId);
        if (occurredAt == null) {
            throw new InvalidInputException("occurredAt", "Field 'occurredAt' must not be null.");
        }
        if (type == null) {
            throw new InvalidInputException("type", "Field 'type' must not be null.");
        }
        String cleanCategory = InputSanitizer.requireCleanText("category", rawCategory, config.maxCategoryLength());
        String cleanMerchant = InputSanitizer.requireCleanText("merchant", rawMerchant, config.maxMerchantLength());
        BigDecimal validAmount = InputSanitizer.requireValidAmount(rawAmount);
        String cleanCurrency = InputSanitizer.cleanAndClamp(rawCurrency, 3).toUpperCase();
        if (cleanCurrency.length() != 3) {
            throw new InvalidInputException("currency", "Field 'currency' must be a 3-letter ISO currency code.");
        }
        String cleanDescription = InputSanitizer.cleanAndClamp(rawDescription, config.maxDescriptionLength());

        return new LedgerEntry(
                validId,
                occurredAt,
                type,
                cleanCategory,
                cleanMerchant,
                validAmount,
                cleanCurrency,
                cleanDescription);
    }
}

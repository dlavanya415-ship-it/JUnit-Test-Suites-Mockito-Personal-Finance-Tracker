package com.financetracker.model;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Objects;

/**
 * Immutable financial ledger entry backed by Java 21 record semantics.
 * Monetary amounts are always non-negative {@link BigDecimal} values with explicit scale.
 */
public record LedgerEntry(
        String id,
        Instant occurredAt,
        TransactionType type,
        String category,
        String merchant,
        BigDecimal amount,
        String currency,
        String description) {

    public LedgerEntry {
        if (id == null || id.isBlank()) {
            throw new IllegalArgumentException("id must not be null or blank");
        }
        Objects.requireNonNull(occurredAt, "occurredAt must not be null");
        Objects.requireNonNull(type, "type must not be null");
        if (category == null || category.isBlank()) {
            throw new IllegalArgumentException("category must not be null or blank");
        }
        if (merchant == null || merchant.isBlank()) {
            throw new IllegalArgumentException("merchant must not be null or blank");
        }
        if (amount == null || amount.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("amount must be non-null and non-negative");
        }
        if (currency == null || currency.isBlank()) {
            throw new IllegalArgumentException("currency must not be null or blank");
        }
        description = (description == null) ? "" : description;
    }
}

package com.financetracker.model;

import java.math.BigDecimal;
import java.time.Instant;

/**
 * Unvalidated transport record allowing callers to pass raw untrusted strings and nullable/unbounded
 * {@link BigDecimal} values into {@link com.financetracker.service.LedgerService} for hygiene checks.
 */
public record LedgerEntryDraft(
        String id,
        Instant occurredAt,
        TransactionType type,
        String category,
        String merchant,
        BigDecimal amount,
        String currency,
        String description) {
}

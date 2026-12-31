package com.financetracker.model;

import java.math.BigDecimal;
import java.util.Objects;

/**
 * Aggregated balance view computed across a set of ledger entries.
 */
public record LedgerSummary(
        BigDecimal totalIncome,
        BigDecimal totalExpense,
        BigDecimal totalTransfers,
        BigDecimal netBalance,
        int entryCount) {

    public LedgerSummary {
        Objects.requireNonNull(totalIncome, "totalIncome must not be null");
        Objects.requireNonNull(totalExpense, "totalExpense must not be null");
        Objects.requireNonNull(totalTransfers, "totalTransfers must not be null");
        Objects.requireNonNull(netBalance, "netBalance must not be null");
        if (entryCount < 0) {
            throw new IllegalArgumentException("entryCount must be non-negative");
        }
    }
}

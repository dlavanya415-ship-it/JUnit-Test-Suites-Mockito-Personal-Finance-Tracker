package com.financetracker.repository;

import com.financetracker.model.LedgerEntry;
import com.financetracker.model.TransactionType;
import java.util.List;
import java.util.Optional;

/**
 * Persistence contract for personal finance ledger records.
 * Tested in isolation via Mockito 5 in unit, edge-case, and scale-timing suites.
 */
public interface LedgerRepository {

    LedgerEntry save(LedgerEntry entry);

    List<LedgerEntry> saveAll(List<LedgerEntry> entries);

    Optional<LedgerEntry> findById(String id);

    List<LedgerEntry> findAll();

    List<LedgerEntry> search(String query, String category, TransactionType type, int limit);

    boolean deleteById(String id);
}

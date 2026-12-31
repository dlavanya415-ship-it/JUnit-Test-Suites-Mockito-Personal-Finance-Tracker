package com.financetracker.exception;

import java.io.Serial;

/**
 * Wraps unexpected persistence or repository failures behind a stable, safe domain message.
 * Prevents low-level storage exceptions, SQL fragments, or driver internals from leaking upward.
 */
public final class RepositoryFailureException extends RuntimeException {

    @Serial
    private static final long serialVersionUID = 1L;

    private final String operation;

    public RepositoryFailureException(String operation, String safeMessage, Throwable cause) {
        super(safeMessage, cause);
        this.operation = operation;
    }

    public String operation() {
        return operation;
    }
}

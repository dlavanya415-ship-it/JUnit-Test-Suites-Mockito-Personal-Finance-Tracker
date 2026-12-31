package com.financetracker.exception;

import java.io.Serial;

/**
 * Thrown when caller-supplied ledger input violates hygiene, bounds, or monetary constraints.
 * Messages are safe to expose to API callers and never echo raw control characters or internal stack details.
 */
public final class InvalidInputException extends RuntimeException {

    @Serial
    private static final long serialVersionUID = 1L;

    private final String field;

    public InvalidInputException(String field, String message) {
        super(message);
        this.field = field;
    }

    public String field() {
        return field;
    }
}

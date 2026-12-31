package com.financetracker.model;

import java.util.Objects;

/**
 * Pairs a service result with its measured wall-clock execution duration captured via {@link System#nanoTime()}.
 *
 * @param value        operation result payload
 * @param elapsedNanos elapsed nanoseconds measured around the operation
 * @param <T>          payload type
 */
public record TimedResult<T>(T value, long elapsedNanos) {

    public TimedResult {
        Objects.requireNonNull(value, "value must not be null");
        if (elapsedNanos < 0L) {
            throw new IllegalArgumentException("elapsedNanos must be non-negative");
        }
    }

    public double elapsedMillis() {
        return elapsedNanos / 1_000_000.0;
    }
}

package com.financetracker.util;

import com.financetracker.exception.InvalidInputException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.regex.Pattern;

/**
 * Stateless input-hygiene helper applied at the service boundary before any repository call.
 * Strips ASCII and Unicode control/format characters, trims whitespace, clamps lengths,
 * and enforces non-null, non-negative, finite monetary bounds on {@link BigDecimal}.
 */
public final class InputSanitizer {

    // Matches ASCII control chars (0x00-0x1F, 0x7F), Unicode C1 controls, and invisible format chars (e.g. U+200B).
    private static final Pattern CONTROL_AND_FORMAT_CHARS = Pattern.compile("[\\p{Cc}\\p{Cf}]+");
    private static final Pattern MULTI_WHITESPACE = Pattern.compile("\\s+");
    private static final Pattern SAFE_ID_PATTERN = Pattern.compile("^[A-Za-z0-9._:-]{1,64}$");
    private static final BigDecimal MAX_AMOUNT = new BigDecimal("9999999999.99");
    private static final int MONEY_SCALE = 2;

    private InputSanitizer() {
    }

    /**
     * Strips control/format characters, collapses repeated whitespace, trims ends,
     * and clamps the result to {@code maxLength} characters.
     */
    public static String cleanAndClamp(String raw, int maxLength) {
        if (maxLength <= 0) {
            throw new IllegalArgumentException("maxLength must be positive");
        }
        if (raw == null) {
            return "";
        }
        String withoutControls = CONTROL_AND_FORMAT_CHARS.matcher(raw).replaceAll(" ");
        String collapsed = MULTI_WHITESPACE.matcher(withoutControls).replaceAll(" ").trim();
        if (collapsed.length() <= maxLength) {
            return collapsed;
        }
        return collapsed.substring(0, maxLength).trim();
    }

    /**
     * Cleans a required text field and rejects empty results after stripping control characters.
     */
    public static String requireCleanText(String field, String raw, int maxLength) {
        String cleaned = cleanAndClamp(raw, maxLength);
        if (cleaned.isEmpty()) {
            throw new InvalidInputException(field, "Field '" + field + "' must not be null, blank, or control-only.");
        }
        return cleaned;
    }

    /**
     * Validates and normalizes an entry identifier against an explicit safe character set.
     */
    public static String requireValidId(String rawId) {
        String cleaned = cleanAndClamp(rawId, 64);
        if (cleaned.isEmpty() || !SAFE_ID_PATTERN.matcher(cleaned).matches()) {
            throw new InvalidInputException(
                    "id",
                    "Field 'id' must be 1-64 characters matching [A-Za-z0-9._:-].");
        }
        return cleaned;
    }

    /**
     * Enforces non-null, non-negative, upper-bounded monetary values with exact 2-decimal precision.
     * Rejects values carrying more than 2 significant fractional digits rather than silently rounding.
     */
    public static BigDecimal requireValidAmount(BigDecimal amount) {
        if (amount == null) {
            throw new InvalidInputException("amount", "Field 'amount' must not be null.");
        }
        if (amount.compareTo(BigDecimal.ZERO) < 0) {
            throw new InvalidInputException("amount", "Field 'amount' must be non-negative.");
        }
        if (amount.compareTo(MAX_AMOUNT) > 0) {
            throw new InvalidInputException("amount", "Field 'amount' exceeds maximum allowed ledger value.");
        }
        BigDecimal normalized = amount.stripTrailingZeros();
        if (normalized.scale() > MONEY_SCALE) {
            throw new InvalidInputException("amount", "Field 'amount' supports at most 2 decimal places.");
        }
        return amount.setScale(MONEY_SCALE, RoundingMode.UNNECESSARY);
    }

    /**
     * Validates a query result limit, falling back to {@code defaultLimit} when null or zero.
     */
    public static int normalizeLimit(Integer requestedLimit, int defaultLimit, int maxLimit) {
        if (requestedLimit == null || requestedLimit == 0) {
            return defaultLimit;
        }
        if (requestedLimit < 0) {
            throw new InvalidInputException("limit", "Field 'limit' must be positive.");
        }
        return Math.min(requestedLimit, maxLimit);
    }
}

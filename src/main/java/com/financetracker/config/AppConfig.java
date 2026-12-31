package com.financetracker.config;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Objects;
import java.util.Properties;
import java.util.Set;

/**
 * Immutable configuration bound from {@code config/application.properties}.
 * Validates every numeric and string bound at load time so invalid config fails fast.
 */
public final class AppConfig {

    private static final String DEFAULT_CONFIG_PATH = "config/application.properties";
    private static final String CONFIG_PATH_PROPERTY = "app.config.path";
    private static final Set<String> ALLOWED_CURRENCIES = Set.of("USD", "EUR", "GBP", "INR", "JPY", "CAD", "AUD");

    private final int datasetSize;
    private final int maxQueryLength;
    private final int maxMerchantLength;
    private final int maxCategoryLength;
    private final int maxDescriptionLength;
    private final long seedBudgetMs;
    private final long queryBudgetMs;
    private final String defaultCurrency;
    private final int defaultQueryLimit;
    private final int maxQueryLimit;

    public AppConfig(
            int datasetSize,
            int maxQueryLength,
            int maxMerchantLength,
            int maxCategoryLength,
            int maxDescriptionLength,
            long seedBudgetMs,
            long queryBudgetMs,
            String defaultCurrency,
            int defaultQueryLimit,
            int maxQueryLimit) {
        this.datasetSize = requirePositive("dataset.size", datasetSize);
        this.maxQueryLength = requirePositive("max.query.length", maxQueryLength);
        this.maxMerchantLength = requirePositive("max.merchant.length", maxMerchantLength);
        this.maxCategoryLength = requirePositive("max.category.length", maxCategoryLength);
        this.maxDescriptionLength = requirePositive("max.description.length", maxDescriptionLength);
        this.seedBudgetMs = requirePositiveLong("timing.seed.budget.ms", seedBudgetMs);
        this.queryBudgetMs = requirePositiveLong("timing.query.budget.ms", queryBudgetMs);
        this.defaultCurrency = requireAllowedCurrency(defaultCurrency);
        this.defaultQueryLimit = requirePositive("query.default.limit", defaultQueryLimit);
        this.maxQueryLimit = requirePositive("query.max.limit", maxQueryLimit);
        if (this.defaultQueryLimit > this.maxQueryLimit) {
            throw new IllegalArgumentException(
                    "query.default.limit (" + this.defaultQueryLimit + ") cannot exceed query.max.limit ("
                            + this.maxQueryLimit + ")");
        }
    }

    /**
     * Loads configuration from the {@code app.config.path} system property if set,
     * otherwise from {@code config/application.properties}.
     */
    public static AppConfig load() {
        String override = System.getProperty(CONFIG_PATH_PROPERTY);
        Path path = (override != null && !override.isBlank())
                ? Path.of(override)
                : Path.of(DEFAULT_CONFIG_PATH);
        return loadFrom(path);
    }

    /**
     * Loads and validates configuration from an explicit file path.
     */
    public static AppConfig loadFrom(Path path) {
        Objects.requireNonNull(path, "config path must not be null");
        if (!Files.exists(path)) {
            throw new IllegalStateException("Configuration file not found: " + path.toAbsolutePath());
        }
        Properties props = new Properties();
        try (InputStream in = Files.newInputStream(path)) {
            props.load(in);
        } catch (IOException e) {
            throw new IllegalStateException("Failed to read configuration file: " + path.toAbsolutePath(), e);
        }
        return fromProperties(props);
    }

    /**
     * Binds configuration from an already-loaded {@link Properties} instance.
     */
    public static AppConfig fromProperties(Properties props) {
        Objects.requireNonNull(props, "properties must not be null");
        return new AppConfig(
                parseInt(props, "dataset.size"),
                parseInt(props, "max.query.length"),
                parseInt(props, "max.merchant.length"),
                parseInt(props, "max.category.length"),
                parseInt(props, "max.description.length"),
                parseLong(props, "timing.seed.budget.ms"),
                parseLong(props, "timing.query.budget.ms"),
                requireText(props, "currency.default").toUpperCase(),
                parseInt(props, "query.default.limit"),
                parseInt(props, "query.max.limit"));
    }

    public int datasetSize() {
        return datasetSize;
    }

    public int maxQueryLength() {
        return maxQueryLength;
    }

    public int maxMerchantLength() {
        return maxMerchantLength;
    }

    public int maxCategoryLength() {
        return maxCategoryLength;
    }

    public int maxDescriptionLength() {
        return maxDescriptionLength;
    }

    public long seedBudgetMs() {
        return seedBudgetMs;
    }

    public long queryBudgetMs() {
        return queryBudgetMs;
    }

    public String defaultCurrency() {
        return defaultCurrency;
    }

    public int defaultQueryLimit() {
        return defaultQueryLimit;
    }

    public int maxQueryLimit() {
        return maxQueryLimit;
    }

    private static int parseInt(Properties props, String key) {
        String raw = requireText(props, key);
        try {
            return Integer.parseInt(raw);
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException("Invalid integer for property '" + key + "': " + raw, e);
        }
    }

    private static long parseLong(Properties props, String key) {
        String raw = requireText(props, key);
        try {
            return Long.parseLong(raw);
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException("Invalid long for property '" + key + "': " + raw, e);
        }
    }

    private static String requireText(Properties props, String key) {
        String value = props.getProperty(key);
        if (value == null || value.trim().isEmpty()) {
            throw new IllegalArgumentException("Missing required property: " + key);
        }
        return value.trim();
    }

    private static int requirePositive(String key, int value) {
        if (value <= 0) {
            throw new IllegalArgumentException("Property '" + key + "' must be positive, got: " + value);
        }
        return value;
    }

    private static long requirePositiveLong(String key, long value) {
        if (value <= 0L) {
            throw new IllegalArgumentException("Property '" + key + "' must be positive, got: " + value);
        }
        return value;
    }

    private static String requireAllowedCurrency(String currency) {
        if (currency == null || !ALLOWED_CURRENCIES.contains(currency.trim().toUpperCase())) {
            throw new IllegalArgumentException("Unsupported currency.default: " + currency);
        }
        return currency.trim().toUpperCase();
    }
}

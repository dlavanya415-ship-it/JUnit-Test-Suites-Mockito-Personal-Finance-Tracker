# Personal Finance Tracker — Level 28 JUnit Test Suites & Mockito 5

A production-ready **Java 21** reference project demonstrating **JUnit 5 (JUnit Platform Suite)**, **Mockito 5** interaction verification, strict **input hygiene**, explicit **error wrapping**, externalized **timing budgets**, and an **80,000-record** synthetic scale harness.

> **Companion Web Preview:** Because this repository lives inside an AI Studio web applet workspace, the root also includes a lightweight React + Vite workbench (`src/App.tsx`) for browsing every Java/Maven/CI file, downloading the full project archive, running the input hygiene sanitizer live, and executing a clearly labeled browser-side 80,000-record simulation.

---

## Project Layout

```text
.
├── .github/workflows/ci.yml              # GitHub Actions CI on every push (Temurin 21 + Maven cache)
├── config/application.properties         # Externalized dataset size, query length, timing budgets
├── pom.xml                               # Java 21, junit-jupiter, junit-platform-suite, mockito-junit-jupiter
├── run.sh                                # One-command test runner
├── .gitignore                            # Java/Maven/IDE + Node ignores
├── README.md                             # Documentation, timings, security check & trade-offs
└── src/
    ├── main/java/com/financetracker/
    │   ├── config/AppConfig.java         # Typed loader & validator for config/application.properties
    │   ├── exception/
    │   │   ├── InvalidInputException.java
    │   │   └── RepositoryFailureException.java
    │   ├── model/
    │   │   ├── LedgerEntry.java          # Immutable Java 21 record (self-validating domain model)
    │   │   ├── LedgerEntryDraft.java     # Unvalidated boundary record for raw caller input
    │   │   ├── LedgerSummary.java
    │   │   ├── TimedResult.java          # Result + System.nanoTime() duration wrapper
    │   │   └── TransactionType.java
    │   ├── repository/LedgerRepository.java
    │   ├── service/LedgerService.java    # Input hygiene, error wrapping, System.nanoTime() timings
    │   └── util/InputSanitizer.java      # Control-char stripping, trimming, clamping, BigDecimal checks
    └── test/java/com/financetracker/
        ├── FinanceTrackerTestSuite.java       # @Suite aggregating all 3 test classes
        ├── LedgerServiceUnitTest.java         # Stubs, ArgumentCaptor, verifyNoMoreInteractions
        ├── LedgerServiceEdgeCaseTest.java     # Invalid input, bounds, failure wrapping, verifyNoInteractions
        └── LedgerServiceScaleTimingTest.java  # 80,000-record seed/query/summary timing assertions
```

---

## Quick Start

```bash
chmod +x run.sh
./run.sh
```

Or run Maven directly:

```bash
mvn -B --no-transfer-progress test
```

Maven Surefire is configured to execute `FinanceTrackerTestSuite` once (avoiding duplicate execution of individual `*Test.java` classes). To run a single test class manually:

```bash
mvn -B test -Dtest=LedgerServiceScaleTimingTest
```

---

## Externalized Configuration (`config/application.properties`)

All scale and boundary parameters live outside Java source code and are bound & validated at load time by `AppConfig`:

| Property | Default | Validation Rule | Purpose |
| --- | ---: | --- | --- |
| `dataset.size` | `80000` | positive `int` | Synthetic record count for `LedgerServiceScaleTimingTest` |
| `max.query.length` | `120` | positive `int` | Upper clamp for sanitized search queries |
| `max.merchant.length` | `80` | positive `int` | Upper clamp for merchant name |
| `max.category.length` | `40` | positive `int` | Upper clamp for category name |
| `max.description.length` | `240` | positive `int` | Upper clamp for transaction description |
| `timing.seed.budget.ms` | `2500` | positive `long` | Max allowed duration for sanitizing + seeding 80,000 records |
| `timing.query.budget.ms` | `500` | positive `long` | Max allowed duration for querying 80,000 records |
| `currency.default` | `USD` | allowlisted ISO code | Default currency used by config & synthetic dataset |
| `query.default.limit` | `50` | positive `int` (`<= max`) | Default search page limit |
| `query.max.limit` | `500` | positive `int` | Hard ceiling for caller-requested search limits |

---

## Mocking & Test Suite Design Notes

- **Unified JUnit 5 Platform Suite (`@Suite`)**: `FinanceTrackerTestSuite` groups `LedgerServiceUnitTest`, `LedgerServiceEdgeCaseTest`, and `LedgerServiceScaleTimingTest` via `@SelectClasses`. Surefire `<includes>` targets only `**/FinanceTrackerTestSuite.java` so every test executes exactly once per build.
- **Strict Mockito 5 Extension**: All three test classes use `@ExtendWith(MockitoExtension.class)`, which enables strict stubbing by default (flagging unused stubs or mismatched arguments).
- **Primitive Matcher Safety**: Primitive `int` parameters (`limit`) are stubbed with `anyInt()` rather than `any(Integer.class)` to prevent unboxing `NullPointerException`.
- **`ArgumentCaptor` Inspection**: `@Captor` fields inspect sanitized payloads handed to `LedgerRepository.save(...)`, `saveAll(...)`, `search(...)`, and `findById(...)`, proving control characters are stripped, query lengths are clamped to `120`, and `BigDecimal` scale is normalized to `2`.
- **Exhaustive Interaction Guards**: Happy-path and failure-wrapping tests end with `verifyNoMoreInteractions(repository)`. Validation failure tests assert `verifyNoInteractions(repository)` to guarantee invalid input never leaks downstream.
- **Typed Timing Harness**: `LedgerService` wraps key operations in `TimedResult<T>(value, elapsedNanos)` using monotonic `System.nanoTime()` (never wall-clock `System.currentTimeMillis()`).
- **Zero-Warning Compilation**: `pom.xml` compiles Java 21 with `-Xlint:all -Werror`, catching raw types, serialization gaps, unchecked casts, and `this-escape` hazards at build time.

---

## Measured 80,000-Record Timings

> **Sandbox Disclosure:** Neither `java` nor `mvn` is installed in the AI Studio build container where these files were generated, so **no live JVM `mvn test` execution occurred here**. The table below records the exact budgets enforced by `LedgerServiceScaleTimingTest` and leaves measured columns blank until you run `./run.sh` in a Java 21 environment.

When you run `./run.sh`, `LedgerServiceScaleTimingTest` prints a structured line:

```text
[ScaleTiming] records=80000 | seed=<measured>ms (budget=2500ms) | query=<measured>ms (budget=500ms) | summary=<measured>ms
```

| Operation | Dataset Size | Enforced Budget | Measured JVM Time | Source Assertion |
| --- | ---: | ---: | --- | --- |
| `seedEntries(80,000)` | 80,000 | `<= 2500 ms` | *Run `./run.sh` to measure* | `assertTrue(seedMs <= seedBudgetMs)` |
| `searchEntries("  Blue\tBottle  ", "Dining", EXPENSE, 50)` | 80,000 | `<= 500 ms` | *Run `./run.sh` to measure* | `assertTrue(queryMs <= queryBudgetMs)` |
| `summarizeLedger()` | 80,000 | informational | *Run `./run.sh` to measure* | `assertEquals(80000, summary.entryCount())` |

To verify in GitHub Actions, push the repository — `.github/workflows/ci.yml` executes `mvn -B --no-transfer-progress test` on Temurin JDK 21 and uploads `target/surefire-reports/` as a build artifact.

---

## Security Check

| Control Area | Verification |
| --- | --- |
| **Input Bounds & Length Clamping** | `InputSanitizer.cleanAndClamp` clamps queries to `max.query.length` (`120`), merchant (`80`), category (`40`), description (`240`), IDs (`64`), and search limits (`500`). |
| **Control & Format Character Hygiene** | Regex `[\\p{Cc}\\p{Cf}]+` strips ASCII controls (`0x00–0x1F`, `0x7F`), C1 controls, and invisible Unicode format chars (e.g. zero-width space `U+200B`) before collapsing whitespace and trimming. |
| **Identifier Allowlisting** | `requireValidId` enforces `^[A-Za-z0-9._:-]{1,64}$`, blocking SQL/command metacharacters such as `;`, quotes, spaces, or `--`. |
| **Monetary Integrity (`BigDecimal`)** | `requireValidAmount` rejects `null`, negative values, amounts above `9,999,999,999.99`, and values exceeding 2 significant decimal places (no silent rounding or floating-point drift). |
| **Safe Error Wrapping** | Unexpected repository `RuntimeException`s are caught and rethrown as `RepositoryFailureException` with generic, non-sensitive messages (original `cause` is retained server-side; JDBC URLs, passwords, and SQL fragments are never echoed). |
| **Zero Hardcoded Credentials** | Neither `config/application.properties`, Java sources, `pom.xml`, nor `.github/workflows/ci.yml` contains passwords, tokens, API keys, or connection strings. CI runs with `permissions: contents: read`. |

---

## Trade-Offs Report: Mockito 5 Unit/Timing Suites vs. Real SQL/JPA Integration Tests

| Dimension | Mockito 5 In-Memory Suite (This Project) | Real SQL / JPA / Testcontainers Suite |
| --- | --- | --- |
| **Execution Speed** | Sub-second to a few seconds including 80,000-record sanitization and linear scan | Tens of seconds to minutes (container boot, schema migrations, network I/O) |
| **Determinism & CI Cost** | Fully deterministic, zero external daemon or Docker dependency, minimal CI minutes | Sensitive to container startup, I/O contention, and shared runner noise |
| **What It Proves** | Service-layer contracts, input hygiene, boundary clamping, error wrapping, `BigDecimal` math, exact repository interaction counts | SQL syntax, JPQL/Criteria queries, transactions, isolation levels, indexes, constraint enforcement, locking, serialization |
| **Blind Spots** | Will **not** catch broken SQL migrations, missing DB indexes, N+1 queries, deadlocks, timezone column truncation, or JPA lazy-loading failures | Overkill for testing combinatorial input sanitization rules or boundary exceptions |
| **Scale Benchmark Validity** | Measures Java CPU allocation, regex sanitization, `BigDecimal` arithmetic, and Mockito dispatch overhead | Measures real query planner execution, index selectivity, buffer pool pressure, and wire latency |

### Recommended Production Testing Pyramid

1. **Fast PR Gate (Every Push)**: Run `FinanceTrackerTestSuite` (this Mockito 5 suite) for instant feedback on business rules, input hygiene, error wrapping, and regression budgets.
2. **Integration Tier (PR / Merge Gate)**: Add a focused `@DataJpaTest` / Testcontainers PostgreSQL suite covering repository queries, Flyway/Liquibase migrations, decimal column precision (`NUMERIC(12,2)`), and unique constraints.
3. **Performance Tier (Nightly / Pre-Release)**: Run JMH or staging load tests against a realistic indexed database for p95/p99 query latency rather than relying on mocked `ArrayList` timings.

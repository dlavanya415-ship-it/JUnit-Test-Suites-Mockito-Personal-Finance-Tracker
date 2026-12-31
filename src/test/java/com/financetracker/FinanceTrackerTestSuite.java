package com.financetracker;

import org.junit.platform.suite.api.SelectClasses;
import org.junit.platform.suite.api.Suite;
import org.junit.platform.suite.api.SuiteDisplayName;

/**
 * Master JUnit 5 Platform Suite aggregating unit, edge-case hygiene, and 80,000-record timing tests.
 */
@Suite
@SuiteDisplayName("Personal Finance Tracker — Level 28 JUnit 5 & Mockito 5 Test Suite")
@SelectClasses({
        LedgerServiceUnitTest.class,
        LedgerServiceEdgeCaseTest.class,
        LedgerServiceScaleTimingTest.class
})
public class FinanceTrackerTestSuite {
}

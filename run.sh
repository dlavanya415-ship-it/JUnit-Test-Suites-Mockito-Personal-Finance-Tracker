#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

CONFIG_FILE="config/application.properties"

if ! command -v java >/dev/null 2>&1; then
  echo "Error: Java 21 is required on PATH. Install Temurin 21 and retry." >&2
  exit 1
fi

if ! command -v mvn >/dev/null 2>&1; then
  echo "Error: Apache Maven is required on PATH. Install Maven 3.9+ and retry." >&2
  exit 1
fi

if [[ ! -f "$CONFIG_FILE" ]]; then
  echo "Error: Missing externalized config at $CONFIG_FILE" >&2
  exit 1
fi

echo "==> Java runtime:"
java -version

echo "==> Running FinanceTrackerTestSuite (Java 21 / JUnit 5 / Mockito 5)..."
mvn -B --no-transfer-progress test -Dapp.config.path="$SCRIPT_DIR/$CONFIG_FILE" "$@"

echo "==> Surefire report location: target/surefire-reports/"

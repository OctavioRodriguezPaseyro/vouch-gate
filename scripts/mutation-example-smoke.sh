#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
EXAMPLE="$ROOT/examples/mutation-evidence-demo"
CLI="$ROOT/dist/cli.js"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

cd "$EXAMPLE"
node scripts/build-fixtures.mjs >/dev/null
node scripts/check-fixtures.mjs >/dev/null
cd "$ROOT"
git diff --exit-code examples/mutation-evidence-demo/mutation >/dev/null

cp -a "$EXAMPLE" "$TMP/good"
cd "$TMP/good"
git init -q -b main
git config user.email "mutation-demo@example.com"
git config user.name "Mutation Demo"
git add -A
git commit -qm "mutation evidence demo"
node "$CLI" validate >/dev/null
node "$CLI" run --base HEAD >/dev/null
node "$CLI" gate --allow-trivial-base >/dev/null
node "$CLI" review >/dev/null
node "$CLI" verify >/dev/null

cp -a "$EXAMPLE" "$TMP/bad"
cd "$TMP/bad"
cp mutation/fixtures/bad-survivor.json mutation/evidence.json
cp mutation/fixtures/bad-survivor.anchor.json .vouch/mutation-anchor.json
git init -q -b main
git config user.email "mutation-demo@example.com"
git config user.name "Mutation Demo"
git add -A
git commit -qm "mutation evidence demo with survivor"
node "$CLI" run --base HEAD >/dev/null
if node "$CLI" gate --allow-trivial-base >/dev/null 2>&1; then
  echo "expected the bad mutation report to fail the gate" >&2
  exit 1
fi
gate_output="$(node "$CLI" gate 2>&1 || true)"
if ! printf '%s\n' "$gate_output" | grep -qE "REGRESSION_FAILED|BLOCKER_FAILED"; then
  echo "bad mutation report did not produce a blocked claim" >&2
  exit 1
fi

cp -a "$EXAMPLE" "$TMP/stale"
cd "$TMP/stale"
printf '\n// changed after the report\n' >> src/format.mjs
git init -q -b main
git config user.email "mutation-demo@example.com"
git config user.name "Mutation Demo"
git add -A
git commit -qm "source changed after mutation report"
set +e
node scripts/mutation-check.mjs >"$TMP/stale.json" 2>/dev/null
status=$?
set -e
if [ "$status" -ne 2 ]; then
  echo "stale mutation report should exit 2, got $status" >&2
  exit 1
fi
if ! grep -q "MUTATION_HASH_MISMATCH" "$TMP/stale.json"; then
  echo "stale mutation report did not report MUTATION_HASH_MISMATCH" >&2
  exit 1
fi

cp -a "$EXAMPLE" "$TMP/environment"
cd "$TMP/environment"
printf '\n' >> mutation/execution-env.json
git init -q -b main
git config user.email "mutation-demo@example.com"
git config user.name "Mutation Demo"
git add -A
git commit -qm "environment changed after mutation report"
set +e
node scripts/mutation-check.mjs >"$TMP/environment.json" 2>/dev/null
status=$?
set -e
if [ "$status" -ne 2 ]; then
  echo "changed environment should exit 2, got $status" >&2
  exit 1
fi
if ! grep -q "MUTATION_ENVIRONMENT_MISMATCH" "$TMP/environment.json"; then
  echo "changed environment did not report MUTATION_ENVIRONMENT_MISMATCH" >&2
  exit 1
fi

echo "mutation example smoke: ok"

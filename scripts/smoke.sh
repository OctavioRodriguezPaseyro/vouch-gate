#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

cd "$ROOT"
npm run build >/dev/null
npm pack --pack-destination "$TMP" >/dev/null
npm install -g "$TMP"/vouch-gate-*.tgz --prefix "$TMP/prefix" >/dev/null
export PATH="$TMP/prefix/bin:$PATH"

cp -r examples/lean "$TMP/app"
cd "$TMP/app"
git init -q -b main
git config user.email "smoke@example.com"
git config user.name "Vouch Smoke"
git add -A
git commit -qm "lean example"

vouch --version
vouch claims check --catalog catalog.md --tests tests --runner node-test
vouch validate
vouch run --base HEAD
vouch gate --allow-trivial-base
vouch review --out .vouch/REVIEW.md

vouch run --base HEAD --json >"$TMP/bundle.json"
node -e 'JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"))' "$TMP/bundle.json"
vouch compare --base .vouch/evidence.json --head .vouch/evidence.json --strict

echo "smoke: ok"

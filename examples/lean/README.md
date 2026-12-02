# Lean example

This is the smallest useful Vouch pack: a Markdown claim catalog, one `@vouch` annotation on a test, and a generated lock. No standalone check script, no fixture.

## Run it

```bash
cp -r examples/lean /tmp/vouch-lean
cd /tmp/vouch-lean
git init
git add -A
git commit -m "lean example"

vouch claims import --catalog catalog.md --tests tests --runner node-test
vouch validate
vouch run --base HEAD
vouch gate
vouch review --out .vouch/REVIEW.md
```

The lock is generated with source hashes. If you edit `tests/format.test.mjs`, `vouch gate` fails with `STALE_CLAIM_SOURCE` until you regenerate the lock and review the diff.

## What it proves

`formatLabel` trims whitespace, and the test is the check.

## What it does not prove

There is no data snapshot, no calibration fixture, and no live system. This is a code-level claim. For data-level claims, add a check that reads a snapshot or query and a bad fixture.

## The annotation

```js
// @vouch claim=EXAMPLE-001 severity=blocker statement="formatLabel trims leading and trailing whitespace." test="trims whitespace"
```

The statement is narrowed to what the test proves. The catalog description can be broader; the generated claim is tagged `derived` when it is.

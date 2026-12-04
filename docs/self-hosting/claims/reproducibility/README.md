# REPRODUCIBILITY

**Status:** active in `.vouch` since `04e3d98`.

## Statement

For a deterministic check, two runs on the same commit produce the same substantive claim evidence; volatile bundle fields are documented.

## Check

`check.mjs` creates a temporary repo with a deterministic claim and runs `vouch run --base HEAD` twice. It compares:

- commit, base, branch, task, catalog/change hashes;
- claim status, code, summary, details, metrics, missing artifacts;
- artifact SHA-256 and bytes;
- scope, budget, trusted base, assumptions, `not_covered`, rollback, waivers, dirty flag, verdict.

It ignores `bundle_id`, `started_at`, `finished_at`, `duration_ms`, and artifact paths, which are volatile. `bundle_id_changed` is recorded.

## Calibration

- `fixtures/good.json`: deterministic claim; pass.
- `fixtures/bad.json`: flaky claim (pass then fail); must fail with `REPRODUCIBILITY_VIOLATION`.

## Promotion

The check is active at `.vouch/checks/reproducibility.mjs` with fixtures at `.vouch/fixtures/reproducibility/`. It was merged locally at `04e3d98`; no push.

## Limits

- A fresh `bundle_id` is expected to change with timestamps/durations; this check does not claim byte-identical bundles.
- It does not cover cross-machine or cross-runtime reproducibility.

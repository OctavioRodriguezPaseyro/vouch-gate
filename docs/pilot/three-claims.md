# Three claims for the pilot

> **Generic starting point.** This is the default shape for a new pilot. The
> active Presencia Soberana backend pilot amended it to a frozen 20-claim
> portfolio before its baseline; see
> [`presencia-soberana.md`](presencia-soberana.md). Do not copy the 20-claim
> shape into a new repository without the same amendment and review.

Do not start with a catalog rewrite. Pick three claims that the team already cares about:

1. one behaviour claim,
2. one data or report invariant,
3. one regression claim that must never break.

The agent can implement against them, but cannot edit the claims, checks, fixtures, or policy.

## 1. Behaviour claim

```yaml
- id: API-404
  statement: "GET /api/orders/:unknownId returns 404 with a JSON error body."
  severity: blocker
  owner: human
  always_run: false
  check: "pytest tests/api/test_unknown_id.py"
  calibration:
    good: fixtures/api/known-id.json
    cases:
      - name: unknown-id
        bad: fixtures/api/unknown-id-bad.json
        expect:
          code: NOT_FOUND
```

The check must emit a stable `code` for the expected failure. If the test runner cannot emit JSON, use a small adapter script.

## 2. Data or report invariant

```yaml
- id: REPORT-TOTAL
  statement: "The dashboard total equals the sum of source amounts within 0.01."
  severity: blocker
  owner: human
  always_run: false
  check: "node .vouch/checks/reconcile.mjs"
  calibration:
    good: .vouch/fixtures/reconcile/good.json
    cases:
      - name: total-mismatch
        bad: .vouch/fixtures/reconcile/total-mismatch.json
        expect:
          code: TOTAL_MISMATCH
      - name: empty-source
        bad: .vouch/fixtures/reconcile/empty-source.json
        expect:
          code: SOURCE_EMPTY
```

This is the claim that usually justifies the pilot: tests often exercise the code, not the production data path.

## 3. Regression claim

```yaml
- id: CATALOG-KEYS
  statement: "Canonical catalog keys are unique and sourced."
  severity: blocker
  owner: human
  always_run: true
  check: "node .vouch/checks/catalog-keys.mjs"
  calibration:
    good: .vouch/fixtures/catalog/good.json
    cases:
      - name: duplicate-key
        bad: .vouch/fixtures/catalog/duplicate-key.json
        expect:
          code: CATALOG_KEY_DUPLICATE
```

`always_run: true` means the agent cannot deselect it.

## Change selection

```yaml
version: 1
task: PILOT-1
title: "First pilot task"
scope:
  allow:
    - "src/**"
    - "tests/**"
    - "docs/**"
  deny: []
claims:
  - API-404
  - REPORT-TOTAL
  - CATALOG-KEYS
assumptions:
  - "The fixture snapshot is the declared universe for the data claim."
not_covered:
  - "Live production data is not queried."
trusted_base:
  - "Source snapshot and its hash."
rollback: "Revert the commit."
```

## Policy

Keep the default policy:

```yaml
version: 1
require:
  severities: [blocker]
  human_owned_blockers: true
  calibration: true
limits:
  max_files: 20
  max_changed_lines: 600
  max_bundle_age_hours: 24
claim_changes:
  allow_remove: false
  allow_downgrade: false
  allow_change_file: false
waivers:
  enabled: true
  max_days: 7
  require_approver: true
```

## What to avoid

- Ten claims on the first day.
- A claim that only restates the implementation.
- A check that cannot emit a code; use `summary_contains` only as a temporary fallback.
- A scope so wide that it covers the trust base.
- A data claim with no declared snapshot or source.

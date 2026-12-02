# Reconciliation example

This is a runnable example of a “report correctness” claim:

> The dashboard total equals the sum of source amounts within tolerance.

It is deliberately small: the fixture stands in for a source snapshot and a dashboard query. Replace the check with two real queries when you adapt it.

## Run it

Copy the example into a scratch git repository:

```bash
mkdir /tmp/vouch-reconcile
cp -r examples/reconciliation/.vouch /tmp/vouch-reconcile/
cd /tmp/vouch-reconcile
git init
git add -A
git commit -m "reconciliation example"
vouch run
vouch gate
vouch review
```

The check reads `VOUCH_FIXTURE` during calibration:

- `good.json`: dashboard `100`, source `60 + 40` → pass.
- `bad.json`: dashboard `100`, source `60 + 30` → fail.
- `bad-empty.json`: dashboard `100`, source empty → fail (`SOURCE_EMPTY`).
- `bad-missing-total.json`: dashboard total missing → fail (`INVALID_INPUT`).

Both bad fixtures must fail. If either passes, the check is uncalibrated and the gate fails.

## Adapt it

- Replace `good.json`/`bad.json` with snapshots of your real source and dashboard.
- Replace `reconcile.mjs` with a query against your warehouse and a query against your dashboard API.
- Keep the artifact (`report.json`) so the reviewer can inspect the numbers.
- Record assumptions: time window, late-arriving rows, currency, rounding.

The claim is only as good as the universe it names. “The dashboard is correct” is not a claim. “The published total for 2026-11 equals the sum of source rows for the same period, within 0.01%” is.

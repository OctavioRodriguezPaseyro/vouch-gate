# Mutation dogfooding — 2026-12-06

Real adapter runs on Vouch's own code. No trust-base or claim-graph change.

## Runs

| Target                         | Base      | Mutants | Killed | Survived | No coverage | Time | Adapter run |
| ------------------------------ | --------- | ------: | -----: | -------: | ----------: | ---: | ----------- |
| `src/core/compare.ts`          | `f2e6ef9` |      86 |     86 |        0 |           0 |  15s | 1           |
| `src/core/compare.ts` (repeat) | `f2e6ef9` |      86 |     86 |        0 |           0 |  14s | 2           |
| `src/claims/importer.ts`       | `84f4d14` |       2 |      2 |        0 |           0 |   6s | 1           |

The repeat produced the same sorted mutant set, statuses, and source/test/diff hashes. `generated_at` and array order differ; report hashes are therefore different. No assumption is made that fingerprints equal earlier runs; here they match the current adapter.

## Flow

```bash
node bench/code-mutation/diff-scoped.mjs \
  --base f2e6ef9 --source src/core/compare.ts \
  --tests tests/compare.test.ts --out /tmp/dogfood/compare

node bench/code-mutation/normalize.mjs \
  --evidence /tmp/dogfood/compare/mutation-evidence.json \
  --root . --out /tmp/dogfood/compare/normalized
```

The normalized package was copied into a temporary `.vouch` repo with `scripts/mutation-check.mjs`, `mutation/policy.json`, and `.vouch/mutation-anchor.json`.

## Vouch consumption

| Target        | validate | run        | gate | review | verify |
| ------------- | -------- | ---------- | ---- | ------ | ------ |
| `compare.ts`  | pass     | pass 86/86 | pass | PASS   | pass   |
| `importer.ts` | pass     | pass 2/2   | pass | PASS   | pass   |

The check ran in about 77ms for `compare` and 74ms for `importer`; it did not invoke Stryker or an AI. The review summary preserved `provisional_ai` and `human_calibration: pending`.

## Integrity

- Tampered report: a mutant status and totals were changed, internal hashes recomputed, anchor left unchanged → `MUTATION_ANCHOR_MISMATCH`, exit 2.
- Stale report: source changed after the report → source hash mismatch, exit 2.
- The anchor is outside the mutable report. In a real repo it must live in protected `.vouch`; otherwise authenticity is a trust-base problem.

## Friction

| Metric               | Observation                                                                                                                            |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| First-time setup     | Stryker/Vitest runner/TypeScript 5 install and adapter configuration. This run reused an existing install; not measured from zero.     |
| Per-diff setup       | Select base/source/tests, run the adapter, normalize, place the anchor/report, add the claim. About four manual steps if not scripted. |
| Execution            | 15s + 14s for two `compare` runs; 6s for `importer`; normalization under 1s; Vouch check under 100ms.                                  |
| Manual interventions | 4 in this manual dogfood; the example smoke automates the Vouch side, not Stryker installation.                                        |
| Rejected evidence    | 2/2 (tamper and stale) rejected.                                                                                                       |
| Diagnostics          | Review shows counts and provisional provenance; no hidden survivor.                                                                    |
| Maintenance          | Repeat per diff; the anchor must be regenerated in protected storage. No test suite rerun by the check.                                |

## Limits

- No survivors in these two diffs, so the survivor/indeterminate policies were exercised by the example fixtures, not by these runs.
- The normalized report records the adapter commit `0cd40a3`; temporary Vouch repos have different commits. The check binds source/test/diff content and the anchor; `require_commit` was false in the dogfood policy.
- The adapter evidence does not yet carry per-mutant human adjudications for these runs; `provisional_ai` is explicitly `not_required_no_survivors`.
- This is one toolchain and two Vouch files. It is not a usability or population measurement.

## Evidence

- [`compare/`](compare/) — normalized report, anchor, diff.
- [`importer/`](importer/) — normalized report, anchor, diff.
- [`integrity/`](integrity/) — tamper and stale check results.

# Adoption measurement — `antfu/utils#56`

**Date:** 2026-12-06
**Observation class:** `developer_baseline`
**Operator relationship:** `author`
**Assistance level:** `self_served`
**Adoption verdict:** `not_independent`
**Developer interventions:** 0 (`0` minutes)
**Selection:** [`selection-antfu-56.md`](selection-antfu-56.md)

This is the first measured subsequent-use run. It reuses the existing Antfu clone, Stryker install, and dependency tree from `antfu/utils#57`. The two Antfu PRs share repository, operator, and environment; they are not independent pilots.

## Result

| Metric         | Value |
| -------------- | ----: |
| Mutants        |     8 |
| Killed         |     8 |
| Survived       |     0 |
| No coverage    |     0 |
| Timeout        |     0 |
| Adapter        |   23s |
| Normalize      |  0.4s |
| External check | 355ms |
| `vouch run`    | 824ms |
| Gate           |  pass |
| Verify         |  pass |

Automatic test selection executed `src/string.test.ts` and `src/object.test.ts`, identified `src/string.test.ts` as the covering file, selected 1 of 15 tests, and counted 14 as unnecessary.

## Marginal cost

| Item                           | Observation       | Basis                                           |
| ------------------------------ | ----------------- | ----------------------------------------------- |
| Fetch/checkout + baseline test | about 5s          | observed                                        |
| Adapter                        | 23s               | observed                                        |
| Normalize + review generation  | 0.4s              | observed                                        |
| External check                 | 355ms             | observed                                        |
| Vouch commands                 | about 2.7s        | observed                                        |
| Manual interventions           | 6                 | observed                                        |
| Developer interventions        | 0                 | observed                                        |
| Developer intervention time    | 0 minutes         | observed                                        |
| Review time                    | about 1 minute    | estimated                                       |
| Observed machine path          | about 0.5 minutes | timestamps, excluding untimed consumption setup |
| Estimated total                | about 2 minutes   | observed path plus setup/review estimate        |

The total is not an exact end-to-end timing. The review and consumption setup were not independently timed.

## Integrity

| Case                                                 | Result                          |
| ---------------------------------------------------- | ------------------------------- |
| Tamper a mutant status and recompute internal hashes | `MUTATION_ANCHOR_MISMATCH`      |
| Change source after report                           | `MUTATION_HASH_MISMATCH`        |
| Change `tsconfig.json` after report                  | `MUTATION_ENVIRONMENT_MISMATCH` |
| Replay head report against base source               | `MUTATION_HASH_MISMATCH`        |

4/4 rejected.

## Interpretation

- The flow is mechanically repeatable in the same repository: the second run required no Stryker reinstall and passed the gate.
- The 8/8 result is a happy-path run. It had no survivors, no indeterminate cases, and no adjudication, so it does not measure the cost of reviewing difficult results.
- The operator was the adapter author; the adoption verdict is `not_independent`. This measures mechanical marginal cost, not whether an independent developer can use the flow without help. Zero developer intervention in an author-run baseline does not predict external assistance.
- The next measurement should use a different Vitest repository and an external operator; it should not change the test runner at the same time.

## Evidence

- [`adapter/`](antfu-utils-56/adapter/)
- [`normalized/mutation-evidence.json`](antfu-utils-56/normalized/mutation-evidence.json)
- [`normalized/anchor.json`](antfu-utils-56/normalized/anchor.json)
- [`normalized/mutation-review.md`](antfu-utils-56/normalized/mutation-review.md)
- [`check.json`](antfu-utils-56/check.json)
- [`vouch/run.txt`](antfu-utils-56/vouch/run.txt)
- [`vouch/gate.txt`](antfu-utils-56/vouch/gate.txt)
- [`vouch/review.txt`](antfu-utils-56/vouch/review.txt)
- [`integrity/`](antfu-utils-56/integrity/)

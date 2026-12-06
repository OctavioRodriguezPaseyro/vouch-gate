# Adoption measurement — `antfu/utils#56`

**Date:** 2026-12-06
**Phase:** developer-baseline (operator is the adapter author; not independent adoption evidence).
**Selection:** [`selection-antfu-56.md`](selection-antfu-56.md)

This is the first measured subsequent-use run. It reuses the existing Antfu clone, Stryker install, and dependency tree from `antfu/utils#57`.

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

| Item                           | Observation                       |
| ------------------------------ | --------------------------------- |
| Fetch/checkout + baseline test | about 5s                          |
| Adapter                        | 23s                               |
| Normalize + review generation  | 0.4s                              |
| External check                 | 355ms                             |
| Vouch commands                 | about 2.2s machine time           |
| Manual interventions           | 6                                 |
| Review time                    | about 1 minute (no survivors)     |
| Estimated marginal cost        | about 2 minutes, including review |

The estimate is developer-reported, not independently timed. The main recurring cost is still the adapter run plus reading the result, not Vouch. No dependency install or Stryker setup was needed on this second run.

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
- The 8/8 result is specific to this small diff; it is not evidence that later PRs will have no survivors.
- The operator was the adapter author. This measures the mechanical marginal cost, not whether an independent developer can use the flow without help.
- The next measurement should use a new repository or an operator who did not build the adapter, and should fill the next row of `runs.csv`.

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

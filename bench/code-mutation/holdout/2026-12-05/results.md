# Mutation holdout results — 2026-12-05

**Frozen targets:** `f2a0c85` (`targets.json`)  
**Adapter code:** `f2a0c85` (freeze commit; identical adapter code to `20f066e`, plus `targets.json` and ignore rules)  
**Base:** empty tree `4b825dc642cb6eb9a060e54bf8d69288fbee4904` (full-file holdout)  
**Runner:** Vitest, per-test coverage  
**Rule:** no test, source, or adjudication changes for these targets after the freeze.

| Target                      | Mutants |  Killed | Survived | No coverage | Timeouts | Verdict  |    Time |
| --------------------------- | ------: | ------: | -------: | ----------: | -------: | -------- | ------: |
| `src/core/claim-graph.ts`   |     118 |      62 |       19 |          37 |        0 | fail     |     15s |
| `src/core/claim-sources.ts` |      62 |      52 |       10 |           0 |        0 | fail     |     10s |
| `src/core/sources.ts`       |      42 |      29 |       11 |           2 |        0 | fail     |     11s |
| `src/core/claim-doctor.ts`  |     282 |     186 |       82 |          13 |        1 | fail     |     30s |
| **Total**                   | **504** | **329** |  **122** |      **52** |    **1** | **fail** | **66s** |

All survivors are **unresolved**. No adjudications were recorded, so a false-positive or equivalence rate is not defined. The timeout is reported separately and was not counted as killed or equivalent.

## What the holdout shows

- `claim-graph.ts`: 37 of 118 mutants have no coverage. The graph tests do not execute a large part of node/edge construction and labeling.
- `claim-sources.ts`: 10 survivors, mostly string literals and source-relation handling; no no-coverage mutants.
- `sources.ts`: 11 survivors in conflict detection and source-key handling; 2 no-coverage mutants.
- `claim-doctor.ts`: the largest surface: 82 survivors, 13 no-coverage mutants, and 1 timeout. Many survivors are diagnostic string literals; whether they are contractual or equivalent requires human adjudication.
- The holdout was not used to tune tests or the adapter. It is a sensitivity sample, not a claim that every survivor is a real defect.

## Evidence

Each target directory contains `mutation-evidence.json`, `manifest.json`, `stryker.config.json`, and the raw Stryker report:

- [`evidence/claim-graph/`](evidence/claim-graph/)
- [`evidence/claim-sources/`](evidence/claim-sources/)
- [`evidence/sources/`](evidence/sources/)
- [`evidence/claim-doctor/`](evidence/claim-doctor/)

## Limits

- The empty-tree base makes every line look added; this is a full-file holdout, not a PR diff.
- Survivors are not adjudicated. Diagnostic-string survivors may be product-relevant or equivalent; that is a human decision.
- One repository snapshot, one tool, one test suite.
- The holdout measures sensitivity to Stryker's generated mutations, not whether the claims themselves are true or whether all relevant defects are detectable.

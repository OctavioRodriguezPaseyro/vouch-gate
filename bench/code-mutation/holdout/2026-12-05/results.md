# Mutation holdout results — 2026-12-05

**Frozen targets:** `f2a0c85` (`targets.json`)  
**Adapter code:** `befbccd` (after the 1-based location fix; original run at `f2a0c85`)  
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

## Independent AI review

Two blind AI reviewers used the sanitized packet with different prompts (contract-first and reproduction-first).

| Collapsed result |   A |   B | Prior C |
| ---------------- | --: | --: | ------: |
| equivalent       |   2 |   2 |       2 |
| non_equivalent   |  21 |  22 |      21 |
| out_of_scope     |   1 |   0 |       0 |
| indeterminate    |   0 |   0 |       1 |

A/B agreement: 23/24 collapsed, 24/24 on behavior change, 23/24 on contract scope. The only disagreement is diagnostic ordering (`be5a1a4056ede0bd@314`): A out-of-scope, B in-scope/non-equivalent, prior C indeterminate. A five-case human audit packet is prepared in [`human-audit/`](human-audit/); it is not yet completed. Both reviewers used the same model/provider in independent sessions, so correlated errors remain possible.

## Metadata repair

The first evidence generation treated Stryker schema locations as 0-based and added one line. The independent review caught it. The adapter was fixed in `befbccd`; the same four targets were regenerated with 1-based locations, and the mutation status counts were unchanged. The original adjudication sample (`2cc3adf`) points one line late and is kept for audit; [`adjudication/sample-v2.json`](adjudication/sample-v2.json) retains the same 24 mutant IDs with corrected spans.

## Adjudication sample

A stratified sample of 24 of the 122 survivors was frozen before review. An independent reviewer and a second validation pass produced:

| Classification | Count |
| -------------- | ----: |
| equivalent     |     2 |
| non-equivalent |    21 |
| out of scope   |     0 |
| indeterminate  |     1 |

The independent review classified the ordering-only diagnostic case as out of scope; the validation pass reclassified it as indeterminate because the CLI ordering contract is not defined. Counts are not extrapolated to all 122 survivors. See [`adjudication/review-summary-v2.md`](adjudication/review-summary-v2.md).

## What the holdout shows

- `claim-graph.ts`: 37 of 118 mutants have no coverage. The graph tests do not execute a large part of node/edge construction and labeling.
- `claim-sources.ts`: 10 survivors, mostly string literals and source-relation handling; no no-coverage mutants.
- `sources.ts`: 11 survivors in conflict detection and source-key handling; 2 no-coverage mutants.
- `claim-doctor.ts`: the largest surface: 82 survivors, 13 no-coverage mutants, and 1 timeout. Many survivors are diagnostic string literals; whether they are contractual or equivalent requires human adjudication.
- The holdout was not used to tune tests or the adapter. It is a sensitivity sample, not a claim that every survivor is a real defect.

## Evidence

- [`PROVENANCE.md`](PROVENANCE.md) — pre-fix vs corrected identities.
- [`human-review/`](human-review/) — blind packet for the 24 sampled cases.
- [`no-coverage-and-timeouts.md`](no-coverage-and-timeouts.md) — 52 no-coverage cases and the timeout, analyzed separately.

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

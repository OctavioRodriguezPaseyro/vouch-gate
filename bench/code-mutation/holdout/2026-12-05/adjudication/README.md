# Adjudication artifacts

| File                             | Purpose                                                                                                                                                                             |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sample.json`                    | Original stratified sample frozen at `2cc3adf`. Its line/source labels are one line late because the adapter treated Stryker's 1-based schema locations as 0-based. Kept for audit. |
| `sample-v2.json`                 | Same 24 mutant IDs with corrected spans and fingerprints, after adapter fix `befbccd`.                                                                                              |
| `independent-review-v2.json`     | Blind independent-agent review resolved by mutant ID and actual span.                                                                                                               |
| `validation.json`                | Second-pass validation; reclassifies the ordering-only diagnostic case from out-of-scope to indeterminate.                                                                          |
| `aggregate-v2.mjs`               | Maps the independent review to the corrected sample and writes the summary.                                                                                                         |
| `review-summary-v2.json` / `.md` | Final exploratory counts and per-case justifications.                                                                                                                               |

The 24-case sample is exploratory. Counts are not extrapolated to the 122 holdout survivors. The review is independent-agent plus validation, not human review.

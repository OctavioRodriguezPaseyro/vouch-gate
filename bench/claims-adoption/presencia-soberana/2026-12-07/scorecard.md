# Scorecard — Presencia Soberana pilot

Progress: **0/7**.

A criterion is complete only with a linked observation in `runs.csv` or a
documented artifact. Do not mark it from expectation or from PR #216 alone.

| #   | Criterion                 | Evidence required                                         | Status      |
| --- | ------------------------- | --------------------------------------------------------- | ----------- |
| 1   | Reproducible installation | A second operator reaches a documented run                | not started |
| 2   | Relevant claims           | Claims map to real, owner-approved invariants             | not started |
| 3   | Independent authority     | The agent cannot unilaterally change the deciding sources | not started |
| 4   | Demonstrable detection    | At least one controlled regression is blocked             | not started |
| 5   | No unjustified blocks     | Valid changes are not systematically blocked              | not started |
| 6   | Sustainable cost          | Claim/check maintenance does not exceed the value         | not started |
| 7   | Continued use             | Vouch remains enabled after the initial evaluation        | not started |

## Notes

- PR #216 and PR #217 (`78c40e9`) are pre-pilot integration context.
- The backend portfolio #218 merged at `a890568`; frontend #136 merged at
  `46c9634` (separate pilot). The baseline is recorded and the observation window
  opened on 2026-12-07.
- The author is the current adjudicator (`author_adjudicated`); rows are not
  independent evidence until a separate reviewer is named.
- The backend catalog is frozen by [Amendment 1](protocol-amendment-1.md): 20
  claims in #218, replacing the original 3–5-claim target. The change was made
  before the baseline and before any row. The 0/7 criteria did not change.
- [Amendment 2](protocol-amendment-2.md) revised the text of `TOOLS-PROD` and
  `CARGO-DERIVADOS-002` during merge review, still before the baseline. The
  count and criteria did not change.
- The `CARGO-DERIVADOS-002` backfill-wipe finding is a design-time code finding,
  not a row in the 30-change sample. It does not satisfy criterion 4.
- The 4 frontend claims (#136) are a separate pilot; they do not count toward
  this backend scorecard.
- The real note at `refs/notes/vouch` (`d1ba1af`) proves the integration path,
  not detection or utility.
- Negative results remain in the record.
- Criteria 4 and 5 require a blind reference result and a completed adjudication
  sheet, not only Vouch's own output.
- Non-eligible changes remain in `runs.csv`; they are coverage evidence.
- Independent adoption requires an external operator; author/maintainer runs are
  `not_independent`.
- The decision after the sample uses the pre-registered table in the
  [pilot protocol](../../../../docs/pilot/presencia-soberana.md#pre-registered-decision-table):
  keep, simplify, specialize, or stop. Thirty changes without differential
  detection are enough to stop the current hypothesis; they are not a reason to
  add features.

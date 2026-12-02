# Reviewer sheet

One per PR. Keep it under five minutes. `Unknown` is a valid answer.

## PR

- PR:
- Date:
- Reviewer:
- Claims:
- Gate result: pass / fail / blocked
- Gate reason codes:
- Active review time (minutes):
- Matched control PR:
- Matched control review time (minutes):

## Questions

| Question                                            | Answer                            |
| --------------------------------------------------- | --------------------------------- |
| Is the change correct?                              | Yes / No / Uncertain              |
| Would you have caught the problem without Vouch?    | Yes / No / Uncertain / No problem |
| Would the existing tests or CI have caught it?      | Yes / No / Uncertain / No problem |
| Did Vouch add information you did not already have? | Yes / No / Uncertain              |
| Did the Vouch result change your decision?          | Yes / No                          |
| Confidence in this evaluation                       | Low / Medium / High               |

`No problem` means the change was correct; there was no defect to catch. In that
case the counterfactual is `would_have_merged`.

## Open question

What information in the Vouch report was useless, confusing, or insufficient?

## Brief comment

## CSV mapping

Use this sheet to fill one row of [`bench/dogfood-template.csv`](../../bench/dogfood-template.csv).

- “Is the change correct?” → `reviewer_verdict` (`correct`, `incorrect`, `uncertain`).
- “Would you have caught the problem?” and “Would tests have caught it?” →
  `without_vouch_outcome` and `counterfactual_confidence`.
- “Did Vouch add information?” → `vouch_added_signal`.
- “Did it change your decision?” → `decision_changed`.
- Review time → `review_minutes` and `baseline_review_minutes`.
- Open question and comment → `notes`.

Do not force a counterfactual. `unknown` is a legitimate value, and a disagreement
between the reviewer and the gate is data, not an error.

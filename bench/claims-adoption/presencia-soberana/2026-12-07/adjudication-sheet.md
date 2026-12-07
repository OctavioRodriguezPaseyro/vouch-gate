# Blind adjudication sheet

One sheet per observed change. Complete Part A before opening the Vouch result.
Attach it to the row in `runs.csv`.

## Part A — Reference review (blind)

| Field                              | Value                               |
| ---------------------------------- | ----------------------------------- |
| Reviewer                           | `________________`                  |
| Date                               | `________________`                  |
| Repository                         | Presencia Soberana backend          |
| PR / commit                        | `________________`                  |
| Relationship to Vouch author       | `independent / maintainer / author` |
| Relationship to claim/check author | `independent / same`                |
| I have not viewed the Vouch result | `yes / no`                          |

### Change summary

`________________________________________________________________`

### Eligibility

| Claim              | Eligible?            | Reason             |
| ------------------ | -------------------- | ------------------ |
| `________________` | `yes / partial / no` | `________________` |
| `________________` | `yes / partial / no` | `________________` |
| `________________` | `yes / partial / no` | `________________` |

Record `not_eligible` changes too. Do not drop them.

### Reference result

| Field                        | Value                 |
| ---------------------------- | --------------------- |
| Selected invariant violated? | `yes / no / unknown`  |
| Evidence                     | `________________`    |
| Confidence                   | `high / medium / low` |
| Notes / limitations          | `________________`    |

### Initial classification

`no_violation / violation / insufficient_evidence`

## Part B — Compare with Vouch

Complete only after Part A is finished and saved.

| Field                       | Value                                                                      |
| --------------------------- | -------------------------------------------------------------------------- |
| Vouch result                | `pass / fail / error / not_applicable`                                     |
| Vouch claim ids             | `________________`                                                         |
| Vouch evidence summary      | `________________`                                                         |
| Agreement                   | `both_agree / false_positive / false_negative / disputed / not_applicable` |
| Discrepancy investigation   | `________________`                                                         |
| Author intervention needed? | `none / interpretation / repair / setup`                                   |
| Author intervention minutes | `____`                                                                     |
| Final note                  | `________________`                                                         |

## Rules

- Do not edit Part A after seeing Part B.
- Do not change the criteria or claim definitions to resolve a disagreement.
- If the reviewer is the Vouch author or claim author, mark the adjudication
  `author_adjudicated`; it is not independent evidence.
- A `false_negative` is more important than a green gate.
- A `false_positive` stays in the sample.

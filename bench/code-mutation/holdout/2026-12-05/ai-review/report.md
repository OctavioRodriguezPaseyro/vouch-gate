# Independent AI review report

24-case exploratory sample. This is not a human audit and not extrapolated to 122 survivors.

| Collapsed result |   A |   B | Prior C |
| ---------------- | --: | --: | ------: |
| equivalent       |   2 |   2 |       2 |
| non_equivalent   |  21 |  22 |      21 |
| out_of_scope     |   1 |   0 |       0 |
| indeterminate    |   0 |   0 |       1 |

## Agreement

- A vs B, collapsed: 23/24
- A vs prior C, collapsed: 23/24
- B vs prior C, collapsed: 23/24
- A vs B, behavior_change: 24/24
- A vs B, contract_scope: 23/24

## Disagreements

### be5a1a4056ede0bd@314 (claim-doctor)

- A: **out_of_scope** — behavior=non_equivalent, scope=out_of_scope
- B: **non_equivalent** — behavior=non_equivalent, scope=in_scope
- Prior C: **indeterminate**
- A justification: Replacing the comparator with `() => undefined` makes Array.sort a stable no-op, so report.diagnostics keeps insertion order instead of sorting by claim_id/code/message (for example a global B diagnostic can precede an A claim diagnostic). The documented doctor contract covers the dimensions, severities, counts, cycle detection, and source diagnostics, but not diagnostic array ordering, and the content and counts are unchanged, so this ordering difference is outside the specified contract scope.
- B justification: Replacing the comparator with () => undefined makes Array.sort a no-op (all comparisons are 0 and the sort is stable), so allDiagnostics stays in emission order: global diagnostics first, then per-claim diagnostics. For a claim with a missing source and no calibration, insertion order is [SOURCE_MISSING, CALIBRATION_MISSING] while the original canonical sort by claim_id/code/message yields [CALIBRATION_MISSING, SOURCE_MISSING]. The set and counts are unchanged, but the ordered diagnostics array exposed by `doctor --json` changes. The explicit sort is the doctor's deterministic diagnostics ordering and is intended to be stable output, even though tests assert only membership/counts.

## Limitations

24-case exploratory sample; reviewers A and B are the same model/provider in independent sessions; prior C is AI review plus validation; human audit pending; counts are not extrapolated.

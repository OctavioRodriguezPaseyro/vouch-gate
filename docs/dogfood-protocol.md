# Dogfood protocol

The goal of v0.2.x is not to add more checks or adapters. It is to find out whether the gate is useful enough that teams keep it on.

This protocol is deliberately boring. It measures **review time**, **false positives**, and **escaped defects** on real PRs. It does not use the synthetic benchmark as evidence of field performance.

## Unit of analysis

One real pull request plus the claims selected by its `change.yaml`.

Record the PR, the claim IDs, the gate verdict, and the human judgment. Do not aggregate away the individual PRs; small samples hide outliers.

## Sample

- 10–25 PRs.
- At least two repositories or teams.
- A mix of:
  - PRs that touch a claim's code or data,
  - PRs that are unrelated to any claim,
  - at least one PR where the author expects the gate to fail.
- Do not cherry-pick only successful runs.

## Metrics

| Metric                | Definition                                                                       |
| --------------------- | -------------------------------------------------------------------------------- |
| Gate pass rate        | PRs where `vouch gate` passes / PRs run                                          |
| False positive rate   | Blocked PRs that a human reviewer judges correct / blocked PRs                   |
| False negative rate   | PRs the gate passes but a human reviewer judges incorrect / passed PRs           |
| Review time           | Time from “ready for review” to substantive approval, plus active review minutes |
| Escaped defects       | Defects found in a sampled post-merge audit within 14 days, by severity          |
| Agent pre-PR fix rate | Gate failures the agent fixes before requesting review / gate failures           |
| Waiver rate           | Claims waived / claims run                                                       |

The false positive rate is not optional. If the gate blocks work that reviewers consider correct too often, teams will disable it or route around it.

## CSV

Use [`bench/dogfood-template.csv`](../bench/dogfood-template.csv). One row per PR.

Fields:

- `pr`, `repo`, `date`
- `claims` — comma-separated claim IDs
- `gate_verdict` — `pass` or `block`
- `gate_reasons` — codes, comma-separated
- `reviewer_verdict` — `correct`, `incorrect`, or `uncertain`
- `review_minutes` — active human review time
- `escaped_defect`, `escaped_severity`
- `notes`

## Success criteria

Continue only if, after 10–25 PRs:

- review time drops by at least 20% versus the same team's baseline,
- escaped defects do not increase,
- the false positive rate is below 10–15%,
- at least half of the gate failures are fixed by the agent before review.

If those do not hold, do not add adapters. Fix the claim design, the scope, or the check quality first.

## Mutation testing: two different things

Do not mix these into one “sensitivity” number.

### Input mutation / fault injection

Generate defective data from a good fixture:

- missing field,
- duplicate identifier,
- invalid date or precision,
- out-of-range value,
- corrupt row,
- conflicting source.

Measure whether the check fails, and **why** it fails.

### Code mutation testing

Mutate the check implementation itself and verify that the check's own tests catch the mutation. This measures the quality of the tests that protect the verifier.

Report per class:

| Mutation class     | Generated | Detected | Detected for the expected reason |
| ------------------ | --------: | -------: | -------------------------------: |
| Missing field      |        12 |       12 |                               11 |
| Duplicate id       |         8 |        7 |                                7 |
| Invalid date       |        10 |        9 |                                8 |
| Out-of-range value |        15 |       13 |                               12 |
| Corrupt row        |         5 |        5 |                                5 |

A single percentage hides the classes that remain undetected. Do not publish one.

## Known calibration gap

In v0.2.x, a bad case counts as detected if the check fails. Vouch does **not** verify that it failed for the intended reason. A malformed fixture can fail because of a JSON parse error, not because the check found the duplicate id.

The planned fix is an optional expected failure reason per case:

```yaml
calibration:
  cases:
    - name: duplicate-id
      bad: .vouch/fixtures/time/duplicate-id.json
      expect:
        code: DUPLICATE_ID
```

Do not add this until the check protocol has stable machine-readable codes. `summary_contains` is a fallback, not a substitute for a code.

## External red team

The internal red-team suite is a regression test, not an independent audit. After the dogfood, ask someone who did not build Vouch to try to evade the gate. Give them the repo, the threat model, and no explanation of the defenses.

# Dogfood protocol

The goal of v0.2.x is not to add more checks or adapters. It is to find out whether the gate is useful enough that teams keep it on.

This protocol is deliberately boring. It measures **review time**, **false positives**, and **escaped defects** on real PRs. It does not use the synthetic benchmark as evidence of field performance.

## Unit of analysis

One real pull request plus the claims selected by its `change.yaml`.

Record the PR, the claim IDs, the gate verdict, and the human judgment. Do not aggregate away the individual PRs; small samples hide outliers.

## Sample

Start with **10 representative PRs**, not 25. Expand only if the first batch is ambiguous.

- At least two repositories or teams if possible.
- A mix of:
  - PRs that touch a claim's code or data,
  - PRs that are unrelated to any claim,
  - at least one PR where the author expects the gate to fail,
  - at least one PR where Vouch does not help.
- Do not cherry-pick only successful runs. Record the cases where the gate was ignored, bypassed, or wrong.

## Prospective evaluation

A retrospective audit is not detection evidence. For the prospective run:

1. Pick an external repository and team.
2. Define two or three claims with the team.
3. Calibrate them against good and bad cases before any pilot PR.
4. Freeze the claims and the Vouch commit.
5. Evaluate the next 10–20 PRs without changing the contract.
6. Record the gate verdict before the reviewer sees it.

The event to look for is:

```text
pre:  claims=pass, calibration=calibrated
post: claims=fail, calibration=calibrated
```

Then ask the reviewer whether the failure was correct and useful. One case is a
case study, not an efficacy estimate.

## Claim applicability

Only evaluate a claim on PRs where the claim exists at the base. A claim
introduced in the same PR is not a regression claim; it is a new claim that can
be evaluated on the post-PR tree only. Do not apply a recent claim to older PRs
and count the result as a violation.

Vouch has a check status `not_applicable`, but it is not a claim-applicability
waiver: a required claim with that status blocks. Claim absence at the base is
still recorded manually until the applicability RFC is implemented (see
[`rfcs/0001-claim-applicability.md`](../rfcs/0001-claim-applicability.md)). A
claim that cannot run is `error`, not `fail`.

## Metrics

| Metric                | Definition                                                                             |
| --------------------- | -------------------------------------------------------------------------------------- |
| Gate pass rate        | PRs where `vouch gate` passes / PRs run                                                |
| Claim false positive  | Blocked PRs where a claim failed but the change was correct / PRs where a claim failed |
| Policy friction       | Blocked PRs where only a policy check blocked a correct change / PRs run               |
| False negative rate   | PRs the gate passes but a human reviewer judges incorrect / passed PRs                 |
| Review time           | Time from “ready for review” to substantive approval, plus active review minutes       |
| Escaped defects       | Defects found in a sampled post-merge audit within 14 days, by severity                |
| Agent pre-PR fix rate | Gate failures the agent fixes before requesting review / gate failures                 |
| Waiver rate           | Claims waived / claims run                                                             |
| Decision change       | PRs where the evidence changed the reviewer's decision or confidence                   |
| Counterfactual        | What would likely have happened without Vouch, judged by the reviewer                  |
| Tests would catch     | PRs with a known issue where existing tests/CI would likely have caught it             |
| Vouch-added signal    | PRs where the reviewer reports information they did not already have                   |

The claim false positive rate and the policy friction rate are not optional. Count **claim false positives** (a claim fails on a correct change) separately from **policy friction** (a scope or budget check blocks a correct change). Do not collapse them. If the gate blocks work that reviewers consider correct too often, teams will disable it or route around it.

## Result separation

Record these results separately for each PR:

- `claims_result`: pass or fail. A claim failure means the evidence did not satisfy the claim.
- `calibration_result`: `calibrated`, `uncalibrated`, `unverified`, or `error`. `unverified` means the bad case failed, but not with the expected code.
- `policy_result`: pass or blocked. Scope, budget, stale evidence, and a dirty worktree are policy results.
- `not_applicable`: the claim did not exist at the base. Record it manually until the schema supports it; it is neither a pass nor a failure.

Record the pre-PR and post-PR results separately. The overall `gate_verdict` is
the conjunction. A policy block is not a claim failure, and a claim failure is
not evidence that the change is wrong until a human confirms it.

## Pilot setup

1. Pick one repository, one team, and three claims. Do not start with a catalog rewrite.
2. Name a human owner for the claims/checks and a separate reviewer for the PRs.
3. Record five matched control PRs before enabling Vouch.
4. Calibrate the claims before the first pilot PR and freeze the claims and the Vouch commit.
5. Run ten PRs. Record the gate verdict before the reviewer sees it. Fill one CSV row per PR, including the cases where Vouch is wrong or ignored.
6. Interview the reviewer: did the evidence change a decision, reduce work, or add ceremony?
7. Publish an anonymized CSV and a short note, including the negative cases.

The pilot fails honestly if the team disables the gate, ignores the review, or routes around it. Record that outcome; it is data.

## Reviewer sheet

Use [`docs/pilot/reviewer-sheet.md`](pilot/reviewer-sheet.md) for every PR. It is one page and should take under five minutes. The reviewer fills the sheet first; the CSV is the structured transcription.

## The counterfactual

A pass/fail rate alone cannot show that Vouch helped. For each PR, record what would likely have happened without it:

- `would_have_merged`: the change was correct and would have merged anyway.
- `human_would_catch`: a reviewer would likely have caught the issue without Vouch.
- `tests_would_catch`: existing tests/CI would likely have caught it.
- `would_have_escaped`: the issue would likely have merged unnoticed.
- `unknown`: no defensible counterfactual.

For blocked PRs, ask the reviewer. For passed PRs, use the post-merge audit. Record confidence (`low`, `medium`, `high`). This is a judgment, not a measurement; label it as such.

For review time, use a matched control: a prior PR in the same repository with similar size, type, and author. Do not compare against an unrelated average.

## CSV

Use [`bench/dogfood-template.csv`](../bench/dogfood-template.csv). One row per PR.

Fields:

- `pr`, `repo`, `team`, `date`
- `vouch_version`, `vouch_commit` — the evaluator version used for this result
- `change_type` — feature, fix, data, docs, infra, dependency
- `claims` — comma-separated claim IDs
- `pre_gate_verdict`, `pre_claims_result`, `pre_calibration_result`, `pre_policy_result` — the pre-PR tree
- `claims_result`, `calibration_result`, `policy_result` — the post-PR tree
- `gate_verdict` — the post-PR gate result (`pass` or `block`)
- `gate_reasons` — codes, comma-separated
- `reviewer_verdict` — `correct`, `incorrect`, or `uncertain`
- `review_minutes` — active human review time
- `baseline_review_minutes` — matched control PR
- `tests_would_catch` — `yes`, `no`, or `unknown`
- `vouch_added_signal` — `yes`, `no`, or `unknown`
- `without_vouch_outcome` — `would_have_merged`, `human_would_catch`, `tests_would_catch`, `would_have_escaped`, `unknown`
- `counterfactual_confidence` — `low`, `medium`, `high`
- `decision_changed` — `yes`, `no`, `unknown`
- `agent_pre_review_fixes` — number
- `escaped_defect`, `escaped_severity`
- `waiver`, `waiver_reason`
- `notes`

## Success criteria

Continue only if, after 10 representative PRs:

- review time drops by at least 20% versus matched controls,
- escaped defects do not increase,
- the claim false positive rate is below 10–15%, with policy friction reported separately,
- at least half of the gate failures are fixed by the agent before review,
- at least one case shows Vouch catching something tests or humans would likely have missed,
- at least one case shows where Vouch did not help (recorded, not hidden).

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

## Calibration reason contract

Calibration cases can require a stable code:

```yaml
calibration:
  cases:
    - name: duplicate-id
      bad: .vouch/fixtures/time/duplicate-id.json
      expect:
        code: DUPLICATE_ID
```

A case that fails with the wrong code is `unverified`; a case that errors never satisfies `expect.code`. `summary_contains` is available as a fallback for checks that do not emit codes, but it is weaker than a contract.

Checks without `code` still work with status-only calibration; that is legacy, not the target state.

## External red team

The internal red-team suite is a regression test, not an independent audit. After the dogfood, ask someone who did not build Vouch to try to evade the gate. Give them the repo, the threat model, and no explanation of the defenses.

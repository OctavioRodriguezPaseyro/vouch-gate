# Baseline — Presencia Soberana

Fill this before starting the 30-change observation window. Values marked
`unknown` are not guesses; they must be measured.

## Repository

| Field             | Value                                   |
| ----------------- | --------------------------------------- |
| Repository        | Presencia Soberana backend              |
| Integrator        | Integration owner                       |
| Vouch version     | Pin the version used by the integration |
| Integration PRs   | #216 bootstrap; #217 CI/notes/deploy    |
| Integration merge | `78c40e9`                               |
| Integration note  | `refs/notes/vouch` at `d1ba1af`         |
| Baseline commit   | `________________`                      |
| Observation start | `________________`                      |
| Observation end   | `________________`                      |

## Claims before the window

Candidate assessment: [`claim-candidates.md`](claim-candidates.md). The final
five-claim portfolio is not frozen until the integration owner approves it.

| Claim              | Existing authority                  | Check              | Known limitations  |
| ------------------ | ----------------------------------- | ------------------ | ------------------ |
| `PRIV-CEDULA-001`  | Fill from the repository or PR #216 | Fill exact command | Fill               |
| `SUPLENCIAS-001`   | Fill from the repository or PR #216 | `vouch test …`     | Fill               |
| `________________` | `________________`                  | `________________` | `________________` |

Do not add a claim solely to make the pilot look complete.

### Why these claims

| Claim              | Selection rationale | Existing authority | Owner  |
| ------------------ | ------------------- | ------------------ | ------ |
| `________________` | `________________`  | `________________` | `____` |
| `________________` | `________________`  | `________________` | `____` |
| `________________` | `________________`  | `________________` | `____` |

### Important invariants left out

| Invariant  | Why it was excluded  | Risk of the gap  |
| ---------- | -------------------- | ---------------- |
| `________` | `__________________` | `______________` |
| `________` | `__________________` | `______________` |

The excluded list is part of the pilot result. It shows what the selected claims
cannot tell us.

## Independent adjudication

| Field                               | Value                               |
| ----------------------------------- | ----------------------------------- |
| Reviewer                            | `________________`                  |
| Relationship to Vouch author        | `independent / maintainer / author` |
| Relationship to claim/check author  | `independent / same`                |
| Sees Vouch result before recording? | `no`                                |
| Confidence scale                    | `high / medium / low`               |
| Disagreement owner                  | `________________`                  |

If the reviewer is not independent, the adjudication is recorded as
`author_adjudicated` and does not count as independent evidence.

## Existing CI and review

| Field                          | Value              |
| ------------------------------ | ------------------ |
| CI command                     | `________________` |
| Test count                     | `________________` |
| Approximate CI duration        | `________________` |
| Existing behavioral checks     | `________________` |
| Existing scope/boundary checks | `________________` |
| Known flaky checks             | `________________` |
| Review expectations            | `________________` |

## Pre-Vouch sample

Record a small sample of recent changes before enabling Vouch. This is the
counterfactual, not a Vouch run.

| PR/commit  | Change type  | Existing checks  | Would a relevant defect have been caught? | Notes  |
| ---------- | ------------ | ---------------- | ----------------------------------------- | ------ |
| `________` | `__________` | `______________` | `yes / no / unknown`                      | `____` |

## Known limitations to carry into evaluation

- Claims and checks are maintained by the integration owner.
- The author of Vouch is not an independent operator.
- Mutation testing is optional and not part of this baseline.
- A green gate is not evidence of practical utility.

## Pre-registered thresholds

Set these before observing the 30 changes:

| Threshold                                      | Value  |
| ---------------------------------------------- | ------ |
| Minimum observed real changes                  | 30     |
| Maximum acceptable false-positive rate         | `____` |
| Maximum acceptable median review time          | `____` |
| Maximum acceptable maintenance time per change | `____` |
| Maximum acceptable diagnosis time per failure  | `____` |
| Routine author interventions allowed           | `0`    |
| Minimum changes with independent adjudication  | `____` |
| Minimum controlled regressions blocked         | 1      |

If a threshold is not set, report the result descriptively rather than declaring
success.

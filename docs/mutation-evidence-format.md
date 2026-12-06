# Mutation evidence format and external check

**Status:** experimental. This does not change `.vouch/**`, the claim schema, the policy schema, or the trust base.

## Separation

```text
mutation engine (e.g. Stryker)
        |
        v
adapter -> normalized evidence package
        |
        v
provisional adjudication (produced before Vouch runs)
        |
        v
external Vouch check
        |
        v
vouch run / gate / review
```

Vouch validates an artifact. It does not call an AI or a mutation engine during `vouch run`.

## Evidence package

The reference implementation is [`examples/mutation-evidence-demo/mutation/evidence.json`](../examples/mutation-evidence-demo/mutation/evidence.json). It contains:

- `adapter`: name, version, config, and config hash.
- `identity`: source, tests, and diff paths plus SHA-256 hashes; optional commit.
- `execution`: runner, totals, and per-mutant status.
- `adjudication`: `source: provisional_ai`, `status: provisional`, reviewers, per-dimension agreement, decisions, and `human_calibration: pending`.
- `integrity`: adjudication and report hashes.

The check recomputes the hashes. A report for another source/test/diff is a stale report, not evidence for the current tree.

## Authenticity

Internal hashes alone are not authenticity. An attacker who can edit the report can recompute every internal hash. The check therefore requires an **anchor** pinned outside the mutable report:

- `.vouch/mutation-anchor.json` for the normal evidence;
- a sibling `.anchor.json` for each calibration fixture.

The anchor pins the report, adjudication, source, tests, and diff hashes. The demo includes `tampered-survivor.json`, which rewrites an adjudication and recomputes all internal hashes; it is rejected with `MUTATION_ANCHOR_MISMATCH`.

In a real repository, `.vouch` must be protected by branch protection and CODEOWNERS. If an attacker can modify the anchor and the check together, no local check can establish authenticity; that is a trust-base problem, not a hash problem.

## Check policy

The policy is explicit and separate from the evidence. The demo uses `mutation/policy.json`.

| Situation                                   | Result                                       |
| ------------------------------------------- | -------------------------------------------- |
| Relevant mutation killed                    | compatible with pass                         |
| Non-equivalent, in-scope survivor           | fail `MUTATION_SURVIVOR`                     |
| Equivalent, agreed provisional adjudication | pass if policy allows                        |
| Out of scope                                | excluded and counted                         |
| No coverage                                 | fail or error by policy; never implicit pass |
| Timeout                                     | error                                        |
| Invalid report or hash                      | error                                        |
| Disputed or indeterminate                   | policy-defined; never invented consensus     |

`pass` means the declared policy was met, not that the code is correct.

## Provisional AI

`provisional_ai` is part of the check result and review, not a hidden implementation detail. The demo includes `human_calibration: pending`; it does not claim human review. The AI adjudication is produced before Vouch runs and is bound by hash.

## Example

[`examples/mutation-evidence-demo`](../examples/mutation-evidence-demo/) has its own `.vouch` and fixtures for:

- GOOD: all relevant mutations killed.
- BAD: a non-equivalent in-scope survivor fails the gate.
- No coverage, timeout, indeterminate, out-of-scope, and corrupt report.
- A stale report after source changes.

Run `npm run test:mutation-example` to execute the check fixtures and the Vouch end-to-end smoke.

## Boundaries

- The example uses a local fixture adapter; the Stryker adapter will emit the same normalized package in the dogfooding step.
- No claim-graph relation is introduced yet.
- No native `vouch mutation` command is introduced yet.
- No trust-base or gate policy change is part of this experiment.

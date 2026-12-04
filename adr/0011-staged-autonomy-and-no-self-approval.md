# ADR 0011 — Staged autonomy and no self-approval

**Status:** accepted  
**Date:** 2026-12-04

## Context

The goal is quasi-autonomous product work: the agent pushes to satisfy frozen claims, the gate rejects violations, and humans focus on claims and residual decisions. Full autonomy from day one would invert the trust boundary: the agent would be able to weaken the claims it is supposed to satisfy.

Vouch already has claim-change policy, protected `.vouch/**` paths, and a no-self-approval principle implicit in the human-owned trust base. The missing piece is an explicit autonomy ladder and exit criteria.

## Decision

Use three stages:

| Stage                       | Agent can                                                                          | Human does                                                        | Exit criteria                                                             |
| --------------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------- |
| 0 — Shadow                  | Open PRs; run the gate; fix failures; the gate result is advisory                  | Review every PR and every claim change                            | N representative PRs; false-positive and friction data                    |
| 1 — Enforce, human merge    | Open PRs; the gate blocks; fix failures; no claim changes                          | Review and merge; approve claim changes                           | N gate-passed PRs; no escaped defect regression; friction below threshold |
| 2 — Auto-merge inside scope | Merge only when the gate passes, scope is allowed, no trust-base change, no waiver | Audit sampled PRs; approve claim changes; monitor escaped defects | Owner authorization after a defined observation period                    |

Rules:

1. The agent never approves its own claim, check, fixture, policy, or scope change.
2. Trust-base changes always require a separate human-reviewed PR.
3. Auto-merge is never allowed for `.vouch/**`, `.github/workflows/**`, release configuration, or security-sensitive paths.
4. The gate must fail closed; a missing or errored check is not a pass.
5. Autonomy expansion is a product decision with an ADR and explicit owner authorization.
6. The human review remains the final trust decision; a green gate is not a correctness proof.
7. Record the exact Vouch build, claim set, policy, and scope used for every autonomy stage.

## Consequences

- Autonomy is earned with evidence, not assumed.
- The agent can still move fast inside the inner loop: implement, run, fix, repeat.
- The trust base stays human-owned, which is the only way the claims remain meaningful.
- Auto-merge is a later stage, not the default.
- The project can measure whether the gate reduces review time without increasing escaped defects before granting more autonomy.

## Recorded decision (2026-12-04)

Use the staged ladder: shadow → enforce with human merge → auto-merge only outside the trust base. The agent never approves its own trust-base changes.

## Open thresholds

- Exact N and thresholds for each stage.
- Whether auto-merge applies to docs/tests only or also to `src/**`.
- Who is the second approver for trust-base changes during bootstrap.

# ADR 0009 — External checks first, native only when necessary

**Status:** accepted  
**Date:** 2026-12-04

## Context

Vouch has two possible ways to evaluate a policy-specific rule:

- **External check (B):** the rule lives in a check subprocess; Vouch runs it, calibrates it, gates it, and records the evidence.
- **Native claim (A):** the rule is implemented inside Vouch; Vouch owns the parser, the policy, the release, and the detection logic.

ADR 0002 already chose subprocess checks over a privileged plugin API. That keeps Vouch language-agnostic and lets checks use the tools teams already have. A native SQLite foreign-key scanner would reverse that decision for one policy.

The `MIGRATION-FK-POLICY` experiment made the distinction concrete: B can test integration and orchestration; A is the only option that would let Vouch claim native detection. A also couples a generic verification tool to a specific migration policy and adds release/maintenance cost.

## Decision

1. Policy-specific detection lives in **external checks** by default.
2. Vouch owns execution, calibration, gate, evidence, review, and verification.
3. A native claim is added only when the property is a **core product invariant** that must be enforced across projects, or when the external check cannot meet the required evidence level.
4. For `MIGRATION-FK-POLICY`, use **B**: the external checker through Vouch's runner. Do not add a foreign-key scanner to Vouch core for this experiment.
5. Label the result correctly: B proves that Vouch executes and records a calibrated external checker; it does not prove Vouch-native detection or sensitivity.
6. If the product later needs native FK-policy detection, that is a separate product decision with its own ADR, implementation, release identity, and evidence.

## Consequences

- Vouch stays small and generic; checks remain language-agnostic.
- The checker and Vouch have separate identities; both must be frozen for conformance/holdout.
- Detection claims belong to the checker in B, not to Vouch.
- A native implementation is not forbidden; it must justify the coupling and pay the release/maintenance cost.
- The external checker can be replaced without a Vouch release.

## Recorded decision (2026-12-04)

For `MIGRATION-FK-POLICY`, use **B**: the external checker through Vouch's runner. Native detection is not part of the bootstrap.

## Future decision

- Which product invariants, if any, are important enough to justify a native claim?
- Does B provide enough integration evidence for the product roadmap, or is native detection a v1 requirement?

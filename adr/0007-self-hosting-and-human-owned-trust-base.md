# ADR 0007 — Self-hosting and the human-owned trust base

**Status:** accepted  
**Date:** 2026-12-04

## Context

Vouch's thesis is that evidence should carry claims and that claims should control the work. The natural next step is to apply that thesis to Vouch itself: Vouch should build Vouch.

The current repository already has three meta-claims in `.vouch`: `GATE-FAIL-CLOSED`, `VALIDATE-HONESTY`, and `BUNDLE-INTEGRITY`. That is a seed, not a product claim catalog.

Self-hosting creates a circularity risk: if the agent can edit claims, checks, fixtures, policy, and the gate, it can make the gate pass by weakening the verifier. A claim system that the verified actor can rewrite is not a claim system.

## Decision

1. Vouch builds itself with Vouch, using a **pinned Vouch build** as the gate for the next version.
2. The trust base — claims, checks, fixtures, policy, `change.yaml`, protected workflows, release configuration — is **human-owned**.
3. The agent may propose claims, checks, fixtures, and ADRs, but a human approves and freezes them.
4. The agent may implement inside the allowed scope and iterate on gate failures.
5. The agent cannot approve its own claim changes, widen its own scope, or edit `.vouch/**` in a normal feature PR.
6. The self-hosting gate must fail closed. If the evidence is missing or the check errors, the result is a failure, not a pass.
7. The first self-hosting claim set stays small: the three existing meta-claims plus a first wave of product claims. Do not start with a catalog rewrite.

## Consequences

- Self-hosting becomes a controlled loop, not full autonomy.
- Claim changes require a separate human-reviewed PR; the agent cannot bundle a claim change with the code it makes pass.
- The gate's own identity (version, commit, CLI hash) must be pinned and recorded; otherwise “Vouch is building Vouch” is ambiguous.
- Branch protection and CODEOWNERS are part of the trust base, not optional operational details.
- The project still needs external dogfooding and independent evaluation; self-hosting alone is not external validation.

## Recorded decisions (2026-12-04)

- Bootstrap gate: `55817bf` (`main`), CLI SHA-256 `c88292b3…`; shadow only.
- Claim approval: owner-only during bootstrap; governance later.
- Autonomy: staged — shadow → enforce with human merge → auto-merge outside the trust base.
- Release identity must be fixed before enforcement.

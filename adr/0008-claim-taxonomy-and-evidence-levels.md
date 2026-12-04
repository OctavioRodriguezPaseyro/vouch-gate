# ADR 0008 — Claim taxonomy and evidence levels

**Status:** proposed  
**Date:** 2026-12-04

## Context

Not every true statement about Vouch should be a blocker claim. Meta-claims about the gate are different from product claims about CLI behavior, and both are different from UX or documentation quality. Mixing them creates a catalog that is either too weak to protect the product or too broad to maintain.

The self-hosting work also needs to distinguish what a claim proves: a static pattern, a runtime behavior, an integration result, an independent review, or a production observation.

## Decision

Use four claim classes:

| Class               | Purpose                                                                                                         | Default severity              |
| ------------------- | --------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| `trust-base`        | Protects the gate, calibration, bundle, claim changes, scope, no self-approval.                                 | `blocker`                     |
| `product`           | Protects CLI/schema behavior, release identity, reproducibility, check errors, artifacts, secrets, performance. | `blocker` or `high`           |
| `quality`           | Docs, install experience, error-message clarity, examples.                                                      | `advisory`                    |
| `evaluated-project` | Claims about another project (SQLite compatibility, migration I/O).                                             | Out of the Vouch self-catalog |

Use five evidence levels:

| Level         | Meaning                                                        |
| ------------- | -------------------------------------------------------------- |
| `static`      | Source contains/omits a pattern.                               |
| `runtime`     | Behavior observed on a real runtime.                           |
| `integration` | Real module with real dependencies at the boundary.            |
| `independent` | A party that did not design the check reaches the same result. |
| `production`  | Observed in production.                                        |

Rules:

1. Every claim declares its evidence level. A lower level cannot support a higher-level claim.
2. Calibration is a floor, not proof of coverage.
3. `not_covered` is a required part of the change declaration for any claim set.
4. Do not report precision, recall, F1, or completeness without an adjudicated reference truth and adequate denominators.
5. `advisory` claims do not block merges; they appear in the review.
6. Evaluated-project claims stay separate from Vouch's self-catalog and from each other.

## Consequences

- The catalog can grow without turning every documentation preference into a blocker.
- The gate protects a small, high-confidence set first.
- Evidence claims are honest about their level; a static check cannot be presented as runtime proof.
- `not_covered` becomes a first-class product artifact, not an afterthought.

## Open questions

- Which `product` claims are blockers in the first wave?
- Are performance budgets blockers or `high` with waivers?
- Which quality claims are worth a CI minute at all?

## Recorded decision (2026-12-04)

Claim source is **catalog-first hybrid**: catalog for product claims, ADRs for architecture, tests for regression. The taxonomy and evidence levels remain proposed until the first-wave set is frozen.

# Claim, test, and mutation relations — design note

**Status:** design note. This does not change `.vouch/**`, the claim schema, the policy, or the trust base. It records the distinction that must exist before mutation evidence is integrated with the claim graph.

## The problem

A test can execute code that implements a claim without verifying the claim. Coverage proves execution, not sensitivity. Mutation testing can provide evidence of sensitivity, but a surviving mutant is not automatically a defect and a killed mutant is not automatically proof that the claim is true.

The claim graph must therefore keep three different relations separate.

## Relations

| Relation          | Meaning                                                                                                                    | Source of truth                   |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| `verified_by`     | A human-reviewed semantic relation: this test or check is accepted as verifying this claim's property.                     | Claim review, not coverage        |
| `exercised_by`    | The test executed code associated with the claim.                                                                          | Coverage data                     |
| Mutation evidence | For a specific source snapshot and test set, this alteration was killed, survived, had no coverage, timed out, or errored. | Mutation report plus adjudication |

Rules:

1. Never derive `verified_by` from `exercised_by` automatically.
2. Mutation evidence may support or weaken a `verified_by` relation, but it cannot create one without review.
3. A killed mutant is evidence about one generated alteration, not proof that the claim is true.
4. A surviving mutant is a finding to investigate, not automatically a defect.
5. `NoCoverage` is not a pass. It means the changed line has no related test.
6. A timeout is its own result, not a kill and not an equivalent mutant.
7. Adjudication of a survivor is a separate decision: `equivalent`, `non_equivalent`, `out_of_scope`, or `indeterminate`. Risk acceptance belongs to waivers, not equivalence.

## Proposed evidence shape

```text
CLAIM-001
  verified_by: tests/session.test.ts        (reviewed, semantic)
  exercised_by: tests/session.test.ts       (coverage, observed)
  mutation_evidence:
    - source: src/session.ts:42
      mutation: "expiry boundary >= -> >"
      status: killed
      killing_tests: [session.test.ts]
      base_status: killed
    - source: src/session.ts:57
      mutation: "error message changed"
      status: survived
      adjudication: out_of_scope
```

The `verified_by` edge is a human judgment. The `exercised_by` edge is mechanical. Mutation evidence attaches to a specific property and a specific source/test snapshot; it should not be reduced to a repository-wide percentage.

## Baseline and identity

Mutation evidence must use a conservative identity: source path, mutator, replacement, and original line content. Line shifts are allowed by excluding line numbers; renames, formatting changes, and semantically different expressions are not approximate matches. Unmatched mutations are new, removed, or indeterminate, never silent matches.

## What remains unresolved

- How a claim declares which tests are allowed to provide mutation evidence.
- Whether mutation evidence is stored in the claim catalog, the evidence bundle, or a separate archive.
- How adjudications are reviewed and expired.
- How to prevent a green mutation run from being treated as proof of claim truth.
- How to review the holdout sample without the same agent that designed the adapter.

No `.vouch/**` change should happen until these are answered and the holdout adjudication is reviewed independently.

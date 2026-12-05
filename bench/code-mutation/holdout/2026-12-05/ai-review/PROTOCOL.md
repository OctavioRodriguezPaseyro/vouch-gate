# Independent AI review protocol

## Frozen inputs

- Packet freeze commit: `f3054ae`.
- Sample: `../adjudication/sample-v2.json` (24 mutant IDs, corrected spans).
- Reviewer prompts: `prompts/reviewer-a-sent.md`, `prompts/reviewer-b-sent.md`; their exact SHA-256 values are embedded in the response templates. The non-`sent` files are formatted documentation.
- Reviewer packet: `packet/`, containing cases, source/test copies, contract reference, and response templates.

## Roles

| Role              | Sees prior labels? | Purpose                                           |
| ----------------- | ------------------ | ------------------------------------------------- |
| Reviewer A        | No                 | Contract-first, conservative adjudication         |
| Reviewer B        | No                 | Reproduction-first, adversarial adjudication      |
| Prior reference C | Yes                | Closed AI review plus validation; comparison only |
| Human audit       | No                 | Disagreement-focused audit after A/B              |

A and B are independent sessions of the same model/provider in this run. This reduces shared context but not correlated model errors. A cross-provider review is a future check.

## Invariants

- `runner_outcome` is frozen and validated as immutable.
- `behavior_change` and `contract_scope` are adjudication; they are not runner outcomes.
- `detection_relevance` is optional and applies to killed mutants; survivors use `not_applicable`.
- `equivalent` is scoped to the analyzed behavior/domain, not a universal proof.
- Reviewers must not access the repository outside the packet or prior adjudication.
- Responses are validated and hashed before comparison with prior labels.
- Disagreements are preserved; no forced consensus.
- Counts are exploratory on 24 of 122 survivors.

## Sequence

1. Freeze packet and prompts (`f3054ae`).
2. A and B respond independently.
3. Validate responses; record `A.sha256` and `B.sha256`.
4. Compare A/B and prior C.
5. Select all collapsed disagreements plus four deterministic agreement cases for human audit.
6. Human audit completes and hashes before reading the AI report.
7. Record final disagreements; do not extrapolate.

No `.vouch/**`, trust-base, policy, or gate change is part of this experiment.

# Human review protocol

## Preconditions

- The reviewer is independent of the adapter implementation and the prior adjudication.
- The reviewer receives the corrected `sample-v2.json` and this packet.
- The prior labels remain unopened.

## Procedure

1. Review the 24 cases using the corrected spans and source context.
2. For each case, answer:
   - `behavior_change`: `equivalent`, `non_equivalent`, or `indeterminate`.
   - `contract_scope`: `in_scope`, `out_of_scope`, or `indeterminate`.
   - `detection_relevance`: optional; `relevant`, `incidental`, `indeterminate`, or `not_applicable`.
3. Do not edit `runner_outcome`; it is the frozen Stryker result.
4. Fill the reviewer identity, date, attestation, and both independence booleans.
5. Run the validator and record the SHA-256 of `responses.json`.
6. Only after the hash is recorded may the reviewer open the prior adjudication.

## Definitions

- `equivalent`: no relevant behavioral difference within the analyzed contract and domain. This is not a mathematical proof over all inputs.
- `non_equivalent`: an observable behavioral difference exists within the analyzed domain.
- `out_of_scope`: behavior changes, but it is outside the property the suite is meant to protect.
- `indeterminate`: the available evidence or contract is insufficient.

## Outcome handling

- Preserve disagreements; do not force consensus.
- Do not extrapolate from 24 cases to 122 survivors.
- The hash proves the response existed before unblinding, not that the review is correct.
- No claim-graph or trust-base change follows automatically.

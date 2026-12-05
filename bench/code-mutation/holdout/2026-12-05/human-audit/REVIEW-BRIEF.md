# Human audit brief

## Scope

Five cases: all A/B/C collapsed disagreements plus four deterministic agreement cases. Selection is not a label and is not an estimate of population quality.

## Decisions

For each case, answer independently:

- `behavior_change`: `equivalent`, `non_equivalent`, or `indeterminate`.
- `contract_scope`: `in_scope`, `out_of_scope`, or `indeterminate`.
- `detection_relevance`: optional; use `not_applicable` for survivors.

Do not edit `runner_outcome`.

## Contract boundary

Observable behavior is not automatically contractual behavior. For ordering/representation questions:

- Explicit guarantee: `non_equivalent` / `in_scope`.
- Explicitly outside the contract: `non_equivalent` / `out_of_scope`.
- Observable but no clear contractual guarantee: `indeterminate`.

Do not add a guarantee retroactively to justify a test.

## Independence

- Do not read `../ai-review/report.md`, `../ai-review/responses/`, or any prior labels before completing and hashing `responses.json`.
- Do not treat A, B, or C as votes.
- It is valid to disagree with all three.
- Preserve disagreements; do not force consensus.

## After unblinding

Run `compare-human.mjs`; it verifies the response hash before reading the AI comparison. Record agreement and disagreement without replacing prior classifications. Do not extrapolate to the 122 survivors.

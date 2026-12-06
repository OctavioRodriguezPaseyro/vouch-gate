# Human calibration brief

## Decisions

For every case, answer independently:

- `behavior_change`: `equivalent`, `non_equivalent`, or `indeterminate`.
- `contract_scope`: `in_scope`, `out_of_scope`, or `indeterminate`.
- `justification`: a short explanation naming the input and the observable difference, or why no relevant difference exists.
- `reproduction`: optional input or command that demonstrates the difference.

For case D only:

- `timeout_origin`: `mutation_induced_timeout`, `infrastructure_timeout`, or `unknown_timeout`.

## Definitions

`equivalent` means no relevant difference within the analyzed contract and domain. It is not a mathematical proof over all inputs.

`non_equivalent` means there is a plausible input where observable behavior changes.

`in_scope` means the changed behavior is part of the PR's contract: range semantics and termination for Antfu, stack parsing for Consola, URL/path handling for Ufo.

`out_of_scope` means the change is observable but outside the contract the PR claims to preserve.

If the contract is unclear, use `indeterminate` instead of adding a guarantee retroactively.

## Timeout taxonomy

- `mutation_induced_timeout`: the mutated code itself causes non-termination for an input exercised by the tests.
- `infrastructure_timeout`: the mutated code is not the cause; the tool, test runner, machine, or resource limit is.
- `unknown_timeout`: the available evidence is insufficient.

A timeout is never a killed mutant and never a pass. The current policy keeps `timeout: error` and `execution_completeness: incomplete`.

## Contract boundary

Observable behavior is not automatically contractual behavior. Ask:

1. Where is the behavior specified: source comments, tests, schemas, public API, or PR description?
2. Is the behavior consumed by an interface another component depends on?
3. Is the change deliberate or an incidental consequence of the implementation?
4. Would calling it a regression require inventing a guarantee after the fact?
5. If the answer is unclear, classify `indeterminate`.

## Independence

Do not read the sealed labels, the pilot reports, or any prior AI response before completing and hashing `responses.json`. Do not treat the previous labels as votes. It is valid to disagree with all of them.

## After unblinding

Run `compare-human.mjs`. It verifies the response hash before reading `labels-ai.json`, reports agreement and disagreement, and does not overwrite prior classifications. Do not extrapolate this five-case sample to all mutants.

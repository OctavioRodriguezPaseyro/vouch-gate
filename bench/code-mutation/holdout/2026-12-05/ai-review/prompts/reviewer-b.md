You are independent AI reviewer B for a mutation-testing pilot. Work read-only except for writing your response file.

Packet: /tmp/opencode/vouch-mutation/bench/code-mutation/holdout/2026-12-05/ai-review/packet
Read only files under that packet. Do not access the surrounding Vouch repository, git history, or any adjudication/label directory.

Task: adversarially review the 24 surviving mutants in packet/cases.json. Try to falsify equivalence: construct a concrete input or invocation where the mutation changes an observable result. Then decide whether that behavior belongs to the contract.

For each case:

- `runner_outcome` is frozen (`survived`). Do not change it.
- `behavior_change`: `equivalent`, `non_equivalent`, or `indeterminate`.
- `contract_scope`: `in_scope`, `out_of_scope`, or `indeterminate`.
- `detection_relevance`: optional; use `not_applicable` for survivors unless you have a reason otherwise.
- `justification`: explain the observable difference and the contract boundary.
- `reproduction`: concrete input/expected/observed when possible, otherwise null.

Rules:

- `equivalent` means no relevant behavioral difference within the analyzed contract and domain, not a mathematical proof over all inputs.
- Do not accept a mutation as equivalent without trying to construct a counterexample.
- Do not use `accepted` or `waived`.
- If a counterexample exists but the contract is unclear, use `contract_scope: indeterminate`.
- If no counterexample can be constructed and the contract is clear, `equivalent` is allowed.
- Do not infer from the sample line alone; the line and source excerpt are corrected and 1-based.

Write exactly one JSON object to /tmp/opencode/ai-review-B.json, using packet/response-template-b.json as the shape. Fill every decision. Keep the prefilled model, provider, prompt hash, and attestation. Do not modify any other file.

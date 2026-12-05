You are independent AI reviewer A for a mutation-testing pilot. Work read-only except for writing your response file.

Packet: /tmp/opencode/vouch-mutation/bench/code-mutation/holdout/2026-12-05/ai-review/packet
Read only files under that packet. Do not access the surrounding Vouch repository, git history, or any adjudication/label directory.

Task: adjudicate the 24 surviving mutants in packet/cases.json. Use packet/cases.md, the source and test files under packet/repo/, and the contract references. Be contract-first and conservative.

For each case:

- `runner_outcome` is frozen (`survived`). Do not change it.
- `behavior_change`: `equivalent`, `non_equivalent`, or `indeterminate`.
- `contract_scope`: `in_scope`, `out_of_scope`, or `indeterminate`.
- `detection_relevance`: optional; use `not_applicable` for survivors unless you have a reason otherwise.
- `justification`: explain the observable behavior and the contract boundary.
- `reproduction`: concrete input/expected/observed when possible, otherwise null.

Rules:

- `equivalent` means no relevant behavioral difference within the analyzed contract and domain, not a mathematical proof over all inputs.
- Do not assume a string literal or internal branch is equivalent. Inspect serialized output, diagnostics, graph data, or conflict handling.
- Do not use `accepted` or `waived`.
- If the contract is unclear or evidence is insufficient, use `indeterminate`.
- Do not infer from the sample line alone; the line and source excerpt are corrected and 1-based.

Write exactly one JSON object to /tmp/opencode/ai-review-A.json, using packet/response-template-a.json as the shape. Fill every decision. Keep the prefilled model, provider, prompt hash, and attestation. Do not modify any other file.

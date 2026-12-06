# Contract evidence checklist

Use this for every case.

1. Locate the contract in the packet context, the public source/tests, PR description, source comments, schemas, and public API. Do not open the pilot reports before hashing; they contain prior AI labels.
2. Decide whether the behavior is consumed by another component or is an internal implementation detail.
3. Distinguish a deliberate guarantee from an incidental consequence of the implementation.
4. Name a concrete input and the observable difference before calling a mutation non-equivalent.
5. If the behavior is observable but the contract is unclear, use `contract_scope: indeterminate`.

## Case-specific prompts

- **A (Antfu, `step >= 0`)**: read `step = step || 1` and the `range()` contract. Does any input reach the branch with `step === 0`?
- **B (Consola, whole `if` -> `true`)**: distinguish the whole condition from its `rawLines.length > 0` subexpression. What happens to a stack whose first line is already a frame?
- **C (Consola, remove `.slice`)**: what does `parseStack` return for a normal `Error: message` stack if the header is not sliced off?
- **D (Antfu, `current -= step`)**: follow `range(2, 5)` through the positive loop. Is the non-termination caused by the mutated code or by the runner?
- **E (Ufo, remove `^`)**: find a URL where the anchor changes which slashes are removed. Is the difference inside the security contract?

Do not treat the previous AI labels as votes. A human may disagree with all of them.

# Contract evidence checklist

Use this for every case, not only for a suspected disagreement.

1. Where is the behavior specified? Check `../ai-review/packet/repo/docs/claims.md`, source comments, schemas, CLI docs, and the test names.
2. Is the behavior part of an interface another component consumes, or only an internal implementation detail?
3. Is the ordering/representation/field deliberate, or incidental to traversal/insertion order?
4. Is there a documented guarantee, or would a guarantee be invented after the fact?
5. If an observable difference exists but the contract is unclear, classify it as `indeterminate`.

Do not treat A, B, or C as votes. A human may disagree with all of them.

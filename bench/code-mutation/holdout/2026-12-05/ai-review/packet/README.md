# Blind AI review packet

Use only the files in this directory. Do not access the surrounding Vouch repository, its git history, or any `adjudication/` directory.

All 24 cases are surviving mutants from corrected evidence. `runner_outcome` is frozen and immutable. Adjudicate only `behavior_change`, `contract_scope`, and optionally `detection_relevance`.

- `cases.json` contains corrected 1-based spans, source context, covering tests, contract questions, and references.
- `repo/` contains the referenced source, test, and contract files.
- Fill the response template provided in your prompt. Do not modify any file except your own response file.

No prior classifications or justifications are included.

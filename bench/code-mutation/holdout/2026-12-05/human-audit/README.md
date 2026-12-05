# Human audit

This is a blind human audit of a subset of the 24 AI-reviewed mutations.

1. Do not read `../ai-review/report.md` or any AI response until complete.
2. Read `cases.md`.
3. Copy `responses-template.json` to `responses.json`.
4. Fill the human fields and attestations.
5. Run `node validate-responses.mjs responses.json` and record the SHA-256 before unblinding.
6. Only then compare with the AI review.

The selection is all A/B/C disagreements plus four deterministic agreements. Selection is not a label. The audit is not extrapolated to 122 survivors.

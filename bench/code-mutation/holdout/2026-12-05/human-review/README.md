# Blind human review

This directory is a review packet for 24 surviving mutants from the corrected holdout evidence.

## Review conditions

1. The reviewer did not implement the adapter or participate in the prior adjudication.
2. The reviewer receives the 24 cases in `sample-v2.json` / `cases.json`.
3. The reviewer completes and signs `responses.json` before consulting prior labels.
4. The response hash is computed and recorded before unblinding.
5. Disagreements with the prior review are preserved; do not force consensus.
6. Results are not extrapolated from 24 cases to the 122 survivors.

## Steps

1. Read `REVIEW-PROTOCOL.md`, `cases.md`, or `cases.json`.
2. Copy `responses-template.json` to `responses.json`.
3. Fill the human fields and set the two attestation booleans.
4. Run `node bench/code-mutation/holdout/2026-12-05/human-review/validate-responses.mjs responses.json`.
5. Record the printed SHA-256 before opening any prior labels.
6. Only then compare with `../adjudication/review-summary-v2.md`.

The packet contains corrected 1-based spans, source context, covering tests, and contract questions. It does not contain prior classifications or justifications.

No source, test, or trust-base change is requested.

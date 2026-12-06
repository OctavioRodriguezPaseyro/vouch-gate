# Reviewer packet — cross-pilot human calibration

This packet contains five blind cases from the three external pilots. The custodian holds the sealed labels and the comparison. Do not seek them or the prior AI reports before completing and hashing your responses.

The owner may act as the reviewer. Independence is not required for operation, but an owner review must be recorded as `owner-review`, not as independent human calibration. The packet is optional and is not a gate for adopting Vouch.

Set `reviewer_role` to `owner` or `independent`:

- **Owner review:** `independent_of_adapter_and_prior_review: false`; fill `owner_review_basis` with what the review is based on. `completed_before_unblinding` may be false.
- **Independent review:** set both attestation booleans to true and leave `owner_review_basis` empty.

The current copy includes a completed owner review (`responses.json`, `responses.sha256`, `responses-validation.json`). A future independent reviewer can replace those files and use the template; do not present the owner review as independent.

## Read this first

1. Read `REVIEW-BRIEF.md`, `CONTRACT-EVIDENCE.md`, and `cases.md`.
2. Use only this packet and the public source/tests. The references at the end of each case are for post-unblinding provenance.
3. Copy `responses-template.json` to `responses.json`.
4. Fill every response and both attestations. For case D, also choose `timeout_origin`.
5. Run:

   ```bash
   node validate-responses.mjs responses.json
   ```

   This writes `responses.sha256` and `responses-validation.json`.

6. Record the SHA-256 before returning the files.
7. Return `responses.json`, `responses.sha256`, and `responses-validation.json` to the custodian.

The custodian runs the sealed comparison after receiving those files. The comparison is not in this packet.

## Cases

| Case | Subject                                        | What it calibrates                                 |
| ---- | ---------------------------------------------- | -------------------------------------------------- |
| A    | Antfu survivor, `step >= 0`                    | Reliability of an equivalence judgment             |
| B    | Consola disputed `if` mutation                 | Contract interpretation and preserved disagreement |
| C    | Consola agreed non-equivalent `.slice` removal | Quality of an agreed in-scope classification       |
| D    | Antfu loop timeout, `current -= step`          | Meaning of a timeout                               |
| E    | Ufo query-string regex                         | Ability to detect a relevant alteration            |

The sample is deliberately small. It is not a population estimate and does not cover all mutants.

## Files

- `cases.json` — structured packet.
- `cases.md` — human-readable packet.
- `responses-template.json` — fill this in.
- `hashes.json` — packet, cases, and template hashes.
- `validate-responses.mjs` — schema validation and response hashing.

## Boundaries

- The sealed labels are held by the custodian and are not part of this packet.
- The Ufo label is a post-hoc pilot analysis, not a normalized `provisional_ai` decision from the original run.
- The Antfu timeout label is a provisional analysis of timeout origin, not a change to the recorded runner outcome.
- The packet does not modify the original evidence, the gate, the trust base, or the claim graph.

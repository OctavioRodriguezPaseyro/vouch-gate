# Cross-pilot human calibration — 2026-12-06

This is a blind five-case calibration sample drawn from the three external pilots. It measures the provisional AI adjudication and the meaning of timeouts; it does not change the original evidence or make human review a requirement for using Vouch.

## Cases

| Case | Subject                                        | What it calibrates                                 |
| ---- | ---------------------------------------------- | -------------------------------------------------- |
| A    | Antfu survivor, `step >= 0`                    | Reliability of an equivalence judgment             |
| B    | Consola disputed `if` mutation                 | Contract interpretation and preserved disagreement |
| C    | Consola agreed non-equivalent `.slice` removal | Quality of an agreed in-scope classification       |
| D    | Antfu loop timeout, `current -= step`          | Meaning of a timeout                               |
| E    | Ufo query-string regex                         | Ability to detect a relevant alteration            |

The sample is deliberately small. It is not a population estimate and does not cover all mutants.

## Blind protocol

1. Read `REVIEW-BRIEF.md`, `CONTRACT-EVIDENCE.md`, and `cases.md`.
2. Do **not** open `labels-ai.json`, the pilot reports, or any prior AI response.
3. Copy `responses-template.json` to `responses.json`.
4. Fill every response and the attestations. For case D, also choose `timeout_origin`.
5. Run:

   ```bash
   node validate-responses.mjs responses.json
   ```

   This writes `responses.sha256` and `responses-validation.json`.

6. Record the SHA-256 before unblinding.
7. Only then run:

   ```bash
   node compare-human.mjs responses.json
   ```

   The comparator refuses to read `labels-ai.json` unless the response hash matches.

8. Preserve disagreements. Do not replace the original AI or pilot classifications.

## Files

- `cases.json` — structured packet.
- `cases.md` — human-readable packet.
- `responses-template.json` — fill this in.
- `labels-ai.json` — hidden labels; do not read before unblinding.
- `hashes.json` — packet and label hashes.
- `validate-responses.mjs` — schema validation and response hashing.
- `compare-human.mjs` — hash-gated comparison.

## Boundaries

- The Ufo label is a post-hoc pilot analysis, not a normalized `provisional_ai` decision from the original run.
- The Antfu timeout label is a provisional analysis of timeout origin, not a change to the recorded runner outcome.
- Human calibration remains pending until a reviewer completes the packet.
- The packet does not modify the original evidence, the gate, the trust base, or the claim graph.

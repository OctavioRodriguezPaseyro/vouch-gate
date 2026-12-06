# Cross-pilot human calibration — 2026-12-06

This directory separates the reviewer packet from the sealed adjudication. The five cases are unchanged; the split is a custody measure.

```text
2026-12-06/
  reviewer-packet/       <- give this directory to the reviewer
  sealed-adjudication/   <- custodian only; never give this to the reviewer
```

## Reviewer packet

Contents:

- `cases.md` — blind cases with source context, tests, and questions.
- `cases.json` — structured packet.
- `REVIEW-BRIEF.md` — decisions, definitions, and timeout taxonomy.
- `CONTRACT-EVIDENCE.md` — contract checklist.
- `responses-template.json` — fill this in.
- `hashes.json` — packet, cases, and template hashes.
- `validate-responses.mjs` — validates and hashes the responses.

The reviewer must not have access to `sealed-adjudication/`.

## Sealed adjudication

Contents:

- `labels-ai.json` — hidden AI/pilot labels.
- `hashes.json` — labels and reviewer-packet hashes.
- `build.mjs` — regenerates the reviewer packet and both hash manifests.
- `compare-human.mjs` — hash-gated comparison; writes `comparison.*` here.
- `verify-separation.mjs` — mechanical custody check.

## Protocol

1. Custodian sets permissions:

   ```bash
   chmod 700 sealed-adjudication
   chmod 600 sealed-adjudication/*
   chmod -R a+rX reviewer-packet
   ```

2. Custodian builds and verifies:

   ```bash
   node sealed-adjudication/build.mjs
   node sealed-adjudication/verify-separation.mjs --strict
   ```

3. Reviewer receives only `reviewer-packet/` and follows its `README.md`.
4. Reviewer returns `responses.json`, `responses.sha256`, and `responses-validation.json`.
5. Custodian places those files in `reviewer-packet/` and runs:

   ```bash
   node sealed-adjudication/compare-human.mjs reviewer-packet/responses.json
   ```

   The comparator refuses to read the labels unless the response hash, validation hash, packet hash, and labels hash all match the frozen manifests.

6. Preserve disagreements. Do not replace the original AI or pilot classifications.

## Scope

This is a five-case calibration sample, not a population estimate. The Ufo label is a post-hoc pilot analysis, not a normalized `provisional_ai` decision from the original run. Human calibration remains pending until a reviewer completes the packet.

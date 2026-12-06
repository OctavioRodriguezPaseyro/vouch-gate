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

## Owner review recorded

The owner is the human authority. An external independent reviewer is not required and does not block adoption.

The owner review is recorded in `reviewer-packet/responses.json` and compared in `sealed-adjudication/comparison.md`:

| Case                       | AI label                  | Owner label                   | Agreement                  |
| -------------------------- | ------------------------- | ----------------------------- | -------------------------- |
| A — Antfu equivalent       | equivalent / in_scope     | equivalent / in_scope         | match                      |
| B — Consola disputed       | non_equivalent / in_scope | indeterminate / indeterminate | **disagreement preserved** |
| C — Consola non-equivalent | non_equivalent / in_scope | non_equivalent / in_scope     | match                      |
| D — Antfu timeout          | mutation_induced_timeout  | mutation_induced_timeout      | match                      |
| E — Ufo query              | non_equivalent / in_scope | non_equivalent / in_scope     | match                      |

Exact agreement: **4/5**. The one disagreement is the already-disputed Consola `id 7`, which the owner chose to keep unresolved rather than force consensus.

This is an **owner review**, not independent or blind: the owner has seen the pilot results and AI labels, and the review is based on summaries rather than direct inspection or reproduction of the five original cases. The 4/5 result is descriptive of this exercise, not an estimate of adjudicator reliability. It is not extrapolated to all mutants. The historical evidence keeps `human_calibration: pending`; the owner review is a separate calibration artifact, not a rewrite of the normalized reports. Independent human review was not performed. Operational use of `provisional_ai` remains allowed experimentally.

## Scope

This is a five-case calibration sample, not a population estimate. The Ufo label is a post-hoc pilot analysis, not a normalized `provisional_ai` decision from the original run. Human calibration remains optional; it is not a gate.

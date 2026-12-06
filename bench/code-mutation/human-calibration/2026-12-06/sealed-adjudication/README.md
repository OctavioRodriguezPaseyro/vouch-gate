# Sealed adjudication — custodian only

This directory contains the hidden labels and the hash-gated comparator. Do not include it in the reviewer packet and do not give the reviewer access to it.

The owner may act as the reviewer. An owner review is not independent; record it as `owner-review`. The packet is optional and must not block adoption. If no owner review is performed, `provisional_ai` remains the operating label.

## Files

- `labels-ai.json` — hidden AI/pilot labels.
- `hashes.json` — labels, packet, cases, template, and reviewer-hash manifest.
- `build.mjs` — regenerates the reviewer packet and both hash manifests.
- `compare-human.mjs` — verifies the reviewer hashes before reading labels; writes `comparison.json` and `comparison.md` here.
- `verify-separation.mjs` — mechanical custody check.

## Custody

Set permissions after checkout or delivery:

```bash
chmod 700 sealed-adjudication
chmod 600 sealed-adjudication/*
chmod -R a+rX reviewer-packet
```

Then verify:

```bash
node sealed-adjudication/verify-separation.mjs --strict
```

## Build

After a deliberate change to the cases or labels:

```bash
node sealed-adjudication/build.mjs
```

This rewrites the reviewer packet and both hash manifests. Do not rebuild after the reviewer has started; the packet hash is part of the response attestation.

## Compare

After the reviewer returns `responses.json`, `responses.sha256`, and `responses-validation.json`, place them in `reviewer-packet/` and run:

```bash
node sealed-adjudication/compare-human.mjs reviewer-packet/responses.json
```

The comparator refuses to read `labels-ai.json` unless all of these match:

- the response file hash in `reviewer-packet/responses.sha256`;
- the validation hash in `reviewer-packet/responses-validation.json`;
- the packet hash in `reviewer-packet/hashes.json` and `sealed-adjudication/hashes.json`;
- the cases, cases.md, and template hashes;
- the labels hash in `sealed-adjudication/hashes.json`.

`comparison.json` and `comparison.md` are written here. Share only the summary that the calibration protocol allows; do not expose the raw labels.

## Recorded owner review

The owner review is in `reviewer-packet/responses.json` and the comparison is in `comparison.md`. It is a retrospective, unblinded owner review, not independent calibration. Exact agreement is 4/5; the only disagreement is the already-disputed Consola `id 7`, which the owner kept unresolved. The original classifications are preserved.

## Boundaries

- Preserve the original classifications; the comparison does not overwrite them.
- The five-case sample is not extrapolated to all mutants.
- The Ufo label is a post-hoc pilot analysis, not a normalized `provisional_ai` decision from the original run.
- The Antfu timeout label is a provisional analysis of timeout origin, not a change to the recorded runner outcome.
- The owner review is not independent or blind; do not present it as independent human calibration.

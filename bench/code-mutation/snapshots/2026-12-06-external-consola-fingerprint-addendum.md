# Consola fingerprint addendum

**Date:** 2026-12-06
**Status:** correction artifact; the original pilot evidence is unchanged.
**Original pilot:** [`2026-12-06-external-consola.md`](2026-12-06-external-consola.md)
**Detailed correction:** [`2026-12-06-external-consola-fingerprint-addendum/CORRECTION.md`](2026-12-06-external-consola-fingerprint-addendum/CORRECTION.md)

The original Consola run had **two collision pairs** because the old fingerprint omitted the mutation range end. The user flagged `id 7`/`id 10`; the same defect also affected `id 19`/`id 21`.

| Mutant                                        | Range        | Old fingerprint    | Corrected fingerprint                                              |
| --------------------------------------------- | ------------ | ------------------ | ------------------------------------------------------------------ |
| `id 7` (whole `if` condition)                 | `16:7-16:69` | `986b47c2c7f4abe3` | `8fe8c73287a238d59699e6db2660897d5170772cc1cdc84451ad0cb3beda9747` |
| `id 10` (`rawLines.length > 0`)               | `16:7-16:26` | `986b47c2c7f4abe3` | `10e423e5faad0c87b9191a6f8d03f76a4645edef933fd711c7d4fe1c7c8b4f65` |
| `id 19` (whole `while` condition)             | `19:7-20:36` | `814674d6c00a153b` | `7ba8a5a5523aa09a5712685cb915c51aab79d322b4cd946bb970af0d3d3716fd` |
| `id 21` (`headerLines < messageLines.length`) | `19:7-19:40` | `814674d6c00a153b` | `302f40a8cf9eeefad56d37dbff3ba97c18fe7f19043936fe2e8f158543f6ed38` |

The corrected adapter run at `af3a3b0` produced the same 37 mutants and the same statuses, but 37 unique fingerprints. The original run had 35 unique fingerprints for 37 mutants; the corrected run has 37. The original execution remains `73bb387d-2f7c-47f9-bfc0-ee9c50f13989`; the corrected execution is `b35f3608-1a7f-408f-9394-a45e0710fa50`.

The corrected check still rejects the evidence:

```text
status: error
code: MUTATION_TIMEOUT
execution incomplete: timeout, no_coverage
mutation policy fail: 12 non-equivalent in-scope, 5 equivalent,
  0 out-of-scope, 1 unresolved, 0 advisory
37 mutants, 15 killed, 18 survived, 2 no-coverage, 2 timeout
```

The correction does not turn the pilot into a pass. It resolves the identity ambiguity and makes the two result axes visible.

## Artifacts

- [`mutant-identities.json`](2026-12-06-external-consola-fingerprint-addendum/mutant-identities.json) — all 37 old/new identities and the collision case.
- [`normalized/mutation-evidence.json`](2026-12-06-external-consola-fingerprint-addendum/normalized/mutation-evidence.json) — corrected report.
- [`normalized/anchor.json`](2026-12-06-external-consola-fingerprint-addendum/normalized/anchor.json) — corrected anchor.
- [`normalized/mutation-review.md`](2026-12-06-external-consola-fingerprint-addendum/normalized/mutation-review.md) — per-survivor review.
- [`check.json`](2026-12-06-external-consola-fingerprint-addendum/check.json) — corrected check result.
- [`vouch/run.txt`](2026-12-06-external-consola-fingerprint-addendum/vouch/run.txt) — Vouch run with both axes in the summary.
- [`adjudication-final-with-rationale.json`](2026-12-06-external-consola-fingerprint-addendum/adjudication-final-with-rationale.json) — derived adjudication view; the original A/B/final files are unchanged.

## Hashes

| Artifact                    | SHA-256                                                            |
| --------------------------- | ------------------------------------------------------------------ |
| Original normalized report  | `b1a85ff90ff171bf43257fdd64f2504af4a4362593f9cbef7cbb8ddbd836afe3` |
| Corrected normalized report | `80bd1aece9c0e44d31fc04f817f7fd3bbb16cedb0552b39c17f5a4328f7b36e3` |
| Corrected anchor            | `cb57a98e37e37e6716bc735e206813ca240bf5405bcbae04528cff63ac0a6e0c` |
| Adjudication with rationale | `3aee1078117af73cb2f87b9f99b546968a469e27d5f917166fb93bd6de0239d2` |

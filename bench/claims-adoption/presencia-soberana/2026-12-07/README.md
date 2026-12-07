# Claims adoption — Presencia Soberana

**Status:** protocol prepared; no pilot rows recorded.  
**Protocol:** [`docs/pilot/presencia-soberana.md`](../../../../docs/pilot/presencia-soberana.md)  
**Started:** not yet. Do not treat PR #216 as a completed pilot.

This registry is separate from `bench/code-mutation/adoption/` and from the
generic `bench/claims-adoption/2026-12-06/` experiment. Do not mix mutation
evidence with claims-onboarding rows.

## Files

- `integration.md` — the completed integration (PR #217), explicitly not pilot
  detection evidence.
- `claim-candidates.md` — draft assessment of the 2026-12-07 candidate list;
  selection is not frozen.
- `claim-design/` — draft definitions for the first wave (`GENERO-001` and
  `DUP-EVIDENCIA-001A`).
- `baseline.md` — pre-Vouch repository, claim rationale, and adjudication setup.
- `runs.csv` — one row per real change observed after the baseline, including
  eligibility, Vouch result, blind reference result, and adjudication.
- `adjudication-sheet.md` — the blind reviewer sheet for one change.
- `scorecard.md` — the seven pre-registered success criteria.

## Rules

- The integration owner chooses and approves the claims.
- Do not modify Presencia Soberana to make Vouch pass.
- Record every observed change, including trivial, noisy, non-eligible, and
  failed runs.
- Record the reference result blind, before seeing the Vouch result.
- A negative result stays in the file.
- Only an external operator can count as independent adoption; author and
  maintainer runs are `not_independent`.
- Leave a row empty rather than recording a planned run as observed.

## Pre-pilot context

PR #216 integrated Vouch with two calibrated claims and a manual bootstrap.
PR #217 (`78c40e9`) completed the CI/notes/deploy path: two calibrated claims,
6262 tests, gate pass, a real note at `refs/notes/vouch` (`d1ba1af`), and a
successful `vouch verify --notes-ref` check. No deployment was performed.

That is integration context, not pilot detection evidence. The 30-change sample
and the seven success criteria start after the baseline is recorded.

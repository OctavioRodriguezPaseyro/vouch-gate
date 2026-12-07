# Claims adoption — Presencia Soberana

**Status:** protocol prepared; no pilot rows recorded.  
**Protocol:** [`docs/pilot/presencia-soberana.md`](../../../../docs/pilot/presencia-soberana.md)  
**Started:** not yet. Do not treat PR #216 as a completed pilot.

This registry is separate from `bench/code-mutation/adoption/` and from the
generic `bench/claims-adoption/2026-12-06/` experiment. Do not mix mutation
evidence with claims-onboarding rows.

## Files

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
That is useful integration context, not pilot detection evidence. The 30-change
sample and the seven success criteria start after the baseline is recorded.

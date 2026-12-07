# Claims adoption — Presencia Soberana

**Status:** protocol prepared; backend portfolio #218 merged at `a890568`;
baseline recorded; observation window open; no pilot rows recorded;
`author_adjudicated` until an independent reviewer is named.

**Protocol:** [`docs/pilot/presencia-soberana.md`](../../../../docs/pilot/presencia-soberana.md)

**Amendments:** [`protocol-amendment-1.md`](protocol-amendment-1.md) (portfolio
freeze), [`protocol-amendment-2.md`](protocol-amendment-2.md) (static claim text
revisions).

**Started:** not yet. Do not treat PR #216 or PR #217 as a completed pilot.

This registry is separate from `bench/code-mutation/adoption/` and from the
generic `bench/claims-adoption/2026-12-06/` experiment. Do not mix mutation
evidence with claims-onboarding rows.

## Files

- `integration.md` — the completed integration (PR #217), explicitly not pilot
  detection evidence.
- `protocol-amendment-1.md` — pre-window freeze of the 20-claim backend
  portfolio, approved before the baseline.
- `protocol-amendment-2.md` — revisions to `TOOLS-PROD` and
  `CARGO-DERIVADOS-002` during merge review, before the baseline.
- `claim-portfolio.md` — the intended 20 backend claims and their calibration;
  exact IDs and hashes are transcribed from the #218 merge commit.
- `claim-review.md` — desk review of the reported 22 claims and the checks to
  resolve at merge.
- `claim-candidates.md` — original candidate assessment and first-wave
  rationale; superseded by the amendment but kept for the excluded list.
- `claim-design/` — draft definitions for the original first wave.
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

PR #218 merged the 20-claim backend portfolio at `a890568`; the frontend #136
merged 4 claims at `46c9634` as a separate pilot. The backend baseline is
recorded and the observation window is open; no pilot row exists yet.

That is integration context, not pilot detection evidence. The 30-change sample
and the seven success criteria start after the baseline is recorded.

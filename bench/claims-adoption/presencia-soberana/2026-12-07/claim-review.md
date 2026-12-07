# Claim review — 2026-12-07

**Status:** desk review of the claim work reported by the integration owner; not
a code review of the unmerged diffs and not pilot evidence.  
**Scope:** backend PR #218 (20 claims) and frontend PR #136 (4 claims, separate
pilot).  
**Reviewer relationship:** Vouch author; this review is not independent.

## What was reported

- Backend: 18 new claims plus the 2 existing claims, for 20 total. 13 are
  behavioral/test-backed and calibrated with a mutant; 6 mutants are
  hand-written because the original fix revert no longer applies. 5 are static:
  `TOOLS-PROD`, `CARGO-DERIVADOS-002`, `LOCK-DEPLOY`, `COVERAGE`, and `NGINX`.
- `TOOLS-PROD` and `CARGO-DERIVADOS-002` are ratchets: 70 legacy tools and 12
  legacy delete paths are frozen in `.vouch/checks/legacy/`.
- Backend run: 6262 tests, about 45 seconds for 20 claims.
- Frontend: 4 claims (redirect, private routes, lockfile libc fields, SVG
  dimensions), 977 tests, gate and attest in `scripts/ci.sh`.
- Both gates failed the bootstrap only on `.vouch/` scope violations; the
  budget failure came from `.vouch/` counting as code. v0.11.2 removes the
  budget contribution but keeps the scope violation, which is the expected
  bootstrap behavior.

## Strengths

- The behavioral claims are calibrated against real fixes, not only authored
  and declared. That is the strongest evidence class in this batch.
- Hand-written mutants are the right fallback when the original revert no longer
  applies, provided each mutant reintroduces the behavior under test.
- Static checks are explicitly separated from behavioral tests. A static scanner
  cannot be calibrated by a behavioral revert mutant.
- The two ratchets freeze existing debt instead of blocking the bootstrap on 82
  legacy sites. That is pragmatic, but only if a new violation still fails.
- The 4 frontend claims are kept in a separate repository and pilot, not mixed
  into the backend 30-change sample.
- Claims that need a safe data export were not invented. Deferring them is
  correct; no data means no meaningful check.

## Open questions to resolve at merge

1. **Hand-written mutants:** for each of the six, record claim → mutant → exact
   expected failure. Confirm the mutant reintroduces the original bug, not merely
   any failure that makes the test red.
2. **Ratchets:** add a synthetic new violation that must fail. A ratchet that
   only documents the frozen legacy list is inventory, not a blocking claim.
   Confirm the legacy lists are hashed or otherwise fixed, so they cannot grow
   silently.
3. **Static fixtures:** confirm a good fixture passes and a bad fixture fails for
   `LOCK-DEPLOY`, `COVERAGE`, and `NGINX`, and record the scanner's false
   positives on the current tree.
4. **Catalog integrity:** confirm unique IDs, exact statements, severities,
   owners, and check commands. Run `vouch claims check` (or the repo's
   equivalent) against the merged catalog.
5. **Source hashes:** confirm each hash covers the deciding source, and that no
   hash was copied from an older revision. Use `claims rehash` only with the
   reviewed source diff.
6. **Bootstrap scope:** confirm the only blocking finding on the bootstrap PR is
   `SCOPE_VIOLATION` for `.vouch/**`. Do not add a waiver for it; merge it as a
   human-approved trust-base change and record it.
7. **Frontend:** give #136 its own baseline, reviewer, and scorecard. Do not count
   its 977 tests or 4 claims toward the backend 30-change sample.
8. **Metadata finding:** `/admin`, `/perfil`, and `/mis-calificaciones` lack
   `robots: { index: false }`. Track it in the frontend backlog. It is not one of
   the 4 frontend Vouch claims unless the owner adds it before that pilot's
   baseline.

## What this review does not prove

- It does not show that any claim catches a relevant regression in normal work.
- It does not make the 22 claims independent adoption evidence.
- It does not fill the baseline, choose the reviewer, or set the thresholds.
- It does not change the scorecard: still **0/7** until a real observation
  supports a criterion.

## Recommendation

Proceed with the manual merge and `--record` on each `main`, then transcribe the
merged catalog into the baseline. Resolve the eight merge checks above before the
first pilot row. The 30-change window starts only after the freeze conditions in
[Amendment 1](protocol-amendment-1.md) are met.

# Claim review — 2026-12-07

**Status:** desk review of the claim work reported by the integration owner; the
three review points below (hand-written mutants, ratchets, false positives) were
resolved in #218 on 2026-12-07. Merge checks 4–8 remain. Not a code review of the
unmerged diffs and not pilot evidence.

**Scope:** backend PR #218 (20 claims) and frontend PR #136 (4 claims, separate
pilot).

**Reviewer relationship:** Vouch author; this review is not independent.

## What was reported

- Backend: 18 new claims plus the 2 existing claims, for 20 total. 13 are
  behavioral/test-backed and calibrated with a mutant; 6 mutants are
  hand-written because the original fix revert no longer applies. 5 are static:
  `TOOLS-PROD`, `CARGO-DERIVADOS-002`, `LOCK-DEPLOY`, `COVERAGE`, and `NGINX`.
- `TOOLS-PROD` and `CARGO-DERIVADOS-002` are ratchets: the first versions froze
  70 legacy tools and 12 legacy delete paths. The revised versions freeze 84 of
  107 tools and 14 calls; see the follow-up below.
- Backend run: 6262 tests, about 45 seconds for 20 claims.
- Frontend: 4 claims (redirect, private routes, lockfile libc fields, SVG
  dimensions), 977 tests, gate and attest in `scripts/ci.sh`.
- Both gates failed the bootstrap only on `.vouch/` scope violations; the
  budget failure came from `.vouch/` counting as code. v0.11.2 removes the
  budget contribution but keeps the scope violation, which is the expected
  bootstrap behavior.
- Both repositories were moved to `vouch-gate@0.11.2` before the merge; local CI
  is green, and only the bootstrap `SCOPE_VIOLATION` remains.

## Strengths

- The behavioral claims are calibrated against real fixes, not only authored
  and declared. That is the strongest evidence class in this batch.
- Hand-written mutants are the right fallback when the original revert no longer
  applies, provided each mutant reintroduces the behavior under test.
- Static checks are explicitly separated from behavioral tests. A static scanner
  cannot be calibrated by a behavioral revert mutant.
- The two ratchets freeze 84 of 107 tools and 14 legacy calls instead of
  blocking the bootstrap on the whole backlog. The revised versions were
  calibrated on the real tree plus a new-file fixture: the good fixture passes
  and the bad fixtures fail. That is stronger than a list-only ratchet, but the
  known false positives still have to be tracked. The `CARGO-DERIVADOS-002`
  backfill wipe is a real code-level violation, not scanner noise, even though
  it is frozen as legacy.
- The 4 frontend claims are kept in a separate repository and pilot, not mixed
  into the backend 30-change sample.
- Claims that need a safe data export were not invented. Deferring them is
  correct; no data means no meaningful check.

## Follow-up — 2026-12-07

The integration owner resolved the first three review points in #218:

1. **Hand-written mutants:** `docs/vouch.md` in the Presencia repository now has a
   table mapping each claim to its mutant, the original bug it reintroduces, and
   the test that must fail. The gender mutant was wrong; it now restores the
   original `inferGender.js` from `dece3e5^` and the same block that discarded
   pairs by gender. The other five reproduce the original bugs: a photo
   rejection that did not exist, open offices without closing them, an incomplete
   derived list, an accepted empty body, and an unmarked session.
2. **Ratchets:** calibration now runs on the real tree with the fixture added as
   a new file. With the old list present, the good fixture passes and the bad
   fixtures fail. `TOOLS-PROD` now covers 20 service-mediated `--apply` writes
   that the first version missed and stops flagging 6 staging-only tools; 84 of
   107 tools remain in the legacy list. `CARGO-DERIVADOS-002` now inspects each
   call instead of each file. It catches `Role.deleteMany(filter)` in
   `legislatureReconstruction.js` near line 4783; this is a confirmed true
   positive at the code level, not a false positive. The path is reachable from
   `tools/backfillLegislature.js --wipe --apply` and from the admin sync endpoint
   (`wipe: true`, with approval). The wipe deletes `Role` rows only;
   `PartyAffiliation.roleId` and `EvidenceAssertion`/`CoverageGap` with
   `subjectType: "ROLE"` remain, and the reconstruction creates new ids without
   relinking. The claim text covers this through the `services/roleDerived.js`
   list. The call is frozen as legacy, so the gate does not block it. Production
   data was not verified; the fix is outside the pilot. Fourteen legacy calls
   remain.
3. **False positives:** recorded in `docs/vouch.md`. `TOOLS-PROD` has one known
   false positive, `verifyRolePartyLinkBackup.js`, which writes to a temporary
   database. `LOCK-DEPLOY` passes with the 5 lock versions in the history.
   `COVERAGE` and `NGINX` report 0. On the frontend, 33 of 183 SVGs use
   `className` or `style` and may be CSS-dimensioned; that is a known
   false-positive risk for the separate frontend pilot.

The two static claim texts changed during merge review, before the baseline. This
is recorded in [Amendment 2](protocol-amendment-2.md); the 20-claim count and the
0/7 criteria are unchanged.

**Still open:** `vouch test --runner vitest` does not work in 0.11.2. The owner
confirmed this is not blocking: `.vouch/checks/vitest-test.mjs` is sufficient for
the frontend pilot. It remains product feedback for after the freeze; the
published `vouch test --help` correctly advertises Jest only.

## Merge checks

1. **Hand-written mutants — resolved.** The table is in the Presencia
   `docs/vouch.md`; the gender mutant was corrected. Record the table in the
   baseline and spot-check that each mutant reintroduces the original bug, not
   merely any failure.
2. **Ratchets — resolved.** The revised checks run on the real tree plus a
   new-file fixture, and the bad fixtures fail. Record the fixture paths and a
   synthetic new violation in the baseline; confirm the legacy lists cannot grow
   silently.
3. **Static fixtures — resolved.** `TOOLS-PROD` has 1 known false positive,
   `LOCK-DEPLOY` passes with 5 historical lock versions, and `COVERAGE`/`NGINX`
   report 0. Record these in the baseline and check that they do not grow.
4. **Catalog integrity:** confirm unique IDs, exact statements, severities,
   owners, and check commands. Run `vouch claims check` (or the repo's
   equivalent) against the merged catalog. Confirm `TOOLS-PROD` states the
   84/107 exemption and `CARGO-DERIVADOS-002` records the backfill wipe as a
   known legacy violation, not as a scanner false positive.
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
- The `CARGO-DERIVADOS-002` backfill violation is a design-time finding from the
  claim work, not one of the 30 pilot observations. It does not mark criterion 4
  and is not counted as detection evidence.
- It does not make the 22 claims independent adoption evidence.
- It does not fill the baseline, choose the reviewer, or set the thresholds.
- It does not change the scorecard: still **0/7** until a real observation
  supports a criterion.

## Recommendation

Proceed with the manual merge and `--record` on each `main` at `vouch-gate@0.11.2`
(no post-merge upgrade is needed), then transcribe the merged catalog into the
baseline. Resolve the remaining merge checks 4–8 before the first pilot row. The
30-change window starts only after the freeze conditions in
[Amendment 1](protocol-amendment-1.md) are met.

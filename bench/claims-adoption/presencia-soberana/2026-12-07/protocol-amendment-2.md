# Protocol amendment 2 — static claim text revisions

**Date:** 2026-12-07

**Status:** approved by the integration owner during merge review, before the
baseline and before any pilot row.

**Affects:** the text and calibration of `TOOLS-PROD` and
`CARGO-DERIVADOS-002`, plus the frontend `FE-SVG` calibration. It does not change
the 20-claim backend portfolio, the 0/7 criteria, the 30-change window, or the
blind adjudication.

## Why this amendment exists

Amendment 1 froze the backend portfolio by reference to #218. During the manual
review of #218, the integration owner found that the first text of two static
claims had blind spots and revised them. The changes were made before the
baseline, so they are recorded here rather than treated as post-hoc weakening.

## `TOOLS-PROD`

The first version missed write paths and flagged tools that could not touch
production.

- **What changed:** the claim now covers 20 tools that write through a service
  with `--apply`, which the first version did not see. It also stops flagging 6
  tools that only write to staging (`assertStagingDb`).
- **Legacy ratchet:** 84 of 107 tools remain in the frozen legacy list.
- **Calibration:** the check runs on the real tree with the fixture added as a
  new file. The good fixture passes and the bad fixtures fail.
- **Known false positive:** 1, `verifyRolePartyLinkBackup.js`, which writes to a
  temporary database. Record it in the baseline and do not let it silently grow.

## `CARGO-DERIVADOS-002`

The first version inspected whole files; the revised version inspects each call.

- **What changed:** per-call inspection catches the backfill period deletion
  `Role.deleteMany(filter)` in `legislatureReconstruction.js` (near line 4783),
  which deletes a backfill period rather than derived offices. The owner
  suspects this can leave orphan affiliations and evidence, but has **not**
  verified it with data. Treat that as a hypothesis, not a confirmed defect.
- **Legacy ratchet:** 14 old calls remain in the frozen legacy list.
- **Calibration:** real tree plus fixture as a new file; good passes, bad fails.

## Frontend `FE-SVG`

The same real-tree-plus-new-file calibration pattern was applied to `FE-SVG`.
Of 183 SVGs, 33 use `className` or `style` and may be dimensioned by CSS. Those
are known false-positive candidates for the separate frontend pilot. They are
not part of the backend 30-change sample.

## What this does not change

- The 20 backend claims and their IDs.
- The four first-wave claims used as a named subgroup.
- The seven success criteria and the 0/7 scorecard.
- The 30-change sample, eligibility rules, and negative-result retention.
- The separation between the backend and frontend pilots.

## Integrity note

The revised text is the operative text. The original text is superseded; the
review record explains what changed and why. If a claim changes again after the
baseline, it requires a new dated amendment and must not be counted as the same
pre-registered claim.

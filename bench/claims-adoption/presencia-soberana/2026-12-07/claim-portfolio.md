# Backend claim portfolio — frozen by amendment 1

**Status:** frozen before the baseline; exact IDs and checks must be transcribed
from the #218 merge commit.  
**Protocol:** [`protocol-amendment-1.md`](protocol-amendment-1.md)  
**Scope:** backend repository only. The 4 frontend claims are a separate pilot.

Source: integration owner's report of PR #218, 2026-12-07. The labels below are
the claims named in that report; where the report gave a family name, the
numeric suffix is provisional until the merged catalog confirms it.

## Existing claims (from #216)

| Claim             | Type          | Since | Notes                              |
| ----------------- | ------------- | ----- | ---------------------------------- |
| `PRIV-CEDULA-001` | test + mutant | #216  | Privacy; one of the first two.     |
| `SUPLENCIAS-001`  | test + mutant | #216  | Weekly sync; one of the first two. |

The remaining 18 claims were added by #218: 13 behavioral and 5 static, for 20
backend claims total.

## New behavioral claims (13 total)

| Claim                       | Type       | Calibration | Notes                          |
| --------------------------- | ---------- | ----------- | ------------------------------ |
| `GENERO`                    | behavioral | mutant      | Name→gender inference.         |
| `DUP-EVIDENCIA`             | behavioral | mutant      | Name match alone is not proof. |
| `DUP-FUSION`                | behavioral | mutant      | Duplicate merge behavior.      |
| `MERGE-FOTO`                | behavioral | mutant      | Photo/survivor selection.      |
| `FALLECIDO`                 | behavioral | mutant      | Deceased-record handling.      |
| `SECTOR-001` / `SECTOR-002` | behavioral | mutant      | Two sector rules.              |
| `EDU-001` / `EDU-002`       | behavioral | mutant      | Two education rules.           |
| `RATING`                    | behavioral | mutant      | Rating computation.            |
| `CARGO-DERIVADOS`           | behavioral | mutant      | Derived office records.        |
| `FUENTE-FALLA`              | behavioral | mutant      | Source-failure handling.       |
| `AUTH-CRED`                 | behavioral | mutant      | Credential/session behavior.   |

Six of the behavioral claims use a hand-written mutant because the original fix
revert no longer applies. The merged catalog must record which six and why.

## New static claims (5 total)

| Claim                 | Type   | Calibration                                             | Notes                                                                                                                     |
| --------------------- | ------ | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `TOOLS-PROD`          | static | real tree + new-file fixture; legacy ratchet 84/107     | Covers 20 service-mediated `--apply` writes and ignores 6 staging-only tools; 1 known false positive.                     |
| `CARGO-DERIVADOS-002` | static | per-call; real tree + new-file fixture; 14 legacy calls | Catches `Role.deleteMany(filter)` in `legislatureReconstruction.js` near line 4783; orphan-data hypothesis is unverified. |
| `LOCK-DEPLOY`         | static | fixture                                                 | 5 lock versions in the history pass; no false positives reported.                                                         |
| `COVERAGE`            | static | fixture                                                 | 0 false positives reported.                                                                                               |
| `NGINX`               | static | fixture                                                 | 0 false positives reported.                                                                                               |

The two ratchets were calibrated on the real tree with the fixture added as a new
file: the good fixture passes and the bad fixtures fail. The baseline must still
record the exact fixture paths and a synthetic new violation for each ratchet.

`TOOLS-PROD` exempts 84 of 107 tools, so it is a ratchet, not full coverage. The
baseline must state which write paths remain unprotected; a green gate does not
mean every tool is guarded.

For `CARGO-DERIVADOS-002`, confirm that the claim statement covers orphan
affiliations and evidence. If the statement is only about derived records, the
backfill-period deletion is out of scope and should be treated as a false
positive, not a catch.

## Revision 2 — static claim changes

[Amendment 2](protocol-amendment-2.md) revised the text of two static claims
during merge review, before the baseline:

- **`TOOLS-PROD`:** the first version missed 20 tools that write through a
  service with `--apply` and flagged 6 tools that only write to staging
  (`assertStagingDb`). The revised version covers the service writes, ignores
  the staging-only tools, and leaves 84 of 107 tools in the legacy list. Its one
  known false positive is `verifyRolePartyLinkBackup.js`, which writes to a
  temporary database.
- **`CARGO-DERIVADOS-002`:** the first version inspected files instead of calls.
  The revised version catches the backfill period deletion
  `Role.deleteMany(filter)` in `legislatureReconstruction.js` (near line 4783),
  which deletes a period rather than derived offices. The owner suspects this
  leaves orphan affiliations and evidence, but has not verified it with data.
  Fourteen legacy calls remain.
- **`FE-SVG` (frontend):** the same real-tree-plus-new-file calibration was
  applied. Of 183 SVGs, 33 use `className` or `style` and may be sized by CSS;
  those are known false-positive candidates in the separate frontend pilot.

The count remains 20 backend claims. No claim was added or removed.

## First-wave subgroup

The original assessment selected four claims as the first wave:

1. `PRIV-CEDULA-001`
2. `SUPLENCIAS-001`
3. `GENERO` (the merged catalog may use a numeric suffix)
4. `DUP-EVIDENCIA` (the narrowed rule; the merged catalog may use a suffix)

They remain a named subgroup for reporting. They are not the whole portfolio and
do not limit the other 16 claims' participation in the gate.

## Frontend (separate pilot)

PR #136 installs vouch-gate in the frontend with 4 claims:

- redirect handling;
- private routes;
- libc fields in the lockfile;
- SVG dimensions.

These require their own baseline, reviewer, and scorecard. They are not part of
the backend 30-change sample.

## Transcribe before the first row

For each claim, the baseline must record from the #218 merge commit:

- exact ID and statement;
- severity and owner;
- check command;
- calibration kind (mutant, fixture, ratchet);
- source hashes;
- known limitations;
- whether the claim is expected to fire in normal work.

Do not start the window with this table still provisional.

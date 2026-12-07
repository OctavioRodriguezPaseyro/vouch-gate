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

| Claim                 | Type   | Calibration               | Notes                                              |
| --------------------- | ------ | ------------------------- | -------------------------------------------------- |
| `TOOLS-PROD`          | static | fixtures + legacy ratchet | 70 legacy tools frozen in `.vouch/checks/legacy/`. |
| `CARGO-DERIVADOS-002` | static | fixtures + legacy ratchet | 12 legacy delete paths frozen.                     |
| `LOCK-DEPLOY`         | static | fixture                   | Deploy lockfile/container check.                   |
| `COVERAGE`            | static | fixture                   | Coverage configuration guard.                      |
| `NGINX`               | static | fixture                   | Deploy configuration check.                        |

The two ratchets must be tested against a synthetic new violation, not only
against the frozen legacy list. A ratchet that only documents old exceptions is
inventory, not a blocking claim.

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

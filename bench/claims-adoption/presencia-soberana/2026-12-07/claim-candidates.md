# Claim candidates — Presencia Soberana

**Status:** superseded by [Amendment 1](protocol-amendment-1.md). The operative
backend portfolio is the 20 claims implemented in #218; this file remains the
selection rationale and the record of what was deliberately left out. The
frontend is a separate pilot.

Source: `fix:` commits on `main`, project memory, audits, PR audits, and Trello
cards supplied on 2026-12-07. Existing claims: `PRIV-CEDULA-001` and
`SUPLENCIAS-001`.

## Selection criteria

| Criterion          | Why it matters                                                       |
| ------------------ | -------------------------------------------------------------------- |
| Real impact        | A production incident, near miss, or owner-defended invariant.       |
| Existing authority | A test, ADR, contract, or documented rule already exists.            |
| Deterministic      | Runs without an external service or with stable mocks.               |
| Cheap to run       | Seconds, not minutes; no large data export.                          |
| Mutant available   | A fix commit or patch can prove the check catches the regression.    |
| Maintainable       | The check will not require constant translation by the Vouch author. |
| Observable         | Normal PRs will exercise it, not only rare tooling changes.          |

## First wave — proposed freeze

> **Historical.** Amendment 1 replaced this four-claim first wave with the
> 20-claim backend portfolio. The four claims below remain a named subgroup for
> reporting; the options and phasing text below is kept as the original
> rationale, not as the operative plan.

Do **not** implement the full candidate list before the 30-change window. That
would recreate catalog bloat and make attribution, review time, and maintenance
cost impossible to interpret.

The first wave is the two existing claims plus two new claims:

| Claim                | Type                     | Why it is in                                                                  |
| -------------------- | ------------------------ | ----------------------------------------------------------------------------- |
| `PRIV-CEDULA-001`    | test + mutant            | Existing privacy claim; already calibrated.                                   |
| `SUPLENCIAS-001`     | test + mutant            | Existing sync claim; already calibrated.                                      |
| `GENERO-001`         | behavioral test + mutant | High-impact identity bug; cheap; two fix commits available.                   |
| `DUP-EVIDENCIA-001A` | behavioral test + mutant | Narrowed to one rule: a name match alone cannot merge or discard a duplicate. |

Four claims are enough for the first window. Add a fifth only after these are
calibrated and have run on at least 5–10 real changes.

### One claim, one calibrated check

Do not bundle a behavioral test and a static scanner into one claim unless the
whole check can be calibrated. A revert mutant calibrates the test, not a static
scanner. Static scanners need their own fixture root and a deliberately bad
fixture that makes them fail.

`GENERO-001` starts as the behavioral test. The "no name→gender table" scanner is
a separate follow-up claim with fixture calibration.

## Portfolio trade-off

The full candidate list is a menu, not a release plan. The pilot's job is to
compare the cost of maintaining claims with the value they add. Adding every
candidate before the window destroys that comparison.

If the owner prefers deploy safety over duplicate evidence, swap
`DUP-EVIDENCIA-001A` for `LOCK-DEPLOY-001`. Do not add both without removing
another claim.

### Why `DUP-EVIDENCIA-001` is narrowed

The source description contains at least three different invariants:

1. A name that absorbs another record is not evidence.
2. Pairs with third parties remain open.
3. The survivor is the profile with a photo, not the oldest `_id`.

Those are separate behaviors, separate fixes, and likely separate tests. Bundling
them into one claim makes failure diagnosis and maintenance expensive. The pilot
should select only the first rule (`001A`). The other two are follow-ups; if the
owner prefers, replace `001A` with the survivor-selection rule, but do not put all
three in one claim.

## Phased rollout

| Wave | Claims                                                                                                                    | Trigger                                                                           |
| ---- | ------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| 1    | Existing two + `GENERO-001` + `DUP-EVIDENCIA-001A`                                                                        | Start now; calibrate before the window.                                           |
| 2    | One of `FALLECIDO-001`, `SECTOR-001`, `EDU-001`, `RATING-001`, `CARGO-DERIVADOS-001`, `FUENTE-FALLA-001`, `AUTH-CRED-001` | Choose based on the first 5–10 observed changes, not the whole list.              |
| 3    | One static claim at a time: `TOOLS-PROD-001`, `LOCK-DEPLOY-001`, `COVERAGE-001`, `NGINX-001`, `PRIV-TEXTO-001`            | Each has a fixture-calibrated scanner and a demonstrated false-positive baseline. |
| 4    | Snapshot claims                                                                                                           | Safe roles export without personal data.                                          |
| 5    | Frontend claims                                                                                                           | Separate repository and separate pilot protocol.                                  |

Implementing wave 2 or 3 before wave 1 is calibrated turns the pilot into a
claim-writing exercise, not an evaluation.

## Definition of Ready

A candidate is not an active claim until all of these are true:

- [ ] The invariant is owner-approved and already documented or tested.
- [ ] The check is deterministic and does not require a snapshot unless explicitly classified.
- [ ] The check fails on a known bad state: a revert commit or a bad fixture.
- [ ] The calibration mutant or fixture is in trust-base.
- [ ] The check reports a specific failure code or `failing` set.
- [ ] `vouch test --min-tests` or the static scanner has a minimum-evidence guard.
- [ ] The claim does not require the Vouch author to interpret routine results.
- [ ] The expected maintenance time is estimated.
- [ ] The owner has approved adding it to the active portfolio.

## Reserves

| Claim                 | Why not now                                                                       | Trigger to promote                                                                             |
| --------------------- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `LOCK-DEPLOY-001`     | Needs a Node 22 Alpine container/network path; environment cost.                  | First deploy-related change or if the pilot prioritizes deploy safety over duplicate evidence. |
| `FUENTE-FALLA-001`    | Needs deterministic simulations of 403/405/empty pages.                           | Once the failure fixtures are stable.                                                          |
| `CARGO-DERIVADOS-001` | Broad data-model surface and a static single-list check.                          | After the first role deletion/merge change in the window.                                      |
| `AUTH-CRED-001`       | Valuable, but session refresh tests may be environment-sensitive.                 | When a stable test boundary is identified.                                                     |
| `NGINX-001`           | Cheap static CVE check, but deploy-specific.                                      | If the pilot includes deploy configuration changes.                                            |
| `COVERAGE-001`        | A source hash detects config changes but not the direction of a threshold change. | When a base-versus-head threshold comparison exists.                                           |

## Deferred until a safe export exists

Snapshot checks need a roles export without personal data. Do not block the
pilot on that export.

- `PRIV-TEXTO-PUBLICO-001` (high privacy value; snapshot of public comments).
- `ROLE-PARTY-001` (already planned; role lemma).
- `COMPOSICION-001` (seat limits per legislature).
- `JUTEP-001` (JUTEP-only source is not official).

## Explicitly out of this pilot

- Frontend claims (`FE-REDIRECT-001`, `FE-PRIVADO-001`,
  `FE-BACKEND-HEAVY-001`, `FE-LOCK-LIBC-001`, `FE-SVG-001`) until Vouch is
  installed in the frontend repository.
- Medium-priority tests (`FALLECIDO-001`, `SECTOR-001`, `EDU-001`,
  `RATING-001`) unless one becomes relevant to an observed change.
- Any claim added only to make the catalog look complete.

## Proposed checks

### `GENERO-001`

- **Statement:** No duplicate is written or discarded because gender was inferred
  from a name.
- **Test:** existing regression test; revert `dece3e5b` or `c125833a` as the
  mutant and require the test to fail.
- **Static follow-up:** no name→gender mapping table in the repository. This is a
  separate claim with a bad fixture; it is not part of wave 1.
- **Risk:** the static scanner must not flag legitimate display/normalization
  code. Keep the pattern narrow and review false positives.

### `DUP-EVIDENCIA-001A`

- **Statement:** A name match alone never merges or discards a duplicate record.
- **Test:** existing deduplication test; revert `4f2c41fb` (or the specific
  name-evidence fix) and require failure.
- **Risk:** the test may cover multiple rules. If so, split the test or use a
  narrower assertion.

### `TOOLS-PROD-001`

- **Statement:** Every `tools/` command that writes to Mongo requires
  `--expected`/`--confirm-prod`, creates a backup, writes AuditLog, invalidates
  cache, and closes Redis.
- **Check:** static scanner over tool commands that write.
- **Risk:** static detection is brittle. The scanner must fail closed on unknown
  write patterns and produce actionable output.

## Selection rationale to record

The pilot is deliberately weighted toward identity/data correctness and
production-write safety. Snapshot and frontend claims are deferred because their
cost would dominate the first evaluation. The excluded list is part of the
result: it shows what these five claims cannot tell us.

## Owner decision

> **Resolved 2026-12-07:** the owner froze the 20-claim backend portfolio in
> [Amendment 1](protocol-amendment-1.md). The list below is kept as the original
> decision request; items 1–3 are superseded, item 4 (baseline and reviewer)
> remains required before the window.

Before the 30-change window, the integration owner must:

1. Approve or replace the five claims.
2. Confirm the narrowed `DUP-EVIDENCIA-001A` or choose a different sub-rule.
3. Confirm whether `TOOLS-PROD-001` or `LOCK-DEPLOY-001` is the fifth claim.
4. Fill the baseline and freeze the reviewer.

No claim is considered selected until this file is marked frozen.

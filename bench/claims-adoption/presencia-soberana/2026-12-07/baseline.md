# Baseline — Presencia Soberana

Fill this before starting the 30-change observation window. Values marked
`unknown` are not guesses; they must be measured.

## Repository

| Field             | Value                                                                                     |
| ----------------- | ----------------------------------------------------------------------------------------- |
| Repository        | Presencia Soberana backend                                                                |
| Integrator        | Integration owner                                                                         |
| Vouch version     | `0.11.2` for the claim bootstrap; record any later upgrade                                |
| Integration PRs   | #216 bootstrap; #217 CI/notes/deploy; #218 backend claims; #136 frontend (separate pilot) |
| Integration merge | `78c40e9`                                                                                 |
| Integration note  | `refs/notes/vouch` at `d1ba1af`                                                           |
| Bootstrap gate    | local CI green; only `SCOPE_VIOLATION` on `.vouch/**` remains                             |
| Baseline commit   | `________________`                                                                        |
| Observation start | `________________`                                                                        |
| Observation end   | `________________`                                                                        |

## Claims before the window

Candidate assessment: [`claim-candidates.md`](claim-candidates.md). The backend
portfolio is frozen by [Amendment 1](protocol-amendment-1.md), with the two
static claim texts revised by [Amendment 2](protocol-amendment-2.md): the 20
claims in #218. The 4 frontend claims are a separate pilot. Transcribe the exact
IDs, statements, checks, and source hashes from the #218 merge commit before the
first pilot row; the portfolio table in [`claim-portfolio.md`](claim-portfolio.md)
lists the intended set.

| Claim             | Existing authority                  | Check              | Known limitations |
| ----------------- | ----------------------------------- | ------------------ | ----------------- |
| `PRIV-CEDULA-001` | Fill from the repository or PR #216 | Fill exact command | Fill              |
| `SUPLENCIAS-001`  | Fill from the repository or PR #216 | `vouch test …`     | Fill              |
| 18 more from #218 | See `claim-portfolio.md`            | Per claim          | Per claim         |

Do not add a claim solely to make the pilot look complete. The portfolio is
already frozen; the baseline transcribes it, it does not renegotiate it.

### Why these claims

| Claim             | Selection rationale      | Existing authority | Owner |
| ----------------- | ------------------------ | ------------------ | ----- |
| `PRIV-CEDULA-001` | Privacy invariant        | PR #216            | Owner |
| `SUPLENCIAS-001`  | Sync invariant           | PR #216            | Owner |
| 18 more from #218 | See `claim-portfolio.md` | Per claim          | Owner |

### Important invariants left out

| Invariant                                                  | Why it was excluded                                      | Risk of the gap                                     |
| ---------------------------------------------------------- | -------------------------------------------------------- | --------------------------------------------------- |
| `ROLE-PARTY`, `COMPOSICION`, `JUTEP`, `PRIV-TEXTO-PUBLICO` | Need a safe roles/comments export; no data means no test | Privacy and seat-composition gaps remain unmeasured |
| Frontend redirect, private routes, lockfile libc, SVG size | Separate repository and separate pilot (#136)            | Frontend regressions are outside this sample        |
| Candidates not implemented in #218                         | Not selected; catalog cost                               | Those invariants remain unprotected by Vouch        |

The excluded list is part of the pilot result. It shows what the selected claims
cannot tell us.

## Independent adjudication

| Field                               | Value                               |
| ----------------------------------- | ----------------------------------- |
| Reviewer                            | `________________`                  |
| Relationship to Vouch author        | `independent / maintainer / author` |
| Relationship to claim/check author  | `independent / same`                |
| Sees Vouch result before recording? | `no`                                |
| Confidence scale                    | `high / medium / low`               |
| Disagreement owner                  | `________________`                  |

If the reviewer is not independent, the adjudication is recorded as
`author_adjudicated` and does not count as independent evidence.

## Existing CI and review

| Field                          | Value              |
| ------------------------------ | ------------------ |
| CI command                     | `________________` |
| Test count                     | `________________` |
| Approximate CI duration        | `________________` |
| Existing behavioral checks     | `________________` |
| Existing scope/boundary checks | `________________` |
| Known flaky checks             | `________________` |
| Review expectations            | `________________` |

## Pre-Vouch sample

Record a small sample of recent changes before enabling Vouch. This is the
counterfactual, not a Vouch run.

| PR/commit  | Change type  | Existing checks  | Would a relevant defect have been caught? | Notes  |
| ---------- | ------------ | ---------------- | ----------------------------------------- | ------ |
| `________` | `__________` | `______________` | `yes / no / unknown`                      | `____` |

## Known limitations to carry into evaluation

- Claims and checks are maintained by the integration owner.
- The author of Vouch is not an independent operator.
- Mutation testing is optional and not part of this baseline.
- A green gate is not evidence of practical utility.
- `TOOLS-PROD` has one known false positive, `verifyRolePartyLinkBackup.js`
  (temporary database). It also exempts 84 of 107 tools; record the unprotected
  write paths as a coverage gap, not as a pass.
- `CARGO-DERIVADOS-002` catches `Role.deleteMany(filter)` in
  `legislatureReconstruction.js` near line 4783; it is a confirmed true positive
  at the code level, not a false positive. The wipe leaves `PartyAffiliation`
  and `EvidenceAssertion`/`CoverageGap` linked to deleted roles, and the
  reconstruction does not relink them. The call is frozen as legacy, so the gate
  does not block it. Production data was not verified; fixing it is outside the
  pilot.
- The two static claims were revised during merge review (Amendment 2). The
  original texts must not be used for the pilot.
- `vouch test --runner vitest` is unsupported in 0.11.2; the frontend uses a
  custom check. This is a product gap, not a backend merge blocker.

## Pre-registered thresholds

Set these before observing the 30 changes:

| Threshold                                      | Value  |
| ---------------------------------------------- | ------ |
| Minimum observed real changes                  | 30     |
| Maximum acceptable false-positive rate         | `____` |
| Maximum acceptable median review time          | `____` |
| Maximum acceptable maintenance time per change | `____` |
| Maximum acceptable diagnosis time per failure  | `____` |
| Routine author interventions allowed           | `0`    |
| Minimum changes with independent adjudication  | `____` |
| Minimum controlled regressions blocked         | 1      |

If a threshold is not set, report the result descriptively rather than declaring
success.

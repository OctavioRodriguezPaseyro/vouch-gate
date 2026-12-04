# Shadow mode protocol — draft for owner authorization

**Status:** proposed. This document does not activate shadow mode. Activation requires explicit owner authorization after this protocol is reviewed.

## 1. Purpose

Shadow mode observes Vouch on real pull requests without blocking merges. It collects enough evidence to decide whether enforcement is safe, useful, and affordable.

The question is not “does the gate pass?” The questions are:

- Which failures are true positives, false positives, expected trust-base blocks, or infrastructure errors?
- How much human time does each failure cost?
- Does the gate catch defects that review would miss?
- Does the report-only workflow create confusion or hidden blocking?

## 2. Preconditions

Before activation:

- `main` is the owner-approved checkpoint; no trust-base change is pending.
- The active trust base has seven claims and `vouch validate` passes.
- The external evidence archive is restorable and its hashes verify.
- The shadow-mode log has an owner, a start date, and a stop date.
- The owner explicitly authorizes the observation window.

This protocol does not authorize a trust-base change, proposal approval, publication, or auto-merge.

## 3. Scope

Observe pull requests that target the Vouch repository. Include:

- feature PRs;
- documentation PRs;
- test-only PRs;
- trust-base PRs, classified separately and never counted as ordinary false positives.

For each PR, record the base and head commits, the change type, and the files/lines. Do not mix evaluated-project claims (SQLite, Lyra, migration I/O) with Vouch product claims.

## 4. Report-only behavior

Shadow mode must be non-blocking:

- the gate runs as a separate report-only job or a local command;
- the job may fail, but it is not a required check;
- no branch-protection change;
- no auto-merge;
- no label requirement;
- no change to `.vouch/**`;
- no change to the seven claims;
- no publication or release.

If the CI configuration cannot run report-only without weakening branch protection, use a manually attached report instead. Do not make the shadow gate a required check.

## 5. Metrics

For every observed PR:

| Field                | Definition                                                                                     |
| -------------------- | ---------------------------------------------------------------------------------------------- |
| PR / commit          | Number, base, head                                                                             |
| Change type          | feature, docs, tests, trust-base                                                               |
| Gate verdict         | pass/fail                                                                                      |
| Claim results        | Pass/fail per claim                                                                            |
| Blocker codes        | Policy and claim codes                                                                         |
| CLI identity         | Version, source commit, SHA-256                                                                |
| Bundle               | Bundle hash                                                                                    |
| Human classification | true positive, false positive, expected trust-base block, infrastructure error, not applicable |
| Reason               | Short evidence-based explanation                                                               |
| Fix time             | Time from first report to resolution                                                           |
| Review time          | Time to substantive human approval                                                             |
| Escape               | Defect found after merge within 14 days                                                        |
| Friction note        | Confusion, missing evidence, or unnecessary work                                               |

Keep meta, product, and quality claims separate. Do not report precision, recall, F1, or completeness without an adjudicated reference truth and adequate denominators.

## 6. Duration and sample

Minimum observation window:

- 14 calendar days, or 10 observed PRs, whichever comes first;
- at least 3 feature PRs;
- at least 1 trust-base PR classified separately;
- all observed PRs recorded, including PRs where the gate was skipped or failed to run.

The owner may extend the window once. Extending the window does not authorize enforcement.

## 7. Access and retention

- Owner and maintainers can read the log.
- The log contains PR metadata and evidence hashes, not secrets or private customer data.
- Evidence bundles and review pages remain in the repository or the external archive.
- The log is stored on a separate `shadow-mode/2026-...` branch or in the external archive, not in `.vouch/**`.
- Public reporting is out of scope unless the owner explicitly authorizes it.

## 8. Stop conditions

Stop the observation window immediately if:

- a false blocker is reported on a change the owner judges correct and the cause is unclear;
- the gate or CI is unavailable for more than one business day;
- the report-only job accidentally becomes a required check or blocks a merge;
- a security, privacy, or data-handling issue appears;
- a trust-base change is proposed during the window and needs separate handling;
- the owner requests a stop.

Stopping the window does not revert the protocol; it only ends the observation.

## 9. Exit criteria for enforcement

Do not propose enforcement until:

- the minimum window and sample are complete;
- every observed failure is classified and explained;
- no unexplained false blocker remains;
- review time and fix time are acceptable to the owner;
- the gate’s evidence is reproducible enough for a reviewer;
- branch protection and `CODEOWNERS` cover `.vouch/**`, the gate implementation, and workflows;
- the owner explicitly approves enforcement in a separate decision.

Enforcement is a new stage, not an automatic consequence of shadow mode. Auto-merge is later still and requires another decision.

## 10. Activation record

Before starting, fill:

| Field                        | Value     |
| ---------------------------- | --------- |
| Owner                        | _pending_ |
| Start date (UTC)             | _pending_ |
| End date or sample target    | _pending_ |
| Repositories in scope        | _pending_ |
| Report-only mechanism        | _pending_ |
| Log location                 | _pending_ |
| Stop conditions acknowledged | _pending_ |
| Explicit authorization       | _pending_ |

No PR is observed under this protocol until the activation record is complete and the owner has authorized the window.

## 11. What this protocol does not prove

- It does not prove the gate is complete.
- It does not prove the claims are correct.
- It does not replace independent review.
- It does not authorize the four pending proposals.
- It does not authorize publication, release, or Marketplace updates.

## 12. Relationship to the checkpoint

The operational checkpoint is `fbcb000`. This protocol is documentation; it does not change the trust base, the seven claims, or the checkpoint’s evidence. Starting shadow mode is a separate owner decision.

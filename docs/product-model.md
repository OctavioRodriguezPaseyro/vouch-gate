# Vouch product model

**Status:** draft for owner review. This document describes the product model; it does not freeze new claims or change the active `.vouch` trust base.

## Purpose

Vouch verifies that a change is consistent with human-owned claims and produces evidence a reviewer can inspect. The product model makes explicit who owns each artifact, what evidence means, and where the human gates are.

## Actors

| Actor              | Owns                                                          | Can do                                                          | Cannot do                                                         |
| ------------------ | ------------------------------------------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------- |
| Owner / maintainer | Trust base: claims, checks, fixtures, policy, change, release | Approve/freeze claims, change policy, release, waive            | Delegate claim approval to the agent                              |
| Agent              | Source code, tests, docs inside the allowed scope             | Implement, run checks, fix failures, propose claims/checks/ADRs | Edit the trust base, approve its own claims, declare completeness |
| Reviewer           | Residual judgment                                             | Read evidence, accept/reject, record decisions                  | Treat a green gate as proof of correctness                        |
| Vouch              | Execution and evidence                                        | Run checks, calibrate, gate, bundle, review, verify             | Decide whether the claim is the right one                         |

## Artifacts

| Artifact        | Owner            | Meaning                                                                  |
| --------------- | ---------------- | ------------------------------------------------------------------------ |
| Claim           | Human            | A falsifiable statement with severity, scope, and evidence requirements. |
| Check           | Human-owned path | A subprocess that produces evidence for a claim.                         |
| Fixture         | Human            | A good/bad case used to calibrate the check.                             |
| `change.yaml`   | Human            | Task, scope, selected claims, assumptions, `not_covered`, trusted base.  |
| `policy.yaml`   | Human            | Severities, budgets, claim-change rules, waivers, freshness.             |
| Evidence bundle | Vouch            | Canonical JSON bound to commit/base, with artifact hashes.               |
| Gate result     | Vouch            | Verdict and reasons; fails closed.                                       |
| `REVIEW.md`     | Vouch            | One-page review with findings and residual decisions.                    |

## Trust boundary

```text
human-owned trust base            agent-owned change              CI / Vouch                 reviewer
claims / checks / fixtures   →    source / tests / docs      →    run + gate + bundle   →    merge / reject
policy / change / workflow        inside the allowed scope         fail closed               residual judgment
```

The core rule: **the actor being verified must not be able to change the verifier without an independent approval.**

Vouch enforces this only inside the repository it can see. Branch protection, CODEOWNERS, protected workflows, least-privilege CI, and release signing remain organizational controls.

## Claim lifecycle

```text
evidence (incident, fix, review, audit)
  → candidate claim (agent or human)
  → human triage: falsifiable? in scope? worth a gate?
  → ADR / catalog / test annotation
  → vouch claims import
  → vouch claims check
  → calibration (good + bad fixtures)
  → freeze claim + check + fixtures + policy
  → agent implements inside the claim
  → vouch run → gate → review
  → new evidence
```

The agent can generate candidates and evidence. The human owns the transition from candidate to frozen claim.

## Evidence levels

| Level         | What it shows                                                  | Example                                           |
| ------------- | -------------------------------------------------------------- | ------------------------------------------------- |
| `static`      | The source contains/omits a pattern.                           | A migration has a raw `PRAGMA foreign_keys`.      |
| `runtime`     | The code behaves as declared on a real runtime.                | SQLite executes the migration and preserves rows. |
| `integration` | The real module works with real dependencies at the boundary.  | Effect + SQLite + mocked filesystem.              |
| `independent` | A party that did not design the check reaches the same result. | Blind holdout review.                             |
| `production`  | The behavior was observed in production.                       | Post-merge incident/audit.                        |

A claim must declare its evidence level. Static evidence cannot support a production claim. Calibration is a floor, not a proof of coverage.

## Product surfaces

| Surface         | Role                                                       |
| --------------- | ---------------------------------------------------------- |
| CLI (`vouch`)   | Local gate, CI integration, scriptable checks.             |
| GitHub Action   | Runs claims, gate, review, and artifact upload on PRs.     |
| Evidence schema | Canonical bundle, gate result, review; stable wire format. |
| Docs/examples   | Claim-writing guide, adapters, pilot protocol.             |

Not in scope: hosted SaaS, LLM judge in the merge path, compliance certification, sandboxing untrusted checks in the core.

## Evidence vs claims vs product

- **Claims about Vouch** protect the product invariants (gate, calibration, bundle, release, security, CLI).
- **Claims about an evaluated project** (SQLite compatibility, migration I/O) are evidence of Vouch's usefulness in that domain. They are not Vouch's product claims.
- Do not mix the two catalogs or their metrics.

## Failure modes

| Failure                                                                          | Mitigation                                                           |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Self-grading: the agent writes the claim and the check                           | Human-owned trust base; claim-change control; no self-approval.      |
| Goodhart: the check passes but the intent fails                                  | Calibration with bad fixtures; independent holdout; `not_covered`.   |
| Claim completeness: the catalog misses a property                                | Explicit `not_covered`; periodic review; incident-to-claim loop.     |
| Release identity drift: the gate runs a different build than the one being built | Release identity claim; pinned build; CLI hash + commit + bundle ID. |
| Gate friction: teams disable the gate                                            | Shadow mode; false-positive metrics; small blocker set.              |
| Bootstrap drift: the trusted Vouch changes while gating itself                   | Pin a build; re-baseline explicitly; record identity.                |

## Human gates

1. Claim/check/fixture/policy changes.
2. Trust-base scope changes.
3. Release and version identity.
4. Waivers.
5. Autonomy expansion.
6. Holdout and independent evaluation.

## What “quasi-autonomous” means

The agent can run the **inner loop** autonomously: implement, run checks, read failures, fix, repeat, within frozen claims and allowed scope.

The **outer loop** remains human: which claims matter, when to freeze them, how much autonomy to grant, whether the product is good, and whether the claim set is complete.

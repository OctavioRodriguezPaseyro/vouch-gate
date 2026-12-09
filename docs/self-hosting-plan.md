# Vouch self-hosting plan

> **Historical plan (2026-12-05).** The current release is `0.11.2`. Claim
> approvals (`require.claim_approval`, signed `vouch-approval/*` tags) are merged
> and unreleased; the `NO-SELF-APPROVAL` active check is still pending. See
> [`roadmap.md`](roadmap.md) and [`claim-approvals.md`](claim-approvals.md).

**Status:** first-wave promotion merged locally. `main` has seven active claims at `04e3d98`; the approval record is committed under `docs/approvals/`. `0.3.1` is not pushed or published. Shadow mode is pending separate authorization.

## 1. Goal

Build Vouch with Vouch:

```text
evidence → candidate claim → human triage/freeze → agent implementation → gate → review → new evidence
```

The product roadmap is Vouch's own claims. The SQLite and `MIGRATION-FK-POLICY` experiments are evidence of Vouch's usefulness and limits; they are not the product roadmap and must not be mixed with Vouch's self-catalog.

## 2. Non-goals

- Full autonomy during bootstrap.
- Adding a policy-specific scanner to Vouch core without a separate ADR.
- An LLM judge in the merge path.
- A hosted SaaS dashboard.
- Claiming completeness from self-hosting alone.
- Replacing human review with a green gate.
- Mixing evaluated-project claims with Vouch product claims.

## 3. Current state

| Asset              | State                                                                                                                                                                                  |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Active self-claims | 7 claims on `main` since `04e3d98`: the 3 meta-claims plus the 4 first-wave checks.                                                                                                    |
| Trust base         | `.vouch/**` denied in normal scope; claim changes blocked by default; `require_label` is unsupported and rejected by `vouch validate`; approval is external; blockers are human-owned. |
| Checks             | Black-box checks against the built CLI.                                                                                                                                                |
| Reliability        | Typecheck, tests, build, smoke, format check, red-team 15/15.                                                                                                                          |
| Release identity   | `0.3.1` local, tag `v0.3.1` at `23368e8`, merged at `04e3d98`, CLI `8667691f…`, `release.json` recorded; not pushed or published.                                                      |
| Bootstrap build    | `55817bf` / `0.2.3` / CLI `c88292b3…` is the historical shadow pin. The active gate uses `0.3.1` / CLI `8667691f…`.                                                                    |
| Product catalog    | Draft catalog v0 in `docs/vouch-claims.md`; not frozen.                                                                                                                                |
| Autonomy ladder    | ADR 0011 defines shadow → enforce → auto-merge; shadow not started.                                                                                                                    |
| First-wave checks  | Four implemented and calibrated; scope and artifact integrity covered; no-self-approval blocked on approver metadata.                                                                  |

## 4. Product model

See [`product-model.md`](product-model.md).

The short version:

- **Owner/maintainer** owns the trust base and approves claims.
- **Agent** implements inside frozen claims; it can propose claims but not approve them.
- **Reviewer** makes residual decisions.
- **Vouch** runs checks, calibrates, gates, bundles, reviews, and verifies.
- The verified actor must not be able to change the verifier without independent approval.

## 5. Claim taxonomy

See [`vouch-claims.md`](vouch-claims.md) and [ADR 0008](../adr/0008-claim-taxonomy-and-evidence-levels.md).

| Class               | Default             | Examples                                                                                  |
| ------------------- | ------------------- | ----------------------------------------------------------------------------------------- |
| `trust-base`        | blocker             | gate fail-closed, claim-change control, no self-approval, scope control.                  |
| `product`           | blocker/high        | release identity, check errors, artifact integrity, reproducibility, secrets, schema/CLI. |
| `quality`           | advisory            | docs accuracy, install UX, error-message clarity.                                         |
| `evaluated-project` | out of self-catalog | SQLite compatibility, migration I/O.                                                      |

Evidence levels: `static`, `runtime`, `integration`, `independent`, `production`. A claim declares its level; lower-level evidence cannot support a higher-level claim.

## 6. Bootstrap

1. Pin the bootstrap gate. The historical pin is `55817bf` / `0.2.3` / CLI `c88292b3…`; the current prerequisite is `23368e8` / `0.3.1` / CLI `8667691f…`. Re-baseline explicitly whenever the gate or trust base changes.
2. Keep the three existing meta-claims.
3. Add first-wave claims with a check and calibration; do not add an uncalibrated blocker.
4. Freeze the self-claim set v0 with a manifest after owner approval.
5. Use the current Vouch to run `claims check`, `validate`, `run`, `gate`, `review`, and `verify` on Vouch itself.
6. Start in **shadow mode**: the gate reports but does not block.
7. After representative PRs and acceptable friction, enforce the gate.
8. Only after the enforce stage and explicit authorization, allow auto-merge inside non-trust-base scope.
9. Re-baseline the pinned Vouch build whenever the gate or trust base changes.

## 7. Roadmap

| Phase | Deliverable                                                                                                                                                  | Code changes                    |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------- |
| 0     | Product model, this plan, ADRs 0007–0011, claim catalog v0.                                                                                                  | No                              |
| 1     | First-wave claims: `CLAIM-CHANGE-CONTROL`, `NO-SELF-APPROVAL`, `SCOPE-CONTROL`, `RELEASE-IDENTITY`, `CHECK-ERRORS`, `ARTIFACT-INTEGRITY`, `REPRODUCIBILITY`. | Checks/tests, no native scanner |
| 2     | Shadow self-hosting on Vouch PRs; measure friction, false positives, review time.                                                                            | No gate enforcement             |
| 3     | Enforce the gate; human merge; claim changes via separate PRs.                                                                                               | Gate/CI enforcement             |
| 4     | Auto-merge inside allowed non-trust-base scope after exit criteria.                                                                                          | CI/branch protection            |
| 5     | Product features under claims: CLI, Action, docs, release identity, security, performance.                                                                   | Product code                    |
| 6     | External pilot/holdout and independent review; v1.0 criteria.                                                                                                | Evaluation                      |

Phase 0 is this document set. The Phase 1 first-wave promotion is merged locally; shadow mode is a separate milestone.

### Phase 1 progress

Four checks are implemented, calibrated, and active in `.vouch/`:

- `CLAIM-CHANGE-CONTROL`: 5/5 claim-change attacks blocked; bad fixture fails with `CLAIM_CHANGE_CONTROL_VIOLATION`.
- `RELEASE-IDENTITY`: good/bad calibrated; the current `0.3.1` repo passes. The 0.2.3 and 0.3.0 identities are preserved.
- `CHECK-ERRORS`: 5/5 error scenarios classified; bad fixture fails with `CHECK_ERROR_HANDLING_VIOLATION`.
- `REPRODUCIBILITY`: deterministic evidence matches; `bundle_id` is volatile; bad fixture fails with `REPRODUCIBILITY_VIOLATION`.

`SCOPE-CONTROL` is covered by the widen-scope attack in `CLAIM-CHANGE-CONTROL`; `ARTIFACT-INTEGRITY` is covered by `BUNDLE-INTEGRITY` plus runner tests; `NO-SELF-APPROVAL` is blocked on approver metadata.

All four are active on `main` since `04e3d98`.

Release identity: `0.3.1` is merged locally at `04e3d98`, with tag `v0.3.1` at `23368e8`, CLI `8667691f…`, and a passing `RELEASE-IDENTITY` check. It is not pushed or published. See `self-hosting/RELEASE-0.3.1.md`.

Promotion dry run 0.2.3 (historical): 6/7 claims pass, 7/7 calibrated; the gate failed only on `RELEASE-IDENTITY`. See `self-hosting/PROMOTION-DRY-RUN.md`.

Promotion dry run 0.3.0: **7/7 claims pass, 7/7 calibrated**, gate pass, review PASS, bundle verified. See `self-hosting/PROMOTION-DRY-RUN-0.3.0.md`.

Promotion: `self-hosting/promote-v0-clean-0.3.1` was merged locally at `04e3d98`, based on `23368e8`. It is 15 files, +992/−1, all under `.vouch/**`. Post-merge verification in a clean worktree gives **7/7 pass, 7/7 calibrated**, gate pass, review PASS, and bundle `sha256:ec2f2ec9…`. The candidate against `23368e8` was blocked by 15 `SCOPE_VIOLATION` findings and `CHANGE_FILE_CHANGED`, which was the intended trust boundary. See `self-hosting/PROMOTION-PR-0.3.1.md`.

`require_label` is resolved and merged: it has no schema default, `vouch validate` rejects it explicitly, and it was removed from the active config, scaffold, docs, examples, and synthetic policies. Approval remains external until approver metadata exists. The approved bootstrap procedure is `approvals/TRUST-BASE-APPROVAL-PROCEDURE.md`; the executed record is `approvals/0.3.1-first-wave.md`.

### Scope integration

The Phase 1 proposals live under `self-hosting/claims/**`, outside the active `.vouch/change.yaml` scope. The promotion copied the checks and fixtures into `.vouch/**`, which is protected and denied to feature PRs. The trust-base change was merged through the recorded bootstrap exception after the feature gate correctly stayed red. The `self-hosting/**` documents remain outside `main`; adding them to scope is a separate owner decision.

## 8. First wave

| Claim                  | Status             | Why it is first                                                |
| ---------------------- | ------------------ | -------------------------------------------------------------- |
| `CLAIM-CHANGE-CONTROL` | implemented        | Prevents the agent from weakening the verifier.                |
| `NO-SELF-APPROVAL`     | blocked            | Prevents self-grading; needs approver metadata.                |
| `SCOPE-CONTROL`        | covered            | Prevents scope widening and trust-base edits.                  |
| `RELEASE-IDENTITY`     | implemented; 0.3.1 | Makes “Vouch building Vouch” attributable.                     |
| `CHECK-ERRORS`         | implemented        | Prevents a crashed/timed-out check from becoming a pass.       |
| `ARTIFACT-INTEGRITY`   | covered            | Keeps the evidence chain verifiable.                           |
| `REPRODUCIBILITY`      | implemented        | Separates deterministic results from volatile bundle metadata. |

The trust base now has seven claims: the three meta-claims plus the four first-wave checks. Scope and artifact integrity are covered; no-self-approval remains blocked.

## 9. Workflow

1. Evidence appears: incident, fix, review comment, audit, reliability gap.
2. The agent or a human writes a **candidate** claim with a falsifiable statement and a proposed check.
3. A human triages: Is it true? Is it in scope? Is it worth a gate? Can the check fail?
4. The claim is recorded in an ADR, the catalog, or a test annotation.
5. `vouch claims import` compiles the lock; `vouch claims check` verifies source hashes.
6. Calibration is added: a good case and at least one bad case with an expected code.
7. The claim is frozen with the check, fixtures, and policy.
8. The agent implements inside the claim; the gate blocks violations.
9. The reviewer reads the evidence and makes the residual decision.
10. New evidence feeds the next candidate claim.

The agent can write steps 2 and 8. A human owns steps 3, 4, 6, and 7.

## 10. Metrics

| Metric                    | Definition                                                                         |
| ------------------------- | ---------------------------------------------------------------------------------- |
| Gate pass rate            | PRs where the gate passes / PRs run.                                               |
| Claim false positives     | Failed claims on changes a human judges correct / failed claims.                   |
| Policy friction           | Blocked PRs where only scope/budget/staleness blocked a correct change / PRs run.  |
| Review time               | Time to substantive approval plus active review minutes, against matched controls. |
| Agent pre-review fix rate | Gate failures the agent fixes before requesting review / gate failures.            |
| Escaped defects           | Defects found in a sampled post-merge audit within 14 days, by severity.           |
| Claim-change rate         | Trust-base changes per PR, with approver identity.                                 |
| Calibration failures      | Claims that become uncalibrated/unverified/error.                                  |
| Release identity drift    | Mismatches between npm, tag, CLI hash, Action, bundle.                             |
| Catalog coverage          | Claims with checks/calibration/evidence vs proposed claims.                        |

Keep meta, product, and quality metrics separate. Do not report precision, recall, F1, or completeness without an adjudicated reference truth and adequate denominators.

## 11. Risks

| Risk                   | Mitigation                                                                    |
| ---------------------- | ----------------------------------------------------------------------------- |
| Self-grading           | Human-owned trust base; claim-change control; no self-approval.               |
| Goodhart               | Calibration with bad fixtures; independent holdout; `not_covered`.            |
| Claim completeness     | Explicit `not_covered`; incident-to-claim loop; periodic review.              |
| Release identity drift | `RELEASE-IDENTITY` as a blocker; pinned build; CLI hash + commit + bundle ID. |
| Gate friction          | Shadow mode; false-positive metrics; small blocker set; waivers with audit.   |
| Bootstrap drift        | Pin the gate build; re-baseline explicitly; record the identity change.       |
| Over-claiming UX/docs  | Advisory class, not blockers; human review.                                   |
| Native-policy coupling | ADR 0009: external checks first; native only with a separate decision.        |

## 12. Decisions

### Recorded owner decisions (2026-12-04)

| ID  | Decision             | Chosen                                                                                         |
| --- | -------------------- | ---------------------------------------------------------------------------------------------- |
| D1  | Bootstrap gate build | `55817bf` (latest `main`), CLI `c88292b3…`; shadow only.                                       |
| D2  | Autonomy             | Staged: shadow → enforce/human merge → auto-merge non-trust-base.                              |
| D3  | Claim approval       | Owner-only during bootstrap; governance later.                                                 |
| D4  | Claim source         | Catalog-first hybrid: catalog for product claims, ADRs for architecture, tests for regression. |
| D5  | Release identity     | Fix before enforcement; shadow on the pinned build.                                            |
| D6  | Dogfooding           | Self-hosting first; external pilot after enforcement.                                          |

### Provisional choices

These remain owner-review items before the first-wave set is frozen:

| ID  | Decision            | Provisional                                               | Why it is not final                                                             |
| --- | ------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------- |
| D7  | First-wave severity | Blockers for trust-base/product; advisory for quality.    | The exact product claims that deserve blockers depend on the first-wave checks. |
| D8  | v1 completeness     | Minimal high-confidence catalog + explicit `not_covered`. | Completeness depends on external dogfooding and independent evidence.           |

## 13. What not to do

- Do not edit `.vouch/**` in a feature PR.
- Do not add all proposed claims as blockers at once.
- Do not claim completeness or “Vouch detects everything” from self-hosting.
- Do not mix evaluated-project claims (SQLite, migration I/O) with Vouch product claims.
- Do not publish npm/Marketplace before `RELEASE-IDENTITY` passes.
- Do not grant auto-merge before the shadow/enforce stages.

## 14. Next step

D1–D6 are recorded. Phase 1 is merged locally: `0.3.1` at `04e3d98`, seven active claims, post-merge 7/7. The next milestone is shadow mode, which requires separate authorization. D7–D8 remain provisional until the first-wave set is frozen. No push, npm publication, or Marketplace update is authorized by this plan.

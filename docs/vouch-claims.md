# Vouch self-claims — catalog v0

**Status:** first-wave promotion merged locally at `04e3d98`. The active trust base has seven claims: the three meta-claims plus `CLAIM-CHANGE-CONTROL`, `RELEASE-IDENTITY`, `CHECK-ERRORS`, and `REPRODUCIBILITY`. The catalog itself is still not frozen.

## Catalog

| ID                     | Area        | Severity | Phase      | Description                                                                                           | Expected                                             | Status                          |
| ---------------------- | ----------- | -------- | ---------- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | ------------------------------- |
| `GATE-FAIL-CLOSED`     | gate        | blocker  | self-host  | A blocker failure, an uncalibrated blocker, or a stale bundle always produces a gate failure.         | No pass verdict includes a blocker.                  | implemented                     |
| `VALIDATE-HONESTY`     | calibration | blocker  | self-host  | `vouch validate` reports calibration as configured, not as an executed result.                        | Output says configured, never “calibrated.”          | implemented                     |
| `BUNDLE-INTEGRITY`     | evidence    | blocker  | self-host  | `vouch verify` rejects a bundle whose contents no longer match the recorded hash.                     | Tampered bundle exits non-zero.                      | implemented                     |
| `CLAIM-CHANGE-CONTROL` | trust-base  | blocker  | first-wave | A feature PR cannot remove, downgrade, or silently change a blocker claim, check, fixture, or policy. | Gate blocks; approval is a separate human operation. | implemented                     |
| `NO-SELF-APPROVAL`     | trust-base  | blocker  | first-wave | The author of a claim/trust-base change cannot be its only approver.                                  | A second human approval is required.                 | approval-metadata-available     |
| `SCOPE-CONTROL`        | trust-base  | blocker  | first-wave | A PR cannot widen its own scope, edit `.vouch/**`, or edit protected workflows.                       | `PROTECTED_SCOPE` / `CHANGE_FILE_CHANGED`.           | covered-by-claim-change-control |
| `RELEASE-IDENTITY`     | release     | blocker  | first-wave | npm, tag, CLI SHA-256, Action default, and bundle identity refer to the same build and are recorded.  | Mismatch fails; no ambiguous `0.2.3`.                | implemented                     |
| `CHECK-ERRORS`         | runner      | blocker  | first-wave | Timeout, launch error, result/exit mismatch, and unknown exit code are errors, never pass.            | Error status blocks the gate.                        | implemented                     |
| `ARTIFACT-INTEGRITY`   | evidence    | blocker  | first-wave | Declared artifacts exist and their hashes match the bundle.                                           | Missing or changed artifact fails.                   | covered-by-bundle-integrity     |
| `REPRODUCIBILITY`      | evidence    | high     | first-wave | Claim results are deterministic, or the non-determinism is documented and bounded.                    | Two runs compare; volatile fields are explicit.      | implemented                     |
| `SECRETS-BOUNDARY`     | security    | blocker  | later      | The tracker/Worker has no secrets; the PAT lives only in the Actions secret and a local `600` file.   | Config scan passes.                                  | proposed                        |
| `SCHEMA-COMPAT`        | schema      | blocker  | later      | Schema-v1 changes are additive or versioned; no silent break.                                         | Schema diff is classified.                           | proposed                        |
| `CLI-COMPAT`           | cli         | high     | later      | Commands, flags, and exit codes remain compatible or are deprecated for one minor.                    | CLI contract tests pass.                             | proposed                        |
| `PERFORMANCE-BUDGET`   | performance | high     | later      | A gate run on the Vouch repo finishes within the declared budget.                                     | Time/size threshold.                                 | proposed                        |
| `NOT-COVERED`          | process     | blocker  | later      | Every change declares `not_covered`; empty is explicit, not omitted.                                  | Missing field fails.                                 | proposed                        |
| `DOCS-ACCURACY`        | docs        | advisory | later      | Docs match CLI, schema, and release identity.                                                         | Link/command checks; advisory.                       | advisory                        |
| `INSTALL-UX`           | ux          | advisory | later      | A fresh install works on Node 22.5+ and through the Action.                                           | Smoke test; advisory.                                | advisory                        |

Implemented and active: `CLAIM-CHANGE-CONTROL`, `RELEASE-IDENTITY`, `CHECK-ERRORS`, and `REPRODUCIBILITY` are in `.vouch/` since `04e3d98`. `SCOPE-CONTROL` is covered by the widen-scope attack in `CLAIM-CHANGE-CONTROL`; `ARTIFACT-INTEGRITY` is covered by `BUNDLE-INTEGRITY` plus runner tests; `NO-SELF-APPROVAL` now has a real approval metadata mechanism (signed `vouch-approval/*` tags and `require.claim_approval`), but the active claim/check is still pending and the current trust base does not enable it.

Release identity: `0.14.0` is published, tag `v0.14.0` at `fa7685d`; the release tarball carries CLI `77a3f035…` and tarball SHA-256 `775e4fa3…`. The 0.2.3, 0.3.0, 0.3.1, 0.4.0, 0.5.0, 0.6.0, 0.7.0, 0.8.0, 0.9.0, 0.10.0, 0.10.1, 0.11.0, 0.11.1, 0.11.2, 0.12.0, 0.12.1, 0.12.2, 0.12.3, 0.13.0, 0.13.1, 0.13.2, 0.13.3, 0.13.4, 0.13.5, 0.13.6, and 0.13.7 identities are preserved.

Promotion dry run 0.2.3 (historical): 6/7 pass, 7/7 calibrated; the gate failed only on `RELEASE-IDENTITY`. See `self-hosting/PROMOTION-DRY-RUN.md`.

Promotion dry run 0.3.0: **7/7 pass, 7/7 calibrated**, gate pass, review PASS, bundle verified. See `self-hosting/PROMOTION-DRY-RUN-0.3.0.md`.

Promotion: `self-hosting/promote-v0-clean-0.3.1` was merged locally at `04e3d98` (15 files, +992/−1, based on `23368e8`). Post-merge verification in a clean worktree gives 7/7 pass, 7/7 calibrated, gate pass, review PASS, and bundle `sha256:ec2f2ec9…`. The candidate against `23368e8` was blocked by 15 `SCOPE_VIOLATION` findings and `CHANGE_FILE_CHANGED`; the owner approved the documented bootstrap exception. See `self-hosting/PROMOTION-PR-0.3.1.md` and `approvals/TRUST-BASE-APPROVAL-PROCEDURE.md`.

## First wave

The first wave is the three implemented meta-claims plus:

1. `CLAIM-CHANGE-CONTROL` — implemented.
2. `NO-SELF-APPROVAL` — approval metadata is available; the active check is pending.
3. `SCOPE-CONTROL` — covered by `CLAIM-CHANGE-CONTROL` v0.
4. `RELEASE-IDENTITY` — implemented; `0.3.1` passes; the 0.2.3 and 0.3.0 identities are preserved.
5. `CHECK-ERRORS` — implemented.
6. `ARTIFACT-INTEGRITY` — covered by `BUNDLE-INTEGRITY` + runner tests.
7. `REPRODUCIBILITY` — implemented.

These protect the trust base and the evidence chain. They are the minimum before increasing autonomy.

## First-wave claim details

### CLAIM-CHANGE-CONTROL

**Statement.** In a feature PR, a blocker claim cannot be removed, downgraded, or silently changed; its check, fixture, or policy cannot be changed without a separate human approval.

**Check.** Run the gate on a case that deletes a blocker, downgrades it, edits its check, edits its fixture, and changes the policy. Each case must produce the expected code and a blocked verdict.

**Calibration.** Good: a PR that only changes allowed source. Bad: each attack case. Expected codes: `CLAIM_REMOVED`, `CLAIM_DOWNGRADED`, `CHECK_CHANGED`, `CLAIM_CHANGED`, `CHANGE_FILE_CHANGED`.

**Evidence level.** Integration (real CLI, temporary repository).

**Gaps.** Cannot protect the workflow or the gate implementation itself; those are branch protection/CODEOWNERS. `require_label` is unsupported: 0.3.1 removes it and `vouch validate` rejects it. The check proves the block, not the unblock; approval is external.

### NO-SELF-APPROVAL

**Statement.** A change to the trust base is not mergeable when the author is the only approver.

**Check.** Create a synthetic trust-base PR authored and approved by the same identity; the policy check must fail. A second independent approver passes.

**Calibration.** Good: two distinct approvers. Bad: same approver.

**Evidence level.** Integration (GitHub metadata or a local fixture that models approvers).

**Gaps.** GitHub identity and branch protection are outside Vouch; the check can only enforce what the metadata exposes. Approval tags now provide signed, subject-bound metadata; the active claim/check still needs to be added to `.vouch/**` and enabled via `require.claim_approval`.

### SCOPE-CONTROL

**Statement.** A feature PR cannot widen its own `scope.allow`, edit `.vouch/**`, or edit protected workflow files.

**Check.** Synthetic PRs that widen scope, edit claims/checks/fixtures/policy, and edit `.github/workflows/**`. Expected: `PROTECTED_SCOPE`, `CHANGE_FILE_CHANGED`, or `SCOPE_VIOLATION`.

**Calibration.** Good: source-only change. Bad: each protected edit.

**Evidence level.** Integration.

**Gaps.** The workflow protection is only effective with branch protection and CODEOWNERS.

### RELEASE-IDENTITY

**Statement.** The declared release tag, version, Action default, release manifest, and CLI SHA-256 at the release commit are consistent; commits after the release tag are allowed.

**Check.** A release-identity verifier reads `package.json`, `src/version.ts`, `action.yml`, the release tag/commit, `release.json`, the built `dist/cli.js` hash, and the bundle metadata. It fails on mismatch at the release commit. Feature branches after the tag are allowed.

**Calibration.** Good: an aligned release and a feature branch after the tag. Bad: `action.yml` default mismatch, tag/version mismatch, and release-commit CLI hash mismatch.

**Evidence level.** Integration; provenance is a later increment.

**Gaps.** npm provenance and Marketplace alignment are separate; this claim is the minimum.

### CHECK-ERRORS

**Statement.** A check that times out, cannot start, reports a status inconsistent with its exit code, or exits with an unknown code is an error, not a pass.

**Check.** Run the runner against synthetic checks: timeout, missing executable, pass-result/exit-1 mismatch, unknown exit code. Expected: `error` and `CHECK_LAUNCH_ERROR` / `CHECK_RESULT_MISMATCH` / `CHECK_ERROR`.

**Calibration.** Good: a normal pass. Bad: each error class.

**Evidence level.** Integration.

**Gaps.** Process-tree cleanup on timeout is a separate reliability item.

### ARTIFACT-INTEGRITY

**Statement.** Every artifact declared by a claim exists, matches its recorded SHA-256, and is bound to the bundle.

**Check.** Verify a good bundle; delete an artifact; change an artifact; add an undeclared artifact. Expected: fail on missing/changed; undeclared behavior is documented.

**Calibration.** Good: intact bundle. Bad: missing and tampered artifacts.

**Evidence level.** Integration.

**Gaps.** Hash-only bundles do not protect against a compromised runner. Opt-in Ed25519 signatures are available, but the active self-check does not require them.

### REPRODUCIBILITY

**Statement.** For deterministic checks, two runs on the same commit produce the same claim statuses and evidence-relevant fields; volatile fields are documented.

**Check.** Run the same claim twice in a clean worktree; compare claim status/code/summary, scope, budget, catalog/change hashes. Record `bundle_id` volatility separately.

**Calibration.** Good: deterministic check. Bad: a check that changes status between runs; must be marked non-deterministic, not silently accepted.

**Evidence level.** Integration.

**Gaps.** A fresh bundle ID changes with timestamps/durations; that is documented, not a failure of the claim.

## Pilot observation — Lyra

The Lyra-326M ThinkPad pilot ran five claims: three blockers and two high-severity claims. `LYRA-INT8-QUAL-001` failed with a +30.9% int8 perplexity regression, while all blockers passed. Vouch itself did not block the merge: the gate and review passed because the policy required only blockers. The pilot owner reported the quality regression as merge-blocking.

This is evidence for two points:

- Severity is not the same as gate policy. If a high claim must block, either mark it `blocker` or add `high` to `require.severities`.
- A passing gate with a failed higher-severity claim is not an all-green review. The claim table is the signal; the review should not be read as “every claim passed.”

This observation is candidate input, not a frozen claim. It informs D7 (first-wave severity) and the review/gate distinction.

## Not in the first wave

- `SECRETS-BOUNDARY`: important, but the tracker is a separate deployment; add after the self-hosting gate is stable.
- `SCHEMA-COMPAT`, `CLI-COMPAT`, `PERFORMANCE-BUDGET`: product contracts that need a stable release identity first.
- `NOT-COVERED`: process claim; add once the catalog has a stable shape.
- `DOCS-ACCURACY`, `INSTALL-UX`: advisory, not blockers.

## Import path

Once the first-wave checks and annotations exist:

```sh
vouch claims import \
  --catalog docs/vouch-claims.md \
  --adr adr \
  --tests tests
vouch claims check --selected
```

The seven-claim set is now the active gate. The catalog remains a draft until the owner freezes it.

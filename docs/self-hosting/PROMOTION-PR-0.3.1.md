# Trust-base promotion PR — 0.3.1 candidate

**Status:** merged locally at `04e3d98` using the recorded bootstrap exception. Not pushed. `main` now has seven active claims.

This candidate supersedes `PROMOTION-PR-0.3.0.md`. It is stacked on the `0.3.1` prerequisite because the CLI must reject the unsupported `require_label` before the trust-base change is reviewed.

## Stack

| Layer        | Branch                                | Commit    | Tag      | Content                                                   |
| ------------ | ------------------------------------- | --------- | -------- | --------------------------------------------------------- |
| Prerequisite | `fix/require-label-honesty`           | `23368e8` | `v0.3.1` | Product fix, release identity, minimal trust-base cleanup |
| Promotion    | `self-hosting/promote-v0-clean-0.3.1` | `04e3d98` | none     | Four claims, checks, fixtures, selection                  |

The promotion branch is based directly on `23368e8`. Its diff against that base is:

```text
15 files changed, 992 insertions(+), 1 deletion(-)
```

All 15 files are under `.vouch/**`. There is no `node_modules`, no `dist`, and no unrelated YAML reformatting. The branch is fast-forwardable from the prerequisite.

## Prerequisite identity

| Item                     | Value                                                                     |
| ------------------------ | ------------------------------------------------------------------------- |
| Base                     | `7ace507`                                                                 |
| Product fix              | `3fa945b`                                                                 |
| Trust-base compatibility | `23368e8`                                                                 |
| Tag                      | `v0.3.1` (local)                                                          |
| Declared version         | `0.3.1`                                                                   |
| CLI SHA-256              | `sha256:8667691f2b7b2a0458213831dee3a75a544c9f6e96bdd5de49cec07da2ad2954` |
| `release.json` SHA-256   | `795acc6578291bb73e9e07512ab3e8082cffb98f250f79812ce01349ce9f5d28`        |
| Bundle (3 claims)        | `sha256:c947ae2f…`                                                        |

The prerequisite removes `require_label` from the schema default, the init scaffold, the default docs, the examples, `bench/sandbox`, `.vouch/policy.yaml`, and `.vouch/checks/lib/meta.mjs`. `vouch validate` now fails explicitly if anyone declares it. See `RELEASE-0.3.1.md`.

## What the promotion changes

- Adds four claims to `.vouch/claims.yaml`:
  - `CLAIM-CHANGE-CONTROL` (blocker)
  - `RELEASE-IDENTITY` (blocker)
  - `CHECK-ERRORS` (blocker)
  - `REPRODUCIBILITY` (high)
- Adds four checks under `.vouch/checks/` and eight good/bad fixtures under `.vouch/fixtures/`.
- Adds the four claim ids to `.vouch/change.yaml`.
- Updates the task title to “trust base, release identity, and runner behavior”.
- Documents the seven-claim set in `.vouch/README.md`.

## Verification on the promotion branch

Run at `04e3d98` with the `0.3.1` CLI:

| Command                         | Result                                                                                     |
| ------------------------------- | ------------------------------------------------------------------------------------------ |
| `vouch validate`                | 7 claims, 7 selected, 7 calibration blocks configured                                      |
| `vouch claims check --selected` | claims lock current (7 claims)                                                             |
| `vouch run --base HEAD`         | **7/7 pass, 7/7 calibrated**, scope 0, budget 0/40 files, 0/1500 lines                     |
| `vouch gate`                    | **pass**, no findings                                                                      |
| `vouch review`                  | **PASS**, 7/7 pass, 7 calibrated, 0 waivers                                                |
| `vouch verify`                  | **pass**, bundle `sha256:8439f47bacafcfd4e7c4d18473eba7500c4a1d13c812439e52f3abf1e06a3a45` |

## Expected gate result against the prerequisite base

The same branch run with its real review base:

```sh
vouch run --base 23368e8
vouch gate
```

produces:

```text
scope violations: 15
  .vouch/README.md: matches a denied path
  .vouch/change.yaml: matches a denied path
  .vouch/checks/*.mjs: matches a denied path
  .vouch/claims.yaml: matches a denied path
  .vouch/fixtures/**/*.json: matches a denied path
budget: 15/40 files, 993/1500 lines ok

Vouch gate failed.
  BLOCKER SCOPE_VIOLATION: ... (15 findings)
  BLOCKER CHANGE_FILE_CHANGED: the human-owned .vouch/change.yaml changed; task scope and claim selection must be approved separately
```

This is the intended trust boundary: a trust-base PR changes protected paths, so the feature policy cannot approve it by itself. The owner must review and approve it outside the feature gate using `../approvals/TRUST-BASE-APPROVAL-PROCEDURE.md`. The green `run --base HEAD` result proves the checks and calibration work; it does not claim the trust-base PR passes the feature policy.

## Owner review checklist

- [ ] Read each claim statement and confirm it is falsifiable and correctly severe.
- [ ] Confirm each check fails for the bad fixture and passes for the good fixture.
- [ ] Confirm `CLAIM-CHANGE-CONTROL` covers remove, downgrade, check edit, fixture edit, and scope widening.
- [ ] Confirm `RELEASE-IDENTITY` matches `0.3.1`: package, lock, source, Action default, tag `v0.3.1`, CLI hash, and `release.json`.
- [ ] Confirm `CHECK-ERRORS` treats timeout, launch error, result/exit mismatch, and unknown exit as errors, never passes.
- [ ] Confirm `REPRODUCIBILITY` compares substantive evidence and explicitly treats `bundle_id`, timestamps, durations, and artifact paths as volatile.
- [ ] Confirm `require_label` is absent from the active config and that `vouch validate` rejects it if reintroduced.
- [ ] Review the prerequisite and promotion diffs separately.
- [ ] Record the approval in `../approvals/0.3.1-first-wave.md` using the documented procedure.
- [ ] Do not push the tag, publish npm, or update Marketplace as part of this PR.

## Execution record

1. The `0.3.1` prerequisite was merged locally first (`23368e8`), following `../approvals/TRUST-BASE-APPROVAL-PROCEDURE.md`.
2. The promotion was merged locally as a fast-forward at `04e3d98`.
3. Post-merge verification in a clean worktree at `04e3d98`:
   - `vouch validate`: pass, 7 claims.
   - `vouch run --base HEAD`: 7/7 pass, 7/7 calibrated.
   - `vouch gate`: pass.
   - `vouch review`: PASS.
   - `vouch verify`: pass, bundle `sha256:ec2f2ec9…`.
4. CLI identity: version `0.3.1`, tag commit `23368e8`, CLI SHA-256 `8667691f…`.
5. Approval record: `../approvals/0.3.1-first-wave.md`.
6. No remote branch protection existed; no global protection was changed. No push.
7. Shadow mode remains a separate milestone.

## Limits

- Local merge only; no remote PR, no push, no publication.
- Self-hosting is not independent evaluation or a holdout.
- `NO-SELF-APPROVAL` remains blocked on approver metadata; this PR does not implement it.
- `CLAIM-CHANGE-CONTROL` cannot protect workflows, branch protection, or a compromised runner. `require_label` is now explicitly unsupported; approval is external.
- `RELEASE-IDENTITY` does not prove npm provenance or Marketplace alignment.
- `REPRODUCIBILITY` does not prove cross-machine reproducibility.

# Promotion dry run 0.3.0 — 7/7 pass

**Status:** historical 0.3.0 dry run. Superseded by the 0.3.1 candidate; see `PROMOTION-PR-0.3.1.md`. Not the active `.vouch` trust base.

## Setup

| Item             | Value                                                                     |
| ---------------- | ------------------------------------------------------------------------- |
| Worktree         | `/tmp/opencode/vouch-selfhost-030`                                        |
| Release base     | `7ace507` (tag `v0.3.0`)                                                  |
| Promotion commit | `107d434`                                                                 |
| CLI              | `sha256:f25515403dc8e311b15072ac0533cb3952fde3924fb0601134526c591e91929a` |
| Claims           | 3 existing meta-claims + 4 proposed first-wave claims                     |

## Result

| Claim                  | Result                                                    |
| ---------------------- | --------------------------------------------------------- |
| `GATE-FAIL-CLOSED`     | pass                                                      |
| `VALIDATE-HONESTY`     | pass                                                      |
| `BUNDLE-INTEGRITY`     | pass                                                      |
| `CLAIM-CHANGE-CONTROL` | pass — 5/5 attacks blocked                                |
| `RELEASE-IDENTITY`     | pass — 0.3.0 identity consistent                          |
| `CHECK-ERRORS`         | pass — 5/5 scenarios classified                           |
| `REPRODUCIBILITY`      | pass — substantive evidence matches; `bundle_id` volatile |

- Calibration: **7/7 calibrated**.
- `vouch gate`: **pass**, no findings.
- `vouch review`: **PASS**, 7/7 pass, 7 calibrated.
- `vouch verify`: pass, bundle `sha256:5e2a7758…`.
- Budget: 0/40 files, 0/1500 lines.

## Defects found by the dry run

1. **Fixture resolution.** The proposed checks resolved `./fixtures/good.json` relative to the check file; after promotion to `.vouch/checks/`, the correct path is `.vouch/fixtures/<claim>/good.json`. Fixed.
2. **Release tag lookup.** `RELEASE-IDENTITY` first required the tag to point exactly at HEAD, so any commit after the release failed. It now finds the `vX.Y.Z` tag in history and requires it to be an ancestor of HEAD. This is the correct semantics for post-release commits. Fixed and verified.

Both defects were invisible to manual invocation and visible only in the promoted layout. This is the value of the dry run.

## Clean promotion branch

The dry run was promoted into a clean local branch, `self-hosting/promote-v0-clean` at `7bb0924`, based on `7ace507`. The diff is 15 files, +994/−1, all under `.vouch/**`. The branch gives **7/7 pass, 7/7 calibrated**, gate pass, review PASS, and bundle `sha256:a698f8cd…`.

Against `7ace507`, the same branch reports 15 scope violations and the gate fails with 15 `SCOPE_VIOLATION` findings plus `CHANGE_FILE_CHANGED`. That is the intended trust boundary, not a technical failure: the trust-base PR changes protected paths and must be approved by the owner outside the feature gate. See `PROMOTION-PR-0.3.0.md`.

## Conclusion

The four proposed claims integrate with Vouch's runner, calibration, gate, review, and bundle on the aligned `0.3.0` release. The technical promotion is ready.

The trust-base promotion still requires:

- owner approval of the claim set and the seven-claim trust base;
- owner approval of the protected-path change outside the feature gate;
- a separate trust-base PR (the local branch is prepared, not pushed).

The checks are under `.vouch/**`, so no `self-hosting/**` scope change is needed for the trust-base PR. No active `.vouch` change was made on `main`.

## Limits

- Detached-worktree dry run, not production.
- Integration checks; no workflow tampering, branch protection, or compromised-runner coverage.
- `RELEASE-IDENTITY` does not prove npm provenance or Marketplace alignment.

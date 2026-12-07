# Self-hosting claims — Phase 1

> **Archived documentation.** This directory documents the self-hosting claim pack for historical review. The operational trust base is `.vouch/**`; nothing here overrides `.vouch/claims.yaml`, `.vouch/change.yaml`, or `.vouch/policy.yaml`.

**Status:** active in `.vouch` since `04e3d98`. The four first-wave checks are merged locally; the catalog is still a draft until the owner freezes it.

## Implemented proposals

| Claim                  | Check                            | Calibration       | Current result                                                                                      |
| ---------------------- | -------------------------------- | ----------------- | --------------------------------------------------------------------------------------------------- |
| `CLAIM-CHANGE-CONTROL` | `claim-change-control/check.mjs` | good/bad fixtures | Good: 5/5 attacks blocked. Bad: fails with `CLAIM_CHANGE_CONTROL_VIOLATION`.                        |
| `RELEASE-IDENTITY`     | `release-identity/check.mjs`     | good/bad fixtures | Good: pass. Bad: fails. 0.3.1 real repo: pass; 0.2.3 and 0.3.0 histories preserved.                 |
| `CHECK-ERRORS`         | `check-errors/check.mjs`         | good/bad fixtures | Good: 5/5 scenarios classified. Bad: fails with `CHECK_ERROR_HANDLING_VIOLATION`.                   |
| `REPRODUCIBILITY`      | `reproducibility/check.mjs`      | good/bad fixtures | Good: same substantive evidence; `bundle_id` volatile. Bad: fails with `REPRODUCIBILITY_VIOLATION`. |

## Consolidation

- `SCOPE-CONTROL` v0 is covered by the `widen-scope` attack in `CLAIM-CHANGE-CONTROL`. Keep it as a separate claim only if a narrower scope policy is needed.
- `ARTIFACT-INTEGRITY` is covered by `BUNDLE-INTEGRITY` (tamper detection) and the runner's missing-artifact tests. No duplicate check yet.
- `NO-SELF-APPROVAL` has approval metadata available via signed `vouch-approval/*` tags and `require.claim_approval`; the active check is still pending. A fixture-only check would not be real.

## Promotion dry run

The 0.2.3 dry run gave 6/7, with `RELEASE-IDENTITY` as the sole blocker. The 0.3.0 dry run gave **7/7 pass, 7/7 calibrated**. The 0.3.1 candidate was merged locally at `04e3d98`; post-merge verification gives 7/7 with the `require_label` fix and the new CLI identity. See `../PROMOTION-DRY-RUN.md`, `../PROMOTION-DRY-RUN-0.3.0.md`, and `../PROMOTION-PR-0.3.1.md`.

The dry run found and fixed a fixture-path bug: checks promoted to `.vouch/checks/` must resolve fixtures from `.vouch/fixtures/<claim>/`, not from `./fixtures/` relative to the check.

## Real release-identity result

`release-identity/result-real-0.2.3.json` preserves the pre-release failure:

- `action.yml` default `0.2.0` != package `0.2.3`;
- `HEAD` was after the `v0.2.3` tag (`v0.2.3-21-g55817bf`);
- `release.json` was missing.

`release-identity/result-real-0.3.0.json` preserves the `0.3.0` pass: `main` at `7ace507`, tag `v0.3.0`, CLI `f2551540…`, `release.json` recorded. `release-identity/result-real.json` is the current `0.3.1` pass: tag `v0.3.1` at `23368e8`, merged at `04e3d98`, CLI `8667691f…`, `release.json` recorded. See `../RELEASE-0.3.0.md` and `../RELEASE-0.3.1.md`.

## Run

```sh
# Claim-change control
VOUCH_REPO_ROOT="$PWD" \
VOUCH_FIXTURE="$PWD/docs/self-hosting/claims/claim-change-control/fixtures/good.json" \
node docs/self-hosting/claims/claim-change-control/check.mjs

# Release identity
VOUCH_REPO_ROOT="$PWD" \
VOUCH_FIXTURE="$PWD/docs/self-hosting/claims/release-identity/fixtures/good.json" \
node docs/self-hosting/claims/release-identity/check.mjs

# Check errors
VOUCH_REPO_ROOT="$PWD" \
VOUCH_FIXTURE="$PWD/docs/self-hosting/claims/check-errors/fixtures/good.json" \
node docs/self-hosting/claims/check-errors/check.mjs

# Reproducibility
VOUCH_REPO_ROOT="$PWD" \
VOUCH_FIXTURE="$PWD/docs/self-hosting/claims/reproducibility/fixtures/good.json" \
node docs/self-hosting/claims/reproducibility/check.mjs
```

Replace `good.json` with `bad.json` to verify the calibration failure path.

## Promotion

The promotion branch `self-hosting/promote-v0-clean-0.3.1` was merged locally at `04e3d98`, based on the `0.3.1` prerequisite `23368e8`. It adds the four checks and fixtures to `.vouch/**` (15 files, +992/−1) and selects them in `.vouch/change.yaml`. Before merge:

- `vouch validate`: 7 claims, 7 selected, 7 calibrations configured.
- `vouch claims check --selected`: lock current (7 claims).
- `vouch run --base HEAD`: **7/7 pass, 7/7 calibrated**, scope 0, budget 0/40 files.
- `vouch gate`: **pass**, no findings.
- `vouch review`: **PASS**, 7/7 pass, 7 calibrated.
- `vouch verify`: pass, pre-merge bundle `sha256:8439f47b…`; post-merge bundle `sha256:ec2f2ec9…`.

Against `23368e8`, `vouch run` reported 15 scope violations and `vouch gate` failed with 15 `SCOPE_VIOLATION` findings plus `CHANGE_FILE_CHANGED`. That was intentional: the trust-base PR changed protected paths and was approved by the owner outside the feature gate. See `../PROMOTION-PR-0.3.1.md` and `../../docs/approvals/TRUST-BASE-APPROVAL-PROCEDURE.md`.

The merge was a local fast-forward using the recorded bootstrap exception; it is not pushed. No `.vouch/**` change is merged without owner approval.

## Limits

- `CLAIM-CHANGE-CONTROL` is an integration test against `bench/sandbox`; it does not protect workflows or a compromised runner. `require_label` is unsupported: `0.3.1` removes it and `vouch validate` rejects it. Approval is external to the gate.
- `RELEASE-IDENTITY` checks declared identities and a `release.json` record; it does not prove npm provenance or Marketplace alignment.
- `CHECK-ERRORS` is an integration test against the built CLI; process-tree cleanup on timeout remains a separate reliability item.
- `REPRODUCIBILITY` compares substantive evidence, not byte-identical bundles; a fresh `bundle_id` is expected to change.

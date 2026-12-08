# Approval record — self-workflow expected base

**Status:** approved and merged.

**Approver:** Octavio Rodriguez Paseyro (`OctavioRodriguezPaseyro <octavio.rod.1995@gmail.com>`)

**Approval date:** 2026-12-08, before the merge.

**Approval:** owner approved the one-time trust-base exception for PR #21.

The owner approval was given in the working session before the merge. This record
was committed after the merge so it could include the exact merge commit and the
post-merge result. It does not retroactively change the approved head.

## Trust-base change

| Item              | Value                                                                                                              |
| ----------------- | ------------------------------------------------------------------------------------------------------------------ |
| PR                | [#21](https://github.com/OctavioRodriguezPaseyro/vouch-gate/pull/21)                                               |
| Branch            | `fix/self-workflow-expect-base`                                                                                    |
| Approved head     | `dde1af50b01d8a6a4e3ca5ee674e632a88b82b99`                                                                         |
| Review base       | `556c73af538cb568cc81e714b326453687e45f98`                                                                         |
| Merge commit      | `2148ff4ba4058d4d49329f5212e91ff9cf7a53ba`                                                                         |
| Files             | `.github/workflows/vouch.yml` only                                                                                 |
| Diff              | 18 insertions, 2 deletions: resolve `git merge-base` and use it in `run` and `gate`                                |
| Expected red gate | `SCOPE_VIOLATION: .github/workflows/vouch.yml: matches a denied path`; gate exit `1`                               |
| Red-gate evidence | [run 47973964317](https://github.com/OctavioRodriguezPaseyro/vouch-gate/actions/runs/47973964317/job/147166670642) |
| Bypass            | One-time admin merge scoped to PR #21 and the approved head. No global ruleset change.                             |
| Conditions        | No force-push after approval; only the approved head; no other files; no tag or release.                           |
| Expiry            | Merge completed on 2026-12-08; exception closed.                                                                   |

The workflow is a protected path because Vouch cannot authorize a change to its
own CI enforcement. The gate therefore reported the expected `SCOPE_VIOLATION`
instead of a green result. The owner reviewed the exact diff and authorized the
one-time bypass.

`workflow_dispatch` has no `pull_request.base.sha`; in that event the workflow
falls back to the normal base auto-detection and does not pass `--expect-base`.

## Post-merge verification

Run on `main` at merge commit `2148ff4`:

| Command                               | Result | Evidence                                                                         |
| ------------------------------------- | ------ | -------------------------------------------------------------------------------- |
| `vouch validate`                      | `0`    | 7 claims, 7 calibration configured, 0 waivers                                    |
| `vouch run --base HEAD`               | `0`    | 7/7 pass, 7/7 calibrated, 0/40 files, 0/1500 lines                               |
| `vouch gate --allow-trivial-base`     | `0`    | pass with `WARN TRIVIAL_BASE`                                                    |
| `vouch review --out .vouch/REVIEW.md` | `0`    | review written                                                                   |
| `vouch verify`                        | `0`    | bundle `sha256:2c6f9c1b65a108468d0da91b0b4f5b5c9bbde077f3789e8af22252330a58b091` |

The `TRIVIAL_BASE` warning is expected: this self-check ran with `base == HEAD`
on the merged commit. It is not deploy evidence and was not attested.

## Remaining risk

This exception changes CI base selection only. It does not change H1: bundles
remain hash-only and unsigned, and provenance still depends on trusted CI.

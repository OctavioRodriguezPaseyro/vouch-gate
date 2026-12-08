# Approval record — strict configuration keys

**Status:** approved and merged.

**Approver:** Octavio Rodriguez Paseyro (`OctavioRodriguezPaseyro <octavio.rod.1995@gmail.com>`)

**Approval date:** 2026-12-08, before the merge.

**Approval:** owner approved the pending remediation batch, including this
trust-base update to the internal checks, in the session before the merge. This
record was committed after the merge so it could include the merge commit and
post-merge result.

## Trust-base change

| Item              | Value                                                                                                              |
| ----------------- | ------------------------------------------------------------------------------------------------------------------ |
| PR                | [#26](https://github.com/OctavioRodriguezPaseyro/vouch-gate/pull/26)                                               |
| Branch            | `fix/strict-config-keys`                                                                                           |
| Approved head     | `2228aac62bcf682bf838ebcf1654dd8f28c9cff5`                                                                         |
| Review base       | `29a51f7ea79661fd0b2f5da5fe297fb3c9c8406d`                                                                         |
| Merge commit      | `40b5470f1306ed4a9beffb9ee7229e6b2daa9842`                                                                         |
| Trust-base files  | `.vouch/checks/lib/meta.mjs`, `.vouch/checks/check-errors.mjs`, `.vouch/checks/reproducibility.mjs`                |
| Other files       | Schema validators, tests, docs, and changelog                                                                      |
| Expected red gate | `SCOPE_VIOLATION` for the three `.vouch/checks/**` files; gate exit `1`                                            |
| Red-gate evidence | [run 47981723103](https://github.com/OctavioRodriguezPaseyro/vouch-gate/actions/runs/47981723103/job/147192366658) |
| Bypass            | One-time admin merge scoped to PR #26 and the approved head. No global ruleset change.                             |
| Conditions        | No force-push after approval; only the approved head; no other files; no tag or release.                           |
| Expiry            | Merge completed on 2026-12-08; exception closed.                                                                   |

## Why the trust base changed

The strict schema rejects unknown keys and requires `severity`, `owner`,
`always_run`, and a source hash. Three internal checks generate temporary
repositories whose claim fixtures relied on the old implicit `always_run`
default. They now emit `always_run: false`, so the new schema and the checks
agree. No claim statement, check assertion, fixture, policy, or scope was
weakened.

## Post-merge verification

Run on `main` at merge commit `40b5470`:

| Command                               | Result | Evidence                                                                         |
| ------------------------------------- | ------ | -------------------------------------------------------------------------------- |
| `vouch validate`                      | `0`    | 7 claims, 7 calibration configured, 0 waivers                                    |
| `vouch run --base HEAD`               | `0`    | 7/7 pass, 7/7 calibrated, 0/40 files, 0/1500 lines                               |
| `vouch gate --allow-trivial-base`     | `0`    | pass with `WARN TRIVIAL_BASE`                                                    |
| `vouch review --out .vouch/REVIEW.md` | `0`    | review written                                                                   |
| `vouch verify`                        | `0`    | bundle `sha256:da4196ca4bf681b0739acfd1fdb8f7207270f3a4e488d60ad54e62a41db42678` |

The `TRIVIAL_BASE` warning is expected for this self-check; it is not deploy
evidence and was not attested.

## Remaining risk

This change makes configuration typos fail closed. It does not change H1:
bundles remain hash-only and unsigned, and provenance still depends on trusted CI.

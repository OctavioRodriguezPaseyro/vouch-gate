# Approval record — release and supply-chain hardening

**Status:** approved and merged.

**Approver:** Octavio Rodriguez Paseyro (`OctavioRodriguezPaseyro <octavio.rod.1995@gmail.com>`)

**Approval date:** 2026-12-08, before the merge.

**Approval:** owner approved the pending remediation batch, including the
trust-base workflow updates, in the session before the merge. This record was
committed after the merge so it could include the merge commit and post-merge
result.

## Trust-base change

| Item              | Value                                                                                                              |
| ----------------- | ------------------------------------------------------------------------------------------------------------------ |
| PR                | [#29](https://github.com/OctavioRodriguezPaseyro/vouch-gate/pull/29)                                               |
| Branch            | `fix/release-supply-chain`                                                                                         |
| Approved head     | `e758edd`                                                                                                          |
| Review base       | `c7b7eb9f548021c9b63a983410c91c0e43c9522e`                                                                         |
| Merge commit      | `fd18f157f6a07c1debca1572ae08a64d37a71552`                                                                         |
| Trust-base files  | `.github/workflows/ci.yml`, `deprecate.yml`, `release-identity.yml`, `release.yml`, `vouch.yml`                    |
| Other files       | `.github/dependabot.yml`, `.github/CODEOWNERS`, `action.yml`, `src/commands/init.ts`, docs, tests                  |
| Expected red gate | `SCOPE_VIOLATION` for the five workflow files; gate exit `1`                                                       |
| Red-gate evidence | [run 47983517975](https://github.com/OctavioRodriguezPaseyro/vouch-gate/actions/runs/47983517975/job/147198258687) |
| Bypass            | One-time admin merge scoped to PR #29 and the approved head. No global ruleset change.                             |
| Conditions        | No force-push after approval; only the approved head; no other files; no tag or release.                           |
| Expiry            | Merge completed on 2026-12-08; exception closed.                                                                   |

## Why the trust base changed

GitHub Actions were referenced by mutable tags (`@v4`). They are now pinned by
commit SHA, with Dependabot configured for `github-actions` and `npm`. The
release workflow requires an explicit tag, verifies it against `package.json`,
and runs `release:check` before CI, smoke, and `npm publish`. The tag-push
identity workflow also verifies the tag. The composite action and the generated
workflow template use the same pins.

No claim statement, check assertion, fixture, policy, scope, or branch-protection
setting was weakened.

## Post-merge verification

Run on `main` at merge commit `fd18f15`:

| Command                               | Result | Evidence                                                                         |
| ------------------------------------- | ------ | -------------------------------------------------------------------------------- |
| `vouch validate`                      | `0`    | 7 claims, 7 calibration configured, 0 waivers                                    |
| `vouch run --base HEAD`               | `0`    | 7/7 pass, 7/7 calibrated, 0/40 files, 0/1500 lines                               |
| `vouch gate --allow-trivial-base`     | `0`    | pass with `WARN TRIVIAL_BASE`                                                    |
| `vouch review --out .vouch/REVIEW.md` | `0`    | review written                                                                   |
| `vouch verify`                        | `0`    | bundle `sha256:bc705c9c2d350db6bc1afdd45c2711f5531a256f17d24a8f9a1c1a982944e594` |

The `TRIVIAL_BASE` warning is expected for this self-check; it is not deploy
evidence and was not attested.

## Remaining risk

This change hardens CI and release inputs. It does not change H1: bundles remain
hash-only and unsigned, and provenance still depends on trusted CI.

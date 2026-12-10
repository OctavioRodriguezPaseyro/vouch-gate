# Approval record — trusted self-gate release resolution

**Status:** approved and merged.

**Approver:** Octavio Rodriguez Paseyro (`OctavioRodriguezPaseyro <octavio.rod.1995@gmail.com>`)

**Approval date:** 2026-12-09, before the merge.

**Approval:** owner approved the one-time trust-base exception for PR #101 in the
working session before the merge. This record was committed after the merge so
it could include the exact merge commit and post-merge results. It does not
retroactively change the approved head.

## Trust-base change

| Item              | Value                                                                                                              |
| ----------------- | ------------------------------------------------------------------------------------------------------------------ |
| PR                | [#101](https://github.com/OctavioRodriguezPaseyro/vouch-gate/pull/101)                                             |
| Branch            | `chore/trusted-self-gate`                                                                                          |
| Approved head     | `372cf91e5a0be7ae76c9e98d5567c6193bb7cdb4`                                                                         |
| Review base       | `b34e94c4838c1cb2b5e3221420f6fe83856f20e2`                                                                         |
| Merge commit      | `2c2c794a6e0037a84bcbe277f7d1832ff3e36226`                                                                         |
| Trust-base files  | `.github/workflows/vouch.yml`, `.github/workflows/release.yml`, `.github/workflows/deprecate.yml`                  |
| Other files       | `docs/trust-boundary.md`, `docs/release-consistency.md`                                                            |
| Diff              | 5 files, 133 insertions, 17 deletions                                                                              |
| Expected red gate | `SCOPE_VIOLATION` for the three workflow files; gate exit `1`                                                      |
| Red-gate evidence | [run 48426320932](https://github.com/OctavioRodriguezPaseyro/vouch-gate/actions/runs/48426320932/job/148740780756) |
| Bypass            | One-time admin merge scoped to PR #101 and the approved head. No global ruleset change.                            |
| Conditions        | No force-push after approval; only the approved head; no tag or release; auto-resolution verified before merge.    |
| Expiry            | Merge completed on 2026-12-09; exception closed.                                                                   |

The workflow is a protected path because Vouch cannot authorize a change to its
own CI enforcement. The gate therefore reported the expected `SCOPE_VIOLATION`
instead of a green result. The owner reviewed the exact diff and authorized the
one-time bypass.

## What changed

- The self-gate installs the latest stable release tag reachable from the PR
  base. It reads `release.json` at that tag and verifies the npm tarball, the
  installed `dist/cli.js`, and the `dist/` tree SHA-256 before running
  `validate`, `run`, `gate`, and `review`. It no longer builds and executes the
  PR `dist` as the evaluator.
- `release.yml` and `deprecate.yml` pass workflow inputs through environment
  variables instead of direct shell interpolation.
- The trust boundary and release consistency docs describe the new trust anchor
  and its limits.

The self-checks still run the PR build. The published CLI is the evaluator, not
a sandbox for the checks.

## Identity used for verification

| Item                   | Value                                                              |
| ---------------------- | ------------------------------------------------------------------ |
| Published version      | `0.13.7`                                                           |
| Tag                    | `v0.13.7` (annotated)                                              |
| Source commit          | `027200a857e15a0cf8f9f2747da8bfe2223d7c1a`                         |
| Tag object             | `8eb81c09d415f4dc289b00ec5a5968657066e391`                         |
| CLI SHA-256            | `7e30f68a03eade43c882fbbbcd0dfab4bc485445450f21bf87b3165f6ed5a949` |
| `dist/` tree SHA-256   | `3758b125576e9718d7c784074421c5a1898ef3e222063adddf943434d8753fcc` |
| Tarball SHA-256        | `ecb28cd9b345074eee96ac2f08d0d98066cb47750b6834f78502fadbb534a1cf` |
| `release.json` SHA-256 | `473d1bbcc155aa81cd9adb71032b0c911499615947d7e7d15969ba7dce68f18f` |

The self-gate resolved and installed `0.13.7` from the release tag, verified the
tarball and installed CLI hashes, and then reported only the expected scope
findings.

## Post-merge verification

Run on `main` at merge commit `2c2c794` with the verified `0.13.7` CLI:

| Command                               | Result | Evidence                                                                           |
| ------------------------------------- | ------ | ---------------------------------------------------------------------------------- |
| `vouch validate`                      | `0`    | 7 claims, 7 calibration configured, 0 waivers                                      |
| `vouch run --post-merge`              | `0`    | 7/7 pass, 7/7 calibrated, 5/40 files, 150/1500 lines, 3 scope violations           |
| `vouch gate --post-merge`             | `1`    | only the expected `SCOPE_VIOLATION` on the three workflow files; `UNSIGNED_BUNDLE` |
| `vouch review --out .vouch/REVIEW.md` | `0`    | review written                                                                     |
| `vouch verify`                        | `0`    | bundle `sha256:61d0273bc5d5b3a0a7365550042eaa51b4b6cf9884f986f29dc9f745b8b3bbee`   |

The post-merge gate is intentionally red because the merge itself changes the
workflows; this is the trust-base exception, not a claim failure.

A second self-check used the merged commit as its own base:

| Command                               | Result | Evidence                                                                         |
| ------------------------------------- | ------ | -------------------------------------------------------------------------------- |
| `vouch run --base HEAD`               | `0`    | 7/7 pass, 7/7 calibrated, 0/40 files, 0/1500 lines                               |
| `vouch gate --allow-trivial-base`     | `0`    | pass with `WARN TRIVIAL_BASE` and `WARN UNSIGNED_BUNDLE`                         |
| `vouch review --out .vouch/REVIEW.md` | `0`    | review written                                                                   |
| `vouch verify`                        | `0`    | bundle `sha256:c764a2588a44bb7d27b89cbbc02ef132ee9ded2fa1a9fc335a7c6af6210005eb` |

The `TRIVIAL_BASE` warning is expected: this self-check ran with `base == HEAD`
on the merged commit. It is not deploy evidence and was not attested.

## Post-approval finding (2026-12-10 UTC)

The self-gate still runs `npm ci` and `npm run build` in the same job before
the verified CLI. A `preinstall` script can write `BASH_ENV` to `GITHUB_ENV`
and make later `run:` steps exit 0 before executing. This was reproduced
end-to-end in
[#103](https://github.com/OctavioRodriguezPaseyro/vouch-gate/issues/103). The
artifact identity and the approved diff are unchanged, but the self-gate does
not yet guarantee that its execution environment is isolated from PR code. The
fix is a separate trust-base change that separates the gate job from PR code.

## Remaining risk

- The `pull_request` workflow definition is still taken from the PR. This change
  anchors the evaluator to a verified release tag; it does not make the workflow
  file PR-immutable. A `workflow_run` or external protected workflow is the
  stronger follow-up and is a separate change.
- The self-gate now adopts a new stable release tag automatically. Protecting
  tag creation and npm publishing is the trust anchor; a bad release affects the
  next PR run.
- Bundles remain hash-only unless signed; `WARN UNSIGNED_BUNDLE` is not a pass
  for provenance. H1 signing remains #72, and signing in `vouch check` is
  deferred until a trusted CI use case appears.
- CMD execution on real Windows remains unverified; the parser and gate
  fail-closed path are covered. This record does not claim Windows execution.

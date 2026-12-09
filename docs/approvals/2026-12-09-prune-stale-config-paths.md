# Approval record — prune stale config paths

**Status:** approved and merged.

**Approver:** Octavio Rodriguez Paseyro (`OctavioRodriguezPaseyro <octavio.rod.1995@gmail.com>`)

**Approval date:** 2026-12-09, before the merge.

**Approval:** owner approved the one-time trust-base cleanup that removes
`tsup.config.ts` and `eslint.config.js` from the repository scope and
`/eslint.config.js` from CODEOWNERS. The approval was given in the session
before the merge after reviewing the full two-file diff, the expected red gate,
the ordinary checks, and the CLI identity.

## Trust-base change

| Item              | Value                                                                                                              |
| ----------------- | ------------------------------------------------------------------------------------------------------------------ |
| PR                | [#69](https://github.com/OctavioRodriguezPaseyro/vouch-gate/pull/69)                                               |
| Branch            | `chore/prune-stale-config-paths`                                                                                   |
| Approved head     | `8bd16721cc77600ccc58be418f8567eb0b915bc0`                                                                         |
| Review base       | `8b49d2fbc6256d42b87c3787e3a8823d68d73b9b`                                                                         |
| Merge commit      | `e0af971e732f65a27dbd1ccbd93b80096193c47b`                                                                         |
| Trust-base file   | `.vouch/change.yaml`: remove `tsup.config.ts` and `eslint.config.js` from `scope.allow`                            |
| Other file        | `.github/CODEOWNERS`: remove the nonexistent `/eslint.config.js` entry                                             |
| Expected red gate | `SCOPE_VIOLATION` and `CHANGE_FILE_CHANGED` for `.vouch/change.yaml`; gate exit `1`                                |
| Red-gate evidence | [run 48318835540](https://github.com/OctavioRodriguezPaseyro/vouch-gate/actions/runs/48318835540/job/148355482622) |
| Bypass            | One-time admin merge scoped to PR #69 and the approved head. No global ruleset change.                             |
| Conditions        | No claim, check, fixture, or policy change; no other trust-base change; no Marketplace.                            |

The removed paths never existed in the repository: the build uses
`tsconfig.build.json`, and there is no tsup config or ESLint config. Removing
them makes the scope and CODEOWNERS match the tree. It does not widen
`.vouch/**` and does not weaken any claim, policy, check, or fixture.

## Ordinary checks on the candidate

Run at head `8bd1672` with CLI `0.12.3` (`dist/cli.js` SHA-256
`99c6085d4aacf65a779ea487549eb26ff4e4663a967d17a531ba629ef9cdc08b`):

| Command                               | Result | Summary                                                      |
| ------------------------------------- | ------ | ------------------------------------------------------------ |
| `npm run ci`                          | `0`    | 306 tests; format, typecheck, schema, build, mutation checks |
| `npm run smoke`                       | `0`    | pass                                                         |
| `vouch validate`                      | `0`    | 7 claims, 7 selected, 7 calibration configured, 0 waivers    |
| `vouch claims check --selected`       | `0`    | claims lock current (7 claims)                               |
| `vouch run --base HEAD`               | `0`    | 7/7 pass, 7/7 calibrated                                     |
| `vouch gate --allow-trivial-base`     | `0`    | local self-validation; `TRIVIAL_BASE` warning                |
| `vouch review --out .vouch/REVIEW.md` | `0`    | review written                                               |
| `vouch verify`                        | `0`    | bundle `sha256:5c43e385…`, commit `8bd1672`                  |

## Expected red gate

Against review base `8b49d2f`, `vouch gate --expect-base` returned `1` with:

- `BLOCKER SCOPE_VIOLATION: .vouch/change.yaml: matches a denied path`
- `BLOCKER CHANGE_FILE_CHANGED: the human-owned .vouch/change.yaml changed`

Both are the expected trust-base findings. This record does not claim a green
gate for the trust-base PR.

## Post-merge verification

Run on `main` at merge commit `e0af971`:

| Command                               | Result | Evidence                                                      |
| ------------------------------------- | ------ | ------------------------------------------------------------- |
| `vouch validate`                      | `0`    | 7 claims, 7 selected, 0 waivers                               |
| `vouch run --post-merge`              | `0`    | 7/7 pass, 7/7 calibrated; 1 scope violation on the trust base |
| `vouch gate --post-merge`             | `1`    | only the expected `SCOPE_VIOLATION` and `CHANGE_FILE_CHANGED` |
| `vouch review --out .vouch/REVIEW.md` | `0`    | review written                                                |
| `vouch verify`                        | `0`    | bundle `sha256:13dfeea6…`, commit `e0af971`                   |

The post-merge gate is intentionally red because the merge itself changes the
repository scope; this is the trust-base exception, not a claim failure.
`vouch run` exits `0` and every claim passes. The next ordinary PR starts from
the new baseline and is green.

## Known limits

H1 (bundle signing/provenance) remains issue #40. The Presencia pilot remains at
6/30, all `author_adjudicated`, and pinned to `0.11.2`; this change is not pilot
evidence. Marketplace remains deferred.

# Release 0.12.3 — one-shot check for agents

**Published:** 2026-12-09
**Tag:** `v0.12.3`
**Source commit:** `9ed38ba4ac7ab1af17a5d329aa775111d8e2936f`
**Tag object:** `deadf9a00703007cf27e5f1cbd44a312cbe9ad1e`

## Identity

| Element                | Value                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------- |
| `package.json`         | `0.12.3`                                                                                          |
| `src/version.ts`       | `0.12.3`                                                                                          |
| `action.yml`           | default `0.12.3`                                                                                  |
| CLI SHA-256            | `99c6085d4aacf65a779ea487549eb26ff4e4663a967d17a531ba629ef9cdc08b`                                |
| `dist/` tree SHA-256   | `f27515f8f7df12edb8b5535368e783dd78d4c2396fdc51b12474786cb617937c`                                |
| `action.yml` SHA-256   | `cc0fb3d2c1255a261797e3a76f924ea35362a7bffa8031ddf49bb4b7ddf0aecd`                                |
| `release.json` SHA-256 | `8ad883d85c4c11cd8ea1f6148c4b8446b82727b71bdf92e2be4d6d2fdaabd8de`                                |
| npm tarball SHA-256    | `65cd34ec271297ed5fef462621c2694f4857067ac3d45c80d31b28c9fa090df9`                                |
| npm shasum             | `bcef34341b6b2b7c0ba15ee46ff21d10a4e6a4eb`                                                        |
| npm integrity          | `sha512-5Ob7kL2y9+6UiwbTawzh8DisaTh4dgyPh1++itBMVG0M/wVhMbNnzRAgHtRh4kDaj7l+aKRTQ7CtFkWX+0c3Yw==` |
| GitHub release         | https://github.com/OctavioRodriguezPaseyro/vouch-gate/releases/tag/v0.12.3                        |
| Provenance             | https://registry.npmjs.org/-/npm/v1/attestations/vouch-gate@0.12.3                                |

The `dist/` tree hash is the SHA-256 of the sorted `sha256sum` listing of the
files under `dist/`.

## Verification

| Check                   | Result                                                    |
| ----------------------- | --------------------------------------------------------- |
| `npm run ci`            | pass; 304 tests, including `format:check` and `schema`    |
| `npm run smoke`         | pass                                                      |
| `npm run release:check` | pass                                                      |
| deterministic build     | two builds produced the same `dist/` and CLI hashes       |
| published tarball hash  | matches `release.json` (`65cd34ec…`)                      |
| published `dist/cli.js` | matches `release.json` (`99c6085d…`)                      |
| npm provenance          | SLSA provenance for `refs/tags/v0.12.3`, commit `9ed38ba` |
| `RELEASE-IDENTITY`      | pass at the tag commit (`9ed38ba`)                        |

## Included

- `vouch check`: run the selected claims and the gate in one step.
- `vouch check --json`: combined `{ bundle, gate }` output for agents, with the
  gate exit code.
- `docs/agent-native.md`: positioning against `sem`/`land`; Vouch is the
  policy/evidence layer for high-risk changes, not generic merge/CI.
- CHANGELOG correction: `vouch check` and the agent-native doc belong to
  0.12.3, not 0.12.1.

## Compatibility and limits

- Additive command; no claim, policy, or bundle schema change.
- H1 remains open: bundles are hash-only and unsigned. See issue #40.
- The Presencia pilot is at 6/30, all `author_adjudicated`. Notes for #223,
  #219, and #227 are trivial (`base == commit`); #225, #226, and #230 have no
  note. This release is not pilot evidence.
- Marketplace remains deferred.

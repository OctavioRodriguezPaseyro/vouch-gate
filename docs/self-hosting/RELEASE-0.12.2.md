# Release 0.12.2 — release-path robustness

**Published:** 2026-12-08
**Tag:** `v0.12.2`
**Source commit:** `a1209d76dd09de1980be444bc391973e00be79cd`
**Tag object:** `0026894fee871485e38cdc8d00c352ff944c21d6`

## Identity

| Element                | Value                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------- |
| `package.json`         | `0.12.2`                                                                                          |
| `src/version.ts`       | `0.12.2`                                                                                          |
| `action.yml`           | default `0.12.2`                                                                                  |
| CLI SHA-256            | `0367efb306e6e292fb86686ca954b6d51f8066bfd770551c889fc4d336c58f7c`                                |
| `dist/` tree SHA-256   | `a07fd2aa16b84610b3966a70613952491edfb07ee976ba16795f3bb6ce0b97d5`                                |
| `action.yml` SHA-256   | `600a4e74cf407925a7b2b8ab7458be654862955866f0094c148b478a0e3954d9`                                |
| `release.json` SHA-256 | `bc70fdfe0738c8292ba069fcc7b3671ee12e42b516b8191f8065730c38fac238`                                |
| npm tarball SHA-256    | `0298b12b1bc22cdf4f2dd50404d4d88810286be122a9d9f1cf517c3d0c13e64d`                                |
| npm shasum             | `d93f37bda9382aeec46b82a8ec463e506c92970c`                                                        |
| npm integrity          | `sha512-OVDMS0lKMpGjzkI52z8GRHrF62bB6Iz10OiP5Lodt9qwvt1G1tHTIsJesn9tmuo2Jnyck7wnEivEpOU15IgUzA==` |
| GitHub release         | https://github.com/OctavioRodriguezPaseyro/vouch-gate/releases/tag/v0.12.2                        |
| Provenance             | https://registry.npmjs.org/-/npm/v1/attestations/vouch-gate@0.12.2                                |

The `dist/` tree hash is the SHA-256 of the sorted `sha256sum` listing of the
files under `dist/`.

## Verification

| Check                   | Result                                                    |
| ----------------------- | --------------------------------------------------------- |
| `npm run ci`            | pass; 302 tests, now includes `format:check` and `schema` |
| `npm run smoke`         | pass                                                      |
| `npm run release:check` | pass                                                      |
| deterministic build     | two builds produced the same `dist/` and CLI hashes       |
| published tarball hash  | matches `release.json` (`0298b12b…`)                      |
| published `dist/cli.js` | matches `release.json` (`0367efb3…`)                      |
| npm provenance          | SLSA provenance for `refs/tags/v0.12.2`, commit `a1209d7` |
| `RELEASE-IDENTITY`      | pass at the tag commit (`a1209d7`)                        |

## Included

- Actions v7 and Prettier 3.10.2, which were on `main` after 0.12.1.
- Action and generated workflow fail closed when a non-empty `base` cannot be
  resolved to a merge-base; no silent expected-base bypass.
- `--post-merge` warns on a single-parent `HEAD`; docs distinguish merge/squash
  from fast-forward/rebase and document the explicit pre-merge base.
- Release CI runs `format:check` and `schema` through `npm run ci`.
- CHANGELOG correction: Actions v7/Prettier are attributed to 0.12.2, not
  0.12.1.

## Compatibility and limits

- No schema or gate-semantics change relative to 0.12.1.
- Existing 0.12.1 configurations and bundles remain valid.
- H1 remains open: bundles are hash-only and unsigned. See issue #40.
- The Presencia pilot remains at 2/30; #228/#140 should target 0.12.2 if they want
  the fail-closed Action and post-merge warning.
- Marketplace remains deferred.

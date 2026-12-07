# Release 0.10.1 — env defaults

**Published:** 2026-12-07  
**Tag:** `v0.10.1`  
**Source commit:** `07504fd7abedf7573c71ce1d7b43096260316dbc`  
**Tag object:** `342229e47af1edd84a4136a5b0bb147a60c00f04`

## Identity

| Element              | Value                                                                                             |
| -------------------- | ------------------------------------------------------------------------------------------------- |
| `package.json`       | `0.10.1`                                                                                          |
| `src/version.ts`     | `0.10.1`                                                                                          |
| `action.yml`         | default `0.10.1`                                                                                  |
| CLI SHA-256          | `f8b56edd16246df52bb1387fe517f53658403e425ccd134ec505bf49e103947f`                                |
| `dist/` tree SHA-256 | `61431cb8d2daecb27c969ed84016e05753552a3667db6dd2dda3973e3c9c6bab`                                |
| `action.yml` SHA     | `3cfdc0d5a53480cbadaacd55d6364639f8dd6d2edf8aea2be28c2248fe897e93`                                |
| npm tarball SHA-256  | `1478c6cf87294fa88399d88a90f7251f30d04f98a7fae47d57a61f82aef3361a`                                |
| npm shasum           | `b3335bebcf05c551e6cffc80ff27508e3c6be9e3`                                                        |
| npm integrity        | `sha512-Rpom5OHDazt2ymqyE/VAZa7ooro61bDH9w5YSN/j9fYhX4vEorQM9UrZ5JpWNEDtQKElJNnJ/DJZQX+KwdL8Eg==` |
| GitHub release       | https://github.com/OctavioRodriguezPaseyro/vouch-gate/releases/tag/v0.10.1                        |
| Provenance           | https://registry.npmjs.org/-/npm/v1/attestations/vouch-gate@0.10.1                                |

## Verification

| Check                    | Result                                                        |
| ------------------------ | ------------------------------------------------------------- |
| `npm run format:check`   | pass                                                          |
| `npm run ci`             | pass; 199 tests                                               |
| `npm run schema`         | pass; checked-in schemas unchanged                            |
| `npm run smoke`          | pass                                                          |
| deterministic build      | two builds produced the same `dist/` and tarball hashes       |
| published tarball hash   | matches `release.json` (`1478c6cf…`)                          |
| published `dist/cli.js`  | matches `release.json` (`f8b56edd…`)                          |
| `npm view` / `npx`       | `0.10.1`, latest, zero runtime dependencies                   |
| npm provenance           | registry signature and SLSA provenance verified               |
| provenance source/ref    | `OctavioRodriguezPaseyro/vouch-gate`, `refs/tags/v0.10.1`     |
| GitHub Actions release   | success, npm provenance published                             |
| published env default    | `${VOUCH_ABSENT:-fallback}` and inherited env passed the gate |
| `RELEASE-IDENTITY` check | pass at the tag commit (`07504fd`)                            |

## Changed

- Claim-level `env` supports `${NAME:-default}` for missing or empty parent
  variables.
- `${NAME}` without a fallback is unchanged when the variable is set; it still
  stays literal when missing.

## Limitations

- The fallback is literal; nested expansions are not evaluated.
- `vouch test` still supports Jest only.
- Flaky checks, per-task scopes, and git-notes attest/verify remain open.
- Marketplace remains deferred.

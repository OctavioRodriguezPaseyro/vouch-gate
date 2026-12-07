# Release 0.9.0 — mutant resilience and test precision

**Published:** 2026-12-07  
**Tag:** `v0.9.0`  
**Source commit:** `90ff657f7953ef6feca407aa700875efd1df78d7`  
**Tag object:** `bdb1c2651a27191d6c8c1567086a1595fde184cf`

## Identity

| Element              | Value                                                                                             |
| -------------------- | ------------------------------------------------------------------------------------------------- |
| `package.json`       | `0.9.0`                                                                                           |
| `src/version.ts`     | `0.9.0`                                                                                           |
| `action.yml`         | default `0.9.0`                                                                                   |
| CLI SHA-256          | `cc85392db38eb61fcbcc21f95a4b7e6070458a5f676b5f066c5ac0403aa112e4`                                |
| `dist/` tree SHA-256 | `bb45cf125a8ccb6181a12b099d74cf078f48e04a0d30d3021fe1e4b461986c8f`                                |
| `action.yml` SHA     | `f8e3055053d41ea64c39a080849ae2f73a9c139050e814f033acfeea51a76480`                                |
| npm tarball SHA-256  | `32fcb5b33ee98cfc9e271411ead126cc491a04487a259a8958100b4e00907793`                                |
| npm shasum           | `418259815f5660c42fb78330602704d0116f3386`                                                        |
| npm integrity        | `sha512-bnaonUUVcBZ6VVqw2QiCBWNmlnqZvr4Nqa7KOjQK/BFFZiEFT1RRCyX3JjoYSAjV2OP/ub7lMUaPzUkbT3Qkpg==` |
| GitHub release       | https://github.com/OctavioRodriguezPaseyro/vouch-gate/releases/tag/v0.9.0                         |
| Provenance           | https://registry.npmjs.org/-/npm/v1/attestations/vouch-gate@0.9.0                                 |

## Verification

| Check                             | Result                                                             |
| --------------------------------- | ------------------------------------------------------------------ |
| `npm run format:check`            | pass                                                               |
| `npm run ci`                      | pass; 192 tests                                                    |
| `npm run schema`                  | pass; checked-in schemas unchanged                                 |
| `npm run smoke`                   | pass                                                               |
| deterministic build               | two builds produced the same `dist/` and tarball hashes            |
| published tarball hash            | matches `release.json` (`32fcb5b3…`)                               |
| published `dist/cli.js`           | matches `release.json` (`cc85392d…`)                               |
| `npm view` / `npx`                | `0.9.0`, latest, zero runtime dependencies                         |
| npm provenance                    | registry signature and SLSA provenance verified                    |
| provenance source/ref             | `OctavioRodriguezPaseyro/vouch-gate`, `refs/tags/v0.9.0`           |
| GitHub Actions release            | success, npm provenance published                                  |
| published `vouch test`            | pass on a matching test; `NOT_ENOUGH_TESTS` on a zero-match filter |
| published mutant calibration      | 3-way merge with a comment inside the fix hunk stayed calibrated   |
| published `vouch mutants refresh` | current-context patch proposed for the `revert` case               |
| `RELEASE-IDENTITY` check          | pass at the tag commit (`90ff657`)                                 |

## Changed

- Mutant application retries with a three-way merge and resolves conflicts to
  the pre-fix side.
- `MUTANT_STALE` and `MUTANT_INVALID` are explicit calibration-case codes.
- `vouch mutants refresh` proposes a current-context patch for `revert` cases.
- `expect.failing` and check-result `failing` add exact failing-test matching.
- `vouch test --runner jest` enforces a minimum test count and emits failing
  names; `claims import --runner jest` generates it.
- `vouch init` writes `.prettierignore` runtime entries or warns.

## Limitations

- `vouch test` currently supports Jest only; other generated runner commands are
  unchanged.
- `vouch mutants refresh` only regenerates `revert` cases; a `patch` case must
  be updated manually.
- A three-way merge can still fail on binary or heavily rewritten files; that
  is `MUTANT_STALE`, not a silent pass.
- Mutant worktrees link only `node_modules`, `.venv`, and `venv`.
- Flaky checks, per-task scopes, and git-notes attest/verify remain open.
- Marketplace remains deferred.

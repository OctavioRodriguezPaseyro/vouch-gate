# Release 0.10.0 — clean three-way mutants and calibration env

**Published:** 2026-12-07  
**Tag:** `v0.10.0`  
**Source commit:** `78b6e9d7648822f0e85bf607b018efef79ecc00b`  
**Tag object:** `d6d46e3d7451672754940d98cac3dcc7a144655d`

## Identity

| Element              | Value                                                                                             |
| -------------------- | ------------------------------------------------------------------------------------------------- |
| `package.json`       | `0.10.0`                                                                                          |
| `src/version.ts`     | `0.10.0`                                                                                          |
| `action.yml`         | default `0.10.0`                                                                                  |
| CLI SHA-256          | `f8b56edd16246df52bb1387fe517f53658403e425ccd134ec505bf49e103947f`                                |
| `dist/` tree SHA-256 | `9efe9ebad4bd8cbfc0be0ae7e358fff6c1ae79e5cf158f0d4f85e3c3d9628189`                                |
| `action.yml` SHA     | `a58420ec0b70dc0bdd4e3babc7427f475de2cf04bd746cfd76dfbaec61963397`                                |
| npm tarball SHA-256  | `4c7fb2a94ba78e0a012a5194829a1131fa0694966fe244917da9480c40c6db21`                                |
| npm shasum           | `2df3caa0f9b383362785ac53c0b4fa14bd23166b`                                                        |
| npm integrity        | `sha512-TJJSmMs4u0iHI/pBsuDqf/KotpRdVo91VSXtxQjjrZ9nm9Gbs62PGMHt4jLLbkaT0zcA47jKjJk/hDwMBMCvZw==` |
| GitHub release       | https://github.com/OctavioRodriguezPaseyro/vouch-gate/releases/tag/v0.10.0                        |
| Provenance           | https://registry.npmjs.org/-/npm/v1/attestations/vouch-gate@0.10.0                                |

## Verification

| Check                      | Result                                                           |
| -------------------------- | ---------------------------------------------------------------- |
| `npm run format:check`     | pass                                                             |
| `npm run ci`               | pass; 199 tests                                                  |
| `npm run schema`           | pass; checked-in schemas unchanged                               |
| `npm run smoke`            | pass                                                             |
| deterministic build        | two builds produced the same `dist/` and tarball hashes          |
| published tarball hash     | matches `release.json` (`4c7fb2a9…`)                             |
| published `dist/cli.js`    | matches `release.json` (`f8b56edd…`)                             |
| `npm view` / `npx`         | `0.10.0`, latest, zero runtime dependencies                      |
| npm provenance             | registry signature and SLSA provenance verified                  |
| provenance source/ref      | `OctavioRodriguezPaseyro/vouch-gate`, `refs/tags/v0.10.0`        |
| GitHub Actions release     | success, npm provenance published                                |
| published clean 3-way case | comment inside fix hunk calibrated; gate pass; no `MUTANT_STALE` |
| published Jest ESM env     | `--env NODE_OPTIONS=--experimental-vm-modules` passed            |
| `RELEASE-IDENTITY` check   | pass at the tag commit (`78b6e9d`)                               |

## Changed

- A clean three-way apply (`git apply -3` exit 0, no conflict markers) is
  accepted instead of reported as `MUTANT_STALE`.
- `expect.allow_extra` tolerates unrelated extra failing tests while requiring
  the listed ones.
- Jest `fullName` spaces and `>` separators are normalized for matching.
- Claims can declare `env`; `${NAME}` expands from the parent process.
- `vouch test` accepts repeatable `--env KEY=VALUE`.

## Limitations

- `expect.allow_extra` still requires every listed test to fail; it only relaxes
  extra failures.
- Missing `${NAME}` references stay literal and are visible in the check.
- `vouch test` still supports Jest only.
- `vouch mutants refresh` only regenerates `revert` cases.
- Flaky checks, per-task scopes, and git-notes attest/verify remain open.
- Marketplace remains deferred.

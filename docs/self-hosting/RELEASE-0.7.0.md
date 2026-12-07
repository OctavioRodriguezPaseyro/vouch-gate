# Release 0.7.0 — separate test budget

**Published:** 2026-12-06  
**Tag:** `v0.7.0`  
**Source commit:** `222ce9589c9bf09f47c751cc5a8c453079ca9d27`  
**Tag object:** `4bd903f03aa9682c98603b0fcc9dea8aa1669e28`

## Identity

| Element              | Value                                                                                             |
| -------------------- | ------------------------------------------------------------------------------------------------- |
| `package.json`       | `0.7.0`                                                                                           |
| `src/version.ts`     | `0.7.0`                                                                                           |
| `action.yml`         | default `0.7.0`                                                                                   |
| CLI SHA-256          | `b79474bf97673dc97eb858cf3c819409aa0255ed0a1dd6aa9163f130ae413ace`                                |
| `dist/` tree SHA-256 | `b13067bcaac418b645d8476c2feabbd043410d206f0e683910efcb7cf7e659b1`                                |
| `action.yml` SHA     | `b69193a6fd2d637f50cacc0a1a3bcabeabdb61cb0775b0cdd5779d7feb74d2c5`                                |
| npm tarball SHA-256  | `3c0ab2438f1821fcf3405772221326fddd20c95ac1627f8c583f8c273232630a`                                |
| npm shasum           | `8d74c1aed9b42f466ee3f81de2849ef2e12d10c4`                                                        |
| npm integrity        | `sha512-/K0NpRjknQutDpPBwX4n1GYwN1PEpnnhOc9BzZXBWsd9UMqirOnNwbec6GFzbJmNkYNl+2vvLT3s+Kd5y2pZmw==` |
| GitHub release       | https://github.com/OctavioRodriguezPaseyro/vouch-gate/releases/tag/v0.7.0                         |
| Provenance           | https://registry.npmjs.org/-/npm/v1/attestations/vouch-gate@0.7.0                                 |

The separate `dist/` and tarball hashes were added because `dist/cli.js` is the
launcher and its bytes do not change when only feature modules change.

## Verification

| Check                         | Result                                                         |
| ----------------------------- | -------------------------------------------------------------- |
| `npm run format:check`        | pass                                                           |
| `npm run ci`                  | pass; 171 tests                                                |
| `npm run schema`              | pass; checked-in schemas unchanged                             |
| `npm run smoke`               | pass                                                           |
| deterministic build           | two builds produced the same `dist/` and tarball hashes        |
| published tarball hash        | matches `release.json` (`3c0ab243…`)                           |
| published `dist/cli.js`       | matches `release.json` (`b79474bf…`)                           |
| `npm view` / `npx`            | `0.7.0`, latest, zero runtime dependencies                     |
| npm provenance                | registry signature and SLSA provenance verified                |
| provenance source/ref         | `OctavioRodriguezPaseyro/vouch-gate`, `refs/tags/v0.7.0`       |
| GitHub Actions release        | success, npm provenance published                              |
| published CLI e2e             | code 1/1 files, 1/10 lines; tests 1/1 files, 4/100 lines; pass |
| published test-budget failure | `TEST_BUDGET_EXCEEDED` with tests 1/1 files, 4/2 lines         |
| `RELEASE-IDENTITY` check      | pass at the tag commit (`222ce95`)                             |

## Changed

- Added `limits.tests` with `include`, `max_files`, and `max_changed_lines`.
- Non-excluded files matching `tests.include` count only toward the test
  budget; every other file counts toward the code budget.
- Test files remain in scope and visible in the review.
- Evidence records `budget.tests`; the gate reports `TEST_BUDGET_EXCEEDED`
  separately from `BUDGET_EXCEEDED`.
- `release.json` now records `dist_sha256` and `tarball_sha256`.

## Limitations

- Test classification is explicit and policy-owned. Test files that do not
  match `tests.include` count against the code budget.
- `limits.tests` is optional; without it, behavior is unchanged.
- Flaky checks are detected by calibration but not retried or quarantined.
- Git-notes attest/verify, per-task change scopes, and per-claim calibration
  remain open.
- Marketplace remains deferred.

# Release 0.8.0 — test-backed calibration with code mutants

**Published:** 2026-12-07  
**Tag:** `v0.8.0`  
**Source commit:** `5543ddd5e78bbb7e70c40601d542aa2d6c776cef`  
**Tag object:** `673478062b578fa4661b56bce2da9061b3cb4fda`

## Identity

| Element              | Value                                                                                             |
| -------------------- | ------------------------------------------------------------------------------------------------- |
| `package.json`       | `0.8.0`                                                                                           |
| `src/version.ts`     | `0.8.0`                                                                                           |
| `action.yml`         | default `0.8.0`                                                                                   |
| CLI SHA-256          | `b79474bf97673dc97eb858cf3c819409aa0255ed0a1dd6aa9163f130ae413ace`                                |
| `dist/` tree SHA-256 | `28527f445fa0d12624226005d57d81167888b22cad141fada16477c2041b0c2d`                                |
| `action.yml` SHA     | `10a91006c351f789c09211ed247b1ea4465659bada32d5000a4cd26814af4e29`                                |
| npm tarball SHA-256  | `555b5f390a8ca9fd3ae3c5d8c6472b773fcb85dd6183f42fcac7b50dffa10e3d`                                |
| npm shasum           | `c59d67e64f83b4ab03d7a35138df7cf897251986`                                                        |
| npm integrity        | `sha512-Xm+7Rhpk77iKQKMmjNNp8oR8s/QyhNZ0VUBw/6ZHAR3n7hkyNcm91RX40N6vO0AEXRzPaMDkUcZ3VPiMHJd1yA==` |
| GitHub release       | https://github.com/OctavioRodriguezPaseyro/vouch-gate/releases/tag/v0.8.0                         |
| Provenance           | https://registry.npmjs.org/-/npm/v1/attestations/vouch-gate@0.8.0                                 |

## Verification

| Check                           | Result                                                         |
| ------------------------------- | -------------------------------------------------------------- |
| `npm run format:check`          | pass                                                           |
| `npm run ci`                    | pass; 178 tests                                                |
| `npm run schema`                | pass; checked-in schemas unchanged                             |
| `npm run smoke`                 | pass                                                           |
| deterministic build             | two builds produced the same `dist/` and tarball hashes        |
| published tarball hash          | matches `release.json` (`555b5f39…`)                           |
| published `dist/cli.js`         | matches `release.json` (`b79474bf…`)                           |
| `npm view` / `npx`              | `0.8.0`, latest, zero runtime dependencies                     |
| npm provenance                  | registry signature and SLSA provenance verified                |
| provenance source/ref           | `OctavioRodriguezPaseyro/vouch-gate`, `refs/tags/v0.8.0`       |
| GitHub Actions release          | success, npm provenance published                              |
| published revert e2e            | no `good` fixture; normal run pass; mutant run fail; gate pass |
| main worktree after calibration | unchanged (`lib/value.mjs` still the fixed code)               |
| `RELEASE-IDENTITY` check        | pass at the tag commit (`5543ddd`)                             |

## Changed

- `calibration.good` is optional when a mutant case provides the baseline.
- `calibration.cases[].mutant` supports `revert`/`paths` and trusted
  `.vouch/mutants/*.patch`.
- Mutant cases run in a temporary `git worktree` and link common dependency
  directories.
- `VOUCH_MODE=calibration_mutant` and `VOUCH_MUTANT` are exposed to checks.
- Evidence records `kind`, `mutant`, and `mutant_hash` for calibration cases.
- A changed mutant patch fails the gate with `STALE_MUTANT`.
- `.vouch/mutants/**` is protected trust-base.

## Limitations

- `revert` undoes the referenced commit; the commit must be an ancestor of the
  evidence commit.
- Mutant worktrees are clean checkouts. Ignored local files other than
  `node_modules`, `.venv`, and `venv` are not copied.
- A test that passes on the mutant produces `uncalibrated`; it never becomes
  evidence for the claim.
- Flaky checks are detected by calibration but not retried or quarantined.
- Per-task change scopes and git-notes attest/verify remain open.
- Marketplace remains deferred.

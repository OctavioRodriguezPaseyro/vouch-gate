# Release 0.6.0 — adoption and maintenance

**Published:** 2026-12-06  
**Tag:** `v0.6.0`  
**Source commit:** `437c2c06d681e75e06cb06a61521c031e3bd2071`  
**Tag object:** `e981348a6f030b97086e68b0641ec693f62bd094`

## Identity

| Element             | Value                                                                                             |
| ------------------- | ------------------------------------------------------------------------------------------------- |
| `package.json`      | `0.6.0`                                                                                           |
| `src/version.ts`    | `0.6.0`                                                                                           |
| `action.yml`        | default `0.6.0`                                                                                   |
| CLI SHA-256         | `b79474bf97673dc97eb858cf3c819409aa0255ed0a1dd6aa9163f130ae413ace`                                |
| `action.yml` SHA    | `7c39a7b99a408b221c90b0f7ae272d28b8bb2d9f700074eebe8da45823298766`                                |
| npm tarball SHA-256 | `6513450e723b9c5b693ad4281fbbf10c9f1518353bc5e9d2180ba830a96ba74c`                                |
| npm shasum          | `00d0d63fee374790c3b11c58f05c78777891c625`                                                        |
| npm integrity       | `sha512-7WEH2Jgl8UYLjdu6Y2p/5j9nRuO9IOWnHYdyO2zZd1xLFKsoP/KumVlFmLSy0I6pHBa6Syy4Gn+nCqlwXIchiw==` |
| GitHub release      | https://github.com/OctavioRodriguezPaseyro/vouch-gate/releases/tag/v0.6.0                         |
| Provenance          | https://registry.npmjs.org/-/npm/v1/attestations/vouch-gate@0.6.0                                 |

## Verification

| Check                    | Result                                                          |
| ------------------------ | --------------------------------------------------------------- |
| `npm run format:check`   | pass                                                            |
| `npm run ci`             | pass; 167 tests                                                 |
| `npm run schema`         | pass; checked-in schemas unchanged                              |
| `npm run smoke`          | pass                                                            |
| `npm pack --dry-run`     | 90 files, 99.4 kB                                               |
| deterministic build      | two builds produced the same `dist/cli.js` hash                 |
| published tarball hash   | `dist/cli.js` matches `release.json` (`b79474bf…`)              |
| `npm view` / `npx`       | `0.6.0`, latest, zero runtime dependencies                      |
| npm provenance           | registry signature and SLSA provenance verified                 |
| provenance source/ref    | `OctavioRodriguezPaseyro/vouch-gate`, `refs/tags/v0.6.0`        |
| GitHub Actions release   | success, npm provenance published                               |
| published CLI e2e        | dirty gate `1`; `--allow-dirty` `0`; stale `4`; check error `3` |
| `RELEASE-IDENTITY` check | pass at the tag commit (`437c2c0`)                              |

The published tarball was also verified directly: extracting it yields CLI
`0.6.0`, SHA-256 `b79474bf…`, and a `package.json` without runtime
dependencies.

## Changed

- Fail-closed claim waivers with protected `.vouch/waivers.yaml`, approver,
  reason, expiry, bundle hash, gate enforcement, and review display.
- `vouch gate` exit codes: `3` for check errors, `4` for stale evidence.
- `vouch gate --allow-dirty` for local review only.
- `limits.exclude` globs for the diff budget, with excluded file/line counts.
- `VOUCH_CHANGED_FILES` for changed-file-scoped checks.
- `vouch claims rehash --claim <id>` with dry-run diff and explicit `--write`.
- Trust-base bootstrap documentation and gate messages.

## Limitations

- A waiver cannot cover errors, missing artifacts, scope, budget, stale
  evidence, dirty worktrees, calibration, human ownership, or trust-base
  changes.
- Flaky checks are detected by calibration but not retried or quarantined;
  implementation remains deferred until the first real external flaky check.
- Git-notes attest/verify without GitHub Actions is not implemented.
- Per-task change scopes and per-claim calibration remain open.
- Marketplace remains deferred.

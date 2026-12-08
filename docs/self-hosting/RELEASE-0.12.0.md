# Release 0.12.0 — audit hardening and strict inputs

**Published:** 2026-12-08
**Tag:** `v0.12.0`
**Source commit:** `08a5ab69e4e98fc34e36c59de6d393d3f6c750f4`
**Tag object:** `8c266eab80283a858b7bb057ed074a4131103cc5`

## Identity

| Element                | Value                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------- |
| `package.json`         | `0.12.0`                                                                                          |
| `src/version.ts`       | `0.12.0`                                                                                          |
| `action.yml`           | default `0.12.0`                                                                                  |
| CLI SHA-256            | `c0dc1d6c215204bcc55f624e4566aa00b5e6ce8489d4d3d943cf4f8e55005a8c`                                |
| `dist/` tree SHA-256   | `8b9fd090a689637fe89d8181755ed58b03dd1f38d364b2a0fd30101793f95b3d`                                |
| `action.yml` SHA-256   | `33f1ddaec7ba7d5f63456659a5e9a5a9469309ca234927f28afda2a386b473e9`                                |
| `release.json` SHA-256 | `13e3ec17ab42f0862a903ef093e2566d9e23c0a8f93d064129873efc0ab52120`                                |
| npm tarball SHA-256    | `9dc6a1905847e5df4d37deaab4114f2c96c58c82bdd321c7a497eeda6502311c`                                |
| npm shasum             | `3bd0ce671ac2a0d1d6ea8dab1b3c9afa59a877d7`                                                        |
| npm integrity          | `sha512-UeXm8ymmPw3kVtBNVJBCezYBr8Xk1IOoJUq84oQ+XZz9NoVvS8TyYieFGJc1+WrbzF3rmu6t+TqsJZX1FV6/Yw==` |
| GitHub release         | https://github.com/OctavioRodriguezPaseyro/vouch-gate/releases/tag/v0.12.0                        |
| Provenance             | https://registry.npmjs.org/-/npm/v1/attestations/vouch-gate@0.12.0                                |

The `dist/` tree hash is the SHA-256 of the sorted `sha256sum` listing of the
files under `dist/`.

## Verification

| Check                    | Result                                                    |
| ------------------------ | --------------------------------------------------------- |
| `npm run format:check`   | pass                                                      |
| `npm run typecheck`      | pass                                                      |
| `npm run ci`             | pass; 293 tests                                           |
| `npm run schema`         | pass; strict root/properties checks and parity test       |
| `npm run smoke`          | pass                                                      |
| `npm run release:check`  | pass                                                      |
| deterministic build      | two builds produced the same `dist/` and CLI hashes       |
| published tarball hash   | matches `release.json` (`9dc6a190…`)                      |
| published `dist/cli.js`  | matches `release.json` (`c0dc1d6c…`)                      |
| npm provenance           | SLSA provenance for `refs/tags/v0.12.0`, commit `08a5ab6` |
| `RELEASE-IDENTITY` check | pass at the tag commit (`08a5ab6`)                        |
| Presencia `.vouch`       | `vouch validate` with 0.12.0 passes; 20 claims            |

## Breaking changes

- Node.js `22.5.0` or newer is required. `path.matchesGlob` was added in 22.5.0.
- Configuration is strict: unknown keys in `claims.yaml`, `change.yaml`,
  `policy.yaml`, and `waivers.yaml` fail. `severity`, `owner`, `always_run`, and
  declared source hashes are required.
- `vouch gate` blocks `base == commit` (`TRIVIAL_BASE`) unless
  `--allow-trivial-base` is used for local self-validation. `vouch attest`
  refuses such a bundle.
- An `always_run` failure reports `REGRESSION_FAILED` even when its severity is
  also required by policy.

## Included

- Signed claim approvals, off by default.
- Expected-base and selected-claim enforcement; current-policy budgets and
  `POLICY_MISMATCH`; `policy_hash` and `vouch_version`.
- `claim_inputs` hashes for checks, sources, and fixtures; `CHECK_INPUT_CHANGED`.
- Rename-aware scope/budget, result parsing after logs, dirty-after-check,
  timestamp validation, and unreadable-source handling.
- Action evidence uploads, task selection, merge-base resolution, and generated
  workflow improvements.
- SHA-pinned Actions, Dependabot, release tag verification, stricter DCO.
- JSON Schemas aligned with the TypeScript validators.

## Compatibility and limits

- Existing 0.11.x bundles without `policy_hash` or `claim_inputs` still parse;
  new bundles include them.
- Existing configurations with unknown keys, missing claim security fields, or
  sources without hashes must be corrected.
- H1 remains open: bundles are hash-only and unsigned. See issue #40.
- Full Ajv validation and shared fixtures remain issue #41.
- The Presencia pilot remains at 2/30 and pinned to 0.11.2. This release is not
  pilot evidence; upgrading the pilot is a separate maintenance decision.
- Marketplace remains deferred.

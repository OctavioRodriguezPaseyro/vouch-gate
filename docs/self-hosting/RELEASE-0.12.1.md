# Release 0.12.1 — post-merge evidence and maintenance

**Published:** 2026-12-08
**Tag:** `v0.12.1`
**Source commit:** `864ba0ef3e66d62378cc9620b0342cf17bf29284`
**Tag object:** `a77b90a402d94129ab8852f2f9ff05088ba4ba43`

## Identity

| Element                | Value                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------- |
| `package.json`         | `0.12.1`                                                                                          |
| `src/version.ts`       | `0.12.1`                                                                                          |
| `action.yml`           | default `0.12.1`                                                                                  |
| CLI SHA-256            | `0367efb306e6e292fb86686ca954b6d51f8066bfd770551c889fc4d336c58f7c`                                |
| `dist/` tree SHA-256   | `8339c6c61c2ec7b04b3350be93b046a0018493216078e5d6209ca4475b57dbf7`                                |
| `action.yml` SHA-256   | `aa9a147cf83e09be4e5abee4ef7216e1627ff9a6f1d445ac57dd732b7de991ef`                                |
| `release.json` SHA-256 | `ba4273c2fae2d91c1f0f2f0ee1b94255f14ed81049b945c99ecd1b610c850d3a`                                |
| npm tarball SHA-256    | `5b93795cc68a327c2214f08626d83c5b09d383a6a46008d691bdb2bd4d7cb84f`                                |
| npm shasum             | `7ae4ee325549de177617cb04e526fd1c7a5f7fc2`                                                        |
| npm integrity          | `sha512-R1EoxcI6+oDUhRCsHDe5fUBcs7q6Kw9Ho72WGfj1tcYT2oY6kNdlt9w663VN9ZtMC3nOePKpjua9a3rKHhag0Q==` |
| GitHub release         | https://github.com/OctavioRodriguezPaseyro/vouch-gate/releases/tag/v0.12.1                        |
| Provenance             | https://registry.npmjs.org/-/npm/v1/attestations/vouch-gate@0.12.1                                |

The `dist/` tree hash is the SHA-256 of the sorted `sha256sum` listing of the
files under `dist/`.

## Verification

| Check                   | Result                                                    |
| ----------------------- | --------------------------------------------------------- |
| `npm run format:check`  | pass                                                      |
| `npm run typecheck`     | pass                                                      |
| `npm run ci`            | pass; 301 tests                                           |
| `npm run schema`        | pass; Ajv compilation and valid/invalid fixtures          |
| `npm run smoke`         | pass                                                      |
| `npm run release:check` | pass                                                      |
| deterministic build     | two builds produced the same `dist/` and CLI hashes       |
| published tarball hash  | matches `release.json` (`5b93795c…`)                      |
| published `dist/cli.js` | matches `release.json` (`0367efb3…`)                      |
| npm provenance          | SLSA provenance for `refs/tags/v0.12.1`, commit `864ba0e` |
| `RELEASE-IDENTITY`      | pass at the tag commit (`864ba0e`)                        |
| Presencia `.vouch`      | `vouch validate` with 0.12.1 passes; 20 claims            |

## Included

- `--post-merge` on `vouch run`, `vouch gate`, and `vouch attest`; it uses
  `HEAD^1` for post-merge evidence on the integration branch.
- Ajv-backed JSON Schema compilation and valid/invalid fixtures in
  `npm run schema` (development-only dependency).
- DCO accepts the standard Dependabot sign-off, including its metadata block.
- `STALE_MUTANT` maps to exit 4; `vouch test` uses `npx --no-install` and a
  15-minute internal timeout; importer walks are deterministic.
- Pilot docs record the post-merge attestation checklist.

## Compatibility and limits

- No breaking runtime change relative to 0.12.0.
- Existing 0.12.0 configurations and bundles remain valid.
- H1 remains open: bundles are hash-only and unsigned. See issue #40.
- The Presencia pilot remains at 2/30 and pinned to 0.11.2 until the integration
  owner upgrades it as maintenance.
- Actions v7 Dependabot updates remain a separate trust-base batch.
- Marketplace remains deferred.

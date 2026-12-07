# Release 0.11.1 — gate-bound attestation

**Published:** 2026-12-07  
**Tag:** `v0.11.1`  
**Source commit:** `a8ee6787d104cf68adbc8a49ee06b8a1e189ee18`  
**Tag object:** `7d0b609bd0d816b81156f4b67b2700f81c3a36a6`

## Identity

| Element              | Value                                                                                             |
| -------------------- | ------------------------------------------------------------------------------------------------- |
| `package.json`       | `0.11.1`                                                                                          |
| `src/version.ts`     | `0.11.1`                                                                                          |
| `action.yml`         | default `0.11.1`                                                                                  |
| CLI SHA-256          | `9f9054ac744762a802b27f32e0c80c81b315662929330dfdc5c4a374a4b170c1`                                |
| `dist/` tree SHA-256 | `b4f9684bf3c52030ed7fec5df9c8961a087a123819c2be92d70b70188e87a7c4`                                |
| `action.yml` SHA     | `d9edef53aab8ff708caf248262002587f45ae8976b89da6c5c116531b0cabf16`                                |
| npm tarball SHA-256  | `01cdd0b7fc5fcc3c6501553be8f7907812f69c276f4c4ff19ed979ccefc9ae0c`                                |
| npm shasum           | `0d553492b9f5f7fef69f0676873f764d07115883`                                                        |
| npm integrity        | `sha512-qf9G3JIBOOJ5YyY3idC1eJApAv0t2AVzDDlhSsc8H2XZzoj960/JhHEI4ewVKgOvzDgd1I7QXq1C418e4Yy7iA==` |
| GitHub release       | https://github.com/OctavioRodriguezPaseyro/vouch-gate/releases/tag/v0.11.1                        |
| Provenance           | https://registry.npmjs.org/-/npm/v1/attestations/vouch-gate@0.11.1                                |

## Verification

| Check                      | Result                                                        |
| -------------------------- | ------------------------------------------------------------- |
| `npm run format:check`     | pass                                                          |
| `npm run release:check`    | pass                                                          |
| `npm run ci`               | pass; 226 tests                                               |
| `npm run schema`           | pass; checked-in schemas unchanged                            |
| `npm run smoke`            | pass                                                          |
| deterministic build        | two builds produced the same `dist/` and tarball hashes       |
| published tarball hash     | matches `release.json` (`01cdd0b7…`)                          |
| published `dist/cli.js`    | matches `release.json` (`9f9054ac…`)                          |
| `npm view` / `npx`         | `0.11.1`, latest, zero runtime dependencies                   |
| npm provenance             | registry signature and SLSA provenance verified               |
| provenance source/ref      | `OctavioRodriguezPaseyro/vouch-gate`, `refs/tags/v0.11.1`     |
| GitHub Actions release     | success, npm provenance published                             |
| published attestation      | run pass → gate pass → attest → verify pass                   |
| published gate refusal     | failed gate (`STALE_CATALOG`) refused by attest with exit `2` |
| published no-config verify | `.vouch` absent; note verification passed                     |
| legacy note                | rejected as lacking a gate result                             |
| `RELEASE-IDENTITY` check   | pass at the tag commit (`a8ee678`)                            |

## Fixed

- `vouch attest` requires `.vouch/gate.json` to be a pass with the same
  `bundle_id` and no blocker findings.
- The note contains `{ schema_version, bundle, gate }`.
- `vouch verify --notes-ref` rechecks the gate and no longer loads local Vouch
  configuration.
- 0.11.0 notes are rejected as legacy; reattest with 0.11.1.

## Limitations

- Git notes are not signatures; protect the notes ref.
- Note verification does not re-hash artifact bytes unless a local bundle is
  present.
- The Presencia pilot remains at 0/7; this patch does not change the criteria.
- Marketplace remains deferred.

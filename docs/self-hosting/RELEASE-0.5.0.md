# Release 0.5.0 — zero runtime dependencies

**Published:** 2026-12-05  
**Tag:** `v0.5.0`  
**Source commit:** `cb24d24d378dfc5b16d4f681b46bc53ab7fe9f85`  
**Tag object:** `f87400d785f2b0edb6b7dd6c70d432ec7563c59c`

## Identity

| Element          | Value                                                                                             |
| ---------------- | ------------------------------------------------------------------------------------------------- |
| `package.json`   | `0.5.0`                                                                                           |
| `src/version.ts` | `0.5.0`                                                                                           |
| `action.yml`     | default `0.5.0`                                                                                   |
| CLI SHA-256      | `aaaff5e41227e572bfd5b2bbbc417fdc941ba4099cd8496a1e4b944c278758cb`                                |
| `action.yml` SHA | `1420d30149402824cd5836ee06ec8999d30c5a9e4ed2f045e99935862035e2ea`                                |
| npm shasum       | `9f253fcbc0104b835f0d3e6e53639e7689f52f9c`                                                        |
| npm integrity    | `sha512-03VEoCXVi3izkiqVGbCDTKA/1y4ByqC3QR9LIzT69fj9wMyxRS15sXH/Co94FfKPfPQFyKspncwEWk/TzRGG1w==` |
| Bundle           | `sha256:149f95e212e4dcf9be5ce54d8cd2b25f2ca60d8a1e257fb901deb98d947e0f24`                         |
| GitHub release   | https://github.com/OctavioRodriguezPaseyro/vouch-gate/releases/tag/v0.5.0                         |

## Verification

| Check                   | Result                                                      |
| ----------------------- | ----------------------------------------------------------- |
| `npm run format:check`  | pass                                                        |
| `npm run ci`            | pass                                                        |
| `npm run schema`        | pass; checked-in schemas unchanged                          |
| `npm run smoke`         | pass                                                        |
| `vouch validate`        | 7 claims, 7 calibrated                                      |
| `vouch run --base HEAD` | 7/7 pass, gate PASS                                         |
| `vouch review`          | PASS                                                        |
| `vouch verify`          | bundle verified                                             |
| clean tarball install   | only `vouch-gate`; `dependencies: {}`; `vouch --version` OK |
| published tarball hash  | `dist/cli.js` matches `release.json` (`aaaff5e4…`)          |
| `npm view` / `npx`      | `0.5.0`, latest, zero dependencies                          |
| npm provenance          | registry signature and attestation verified                 |
| GitHub Actions release  | success, npm provenance published                           |

## Changed

- Removed `picocolors`, `picomatch`, `commander`, `zod`, and `yaml` from the runtime. Each has an internal replacement with tests.
- Replaced the deprecated `tsup` build with `tsc`.
- `npm run schema` validates the checked-in JSON Schemas instead of regenerating them from `zod`.

## Limitations

- The internal YAML parser covers Vouch's configuration subset. Anchors, aliases, tags, and multiple documents are not supported.
- Schema v1 is unchanged.
- Marketplace remains deferred.

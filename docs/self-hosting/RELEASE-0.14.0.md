# Release 0.14.0 — adoption waivers, overrides, and stacked PRs

**Published:** 2026-12-28
**Tag:** `v0.14.0`
**Source commit:** `fa7685d1973189fe8215c1da2043a902ccdf3320`
**Tag object:** `539ccd4bc49970f3b19b6b0a104ef673cd12a379`

## Identity

| Element                | Value                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------- |
| `package.json`         | `0.14.0`                                                                                          |
| `src/version.ts`       | `0.14.0`                                                                                          |
| `action.yml`           | default `0.14.0`                                                                                  |
| CLI SHA-256            | `77a3f035ee7db0b268e1b76a5447954f3aedaeb060fe1590a3515313cffb1824`                                |
| `dist/` tree SHA-256   | `3cf042f5087374b1ea84cb5ad4eccf54a9c0a7951dbbe3c16349445d48bc9056`                                |
| `action.yml` SHA-256   | `1fa94e8c7f74fd43b0e083b35ead65f3b615582131e8c72ad811407b494899d1`                                |
| `release.json` SHA-256 | `b32e63c32a9e7152ced331aac20998cabdce205dea4b4871d42e5639d5e290e4`                                |
| npm tarball SHA-256    | `775e4fa39b1095385f02bcbaeb5e5f64383d4eb0c1f5491c44d4e42836568708`                                |
| npm shasum (SHA-1)     | `c7bff257525b0fd34298fe5db3b9e2f75d052276`                                                        |
| npm integrity          | `sha512-ibXZepSTSC9ETDnHacCuoQppyATW1UXVLyeB1EZyr58J1d9LARulZmq+U+qKSRipCFhd6qfgMWcO0AqJbNu8ZQ==` |
| GitHub release         | https://github.com/OctavioRodriguezPaseyro/vouch-gate/releases/tag/v0.14.0                        |
| Provenance             | https://registry.npmjs.org/-/npm/v1/attestations/vouch-gate@0.14.0                                |

The `dist/` tree hash is the SHA-256 of the sorted `sha256sum` listing of the
files under `dist/`.

## Verification

| Check                                                  | Result                                                         |
| ------------------------------------------------------ | -------------------------------------------------------------- |
| `npm run ci`, `npm run smoke`, `npm run release:check` | pass in the release workflow                                   |
| `RELEASE-IDENTITY`                                     | pass at the tag commit (`fa7685d`)                             |
| release workflow                                       | pass; npm publish and provenance succeeded                     |
| npm integrity                                          | matches a clean local build whose SHA-256 is in `release.json` |

## Compatibility and limits

- See [`migrations.md`](../migrations.md) before upgrading: single-parent
  `--post-merge`, shallow clones, and bases outside an integration branch now
  fail closed.
- `vouch verify --since` fails a range that contains any claim catalog change.
- A human override expires after at most 7 days; its commit then stops verifying.
- The Presencia pilot remains pinned to `0.11.2`; this release is not pilot
  evidence.
- Marketplace remains deferred.

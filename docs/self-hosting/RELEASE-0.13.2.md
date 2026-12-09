# Release 0.13.2 — required-severity claim inputs

**Published:** 2026-12-09
**Tag:** `v0.13.2`
**Source commit:** `f9352add9d73395f9e7e5ea0ce51732766e192a1`
**Tag object:** `8441eb0907dd049c36df54af9faff47a83dd5813`

## Identity

| Element                | Value                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------- |
| `package.json`         | `0.13.2`                                                                                          |
| `src/version.ts`       | `0.13.2`                                                                                          |
| `action.yml`           | default `0.13.2`                                                                                  |
| CLI SHA-256            | `7e30f68a03eade43c882fbbbcd0dfab4bc485445450f21bf87b3165f6ed5a949`                                |
| `dist/` tree SHA-256   | `064df31672f14f5be6e23e3fd9a7a5b86cfa754e07099c4bd04c13f9ca3440db`                                |
| `action.yml` SHA-256   | `a525365e8f0797bae73c6f21a0fe1e9e93a45e1ee659f539a4a4fdc65419345f`                                |
| `release.json` SHA-256 | `3133ef79640c16474a1ac78cffb09893d81386a1509a50199b31624a3805e12b`                                |
| npm tarball SHA-256    | `94a909f381cb825a6aaaf9de616895991f1f95a6fd47b90941a0f5a7499c8f2a`                                |
| npm shasum (SHA-1)     | `c6488025f4f3f9265b4f20444af4430d2d7865d8`                                                        |
| npm integrity          | `sha512-/d1HskcagJXml1jA+do3BCtUje9I7slDUp4ALu+QxHJxotdsY5R/Wa3hFeKiSxNLUIcR/sZl6LTgKM5iXy/bQg==` |
| GitHub release         | https://github.com/OctavioRodriguezPaseyro/vouch-gate/releases/tag/v0.13.2                        |
| Provenance             | https://registry.npmjs.org/-/npm/v1/attestations/vouch-gate@0.13.2                                |

The `dist/` tree hash is the SHA-256 of the sorted `sha256sum` listing of the
files under `dist/`.

## Hash formats

`npm dist.shasum` is SHA-1; `npm tarball SHA-256` is SHA-256. The published
0.13.2 tarball has SHA-1 `c6488025f4f3f9265b4f20444af4430d2d7865d8` and SHA-256
`94a909f381cb825a6aaaf9de616895991f1f95a6fd47b90941a0f5a7499c8f2a`.
`sha1sum` and `sha256sum` of the downloaded tarball match those values.

## Verification

| Check                   | Result                                                    |
| ----------------------- | --------------------------------------------------------- |
| `npm run ci`            | pass; 337 tests, including `format:check` and `schema`    |
| `npm run smoke`         | pass                                                      |
| `npm run release:check` | pass                                                      |
| `RELEASE-IDENTITY`      | pass at the tag commit (`f9352ad`)                        |
| release workflow        | pass; npm publish and provenance succeeded                |
| published tarball hash  | matches `release.json` (`94a909f3…`)                      |
| published `dist/cli.js` | matches `release.json` (`7e30f68a…`)                      |
| published `dist/` tree  | matches `release.json` (`064df316…`)                      |
| `node dist/cli.js`      | prints `0.13.2`                                           |
| npm provenance          | SLSA provenance for `refs/tags/v0.13.2`, commit `f9352ad` |

## Included

- `CLAIM_INPUT_CHANGED_AT_BASE` now uses the same mandatory-claim semantics as
  the gate: a claim is protected when its severity is in `require.severities` or
  it is `always_run`, plus the existing selection condition. It no longer
  requires the severity to be literally `blocker`.
- Regressions for high required, high always-run, and high not required.
- Red-team `edit-high-check`: 11/11 blocked plus the documented hash-only gap.
- `docs/signing.md` separates the untrusted evidence job from the trusted
  signing job and states that the composite action has no native signature
  enforcement.
- `RELEASE-0.13.1.md` distinguishes npm SHA-1 from tarball SHA-256.

## Correction (0.13.3)

The A3 fix in this release was incomplete for extensionless root-level check
scripts such as `node highcheck`. `0.13.3` fixes that case. The associated
advisory was updated to affected `<=0.13.2` and patched `0.13.3`. The identity
hashes above are unchanged.

## Compatibility and limits

- Signed notes without gate coverage are still rejected; re-sign with
  `vouch sign --gate .vouch/gate.json` and re-attest.
- The composite action does not accept signing keys and does not provide
  `--require-signature` natively.
- Sigstore keyless, in-toto, key rotation/revocation, and signing in
  `vouch check` remain open in #72.
- The Presencia pilot is at 6/30; this release is not pilot evidence.
- Marketplace remains deferred.

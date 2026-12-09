# Release 0.13.3 — extensionless check inputs

**Published:** 2026-12-09
**Tag:** `v0.13.3`
**Source commit:** `9743137a1a3a3f21a099327abdf6713a06899e0b`
**Tag object:** `9bf4acdb4cc514371ce1922c22cd4a64e114d83a`

## Identity

| Element                | Value                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------- |
| `package.json`         | `0.13.3`                                                                                          |
| `src/version.ts`       | `0.13.3`                                                                                          |
| `action.yml`           | default `0.13.3`                                                                                  |
| CLI SHA-256            | `7e30f68a03eade43c882fbbbcd0dfab4bc485445450f21bf87b3165f6ed5a949`                                |
| `dist/` tree SHA-256   | `8ad897f75bc3a5763b36535dcbe976cf1ea4be0b90b22559f575a384da3d43d0`                                |
| `action.yml` SHA-256   | `21bad56b9f0cd5f8aacf6fd131aa78d7406e8ba382f1120aa35443bbc41a593e`                                |
| `release.json` SHA-256 | `5a9b3a0d67d2e9d9dd3aa78bddffd281a269fc6b9d896744cc8e4a2ceec78dca`                                |
| npm tarball SHA-256    | `caf37c6b302d85e671147cc97ce0a0dafc2f8102a7eed8cf88de1d9f0fe92b0f`                                |
| npm shasum (SHA-1)     | `2270483e2fc97322abbbce0fef55bafa88e75bb3`                                                        |
| npm integrity          | `sha512-RIYY5wZDyfzryJ/q+xC+CPKYJTSjGPMPy+K19+dmqEZMk1C15VE+zimrMsKKbauhJl2B7xvUm+irgEMiLBnQ2g==` |
| GitHub release         | https://github.com/OctavioRodriguezPaseyro/vouch-gate/releases/tag/v0.13.3                        |
| Provenance             | https://registry.npmjs.org/-/npm/v1/attestations/vouch-gate@0.13.3                                |

The `dist/` tree hash is the SHA-256 of the sorted `sha256sum` listing of the
files under `dist/`.

## Hash formats

`npm dist.shasum` is SHA-1; `npm tarball SHA-256` is SHA-256. The published
0.13.3 tarball has SHA-1 `2270483e2fc97322abbbce0fef55bafa88e75bb3` and SHA-256
`caf37c6b302d85e671147cc97ce0a0dafc2f8102a7eed8cf88de1d9f0fe92b0f`.
`sha1sum` and `sha256sum` of the downloaded tarball match those values.

## Verification

| Check                   | Result                                                    |
| ----------------------- | --------------------------------------------------------- |
| `npm run ci`            | pass; 347 tests, including `format:check` and `schema`    |
| `npm run smoke`         | pass                                                      |
| `npm run release:check` | pass                                                      |
| `RELEASE-IDENTITY`      | pass at the tag commit (`9743137`)                        |
| release workflow        | pass; npm publish and provenance succeeded                |
| published tarball hash  | matches `release.json` (`caf37c6b…`)                      |
| published `dist/cli.js` | matches `release.json` (`7e30f68a…`)                      |
| published `dist/` tree  | matches `release.json` (`8ad897f7…`)                      |
| `node dist/cli.js`      | prints `0.13.3`                                           |
| npm provenance          | SLSA provenance for `refs/tags/v0.13.3`, commit `9743137` |

## Included

- `CLAIM_INPUT_CHANGED_AT_BASE` now resolves real files that participate in
  check execution even without a slash or recognized extension, including
  `node highcheck` in interpreter script position.
- Module dependencies passed through `--require`/`--import` are included.
  Output option values and external runners are not.
- Adds `tests/claim-inputs.test.ts`, high-required extensionless gate
  regressions, and the `edit-extensionless-check` red-team scenario.
- Red-team suite 12/12, plus the documented hash-only gap closed by
  `--require-signature`.

## Correction (0.13.4)

The A3 fix in this release was incomplete for nested shell wrappers such as
`sh -c "node highcheck"`. `0.13.4` fixes that case. The associated advisory was
updated to affected `<=0.13.3` and patched `0.13.4`. The identity hashes above
are unchanged.

## Compatibility and limits

- `GHSA-h8v3-frmq-rv88` was updated after publication to affected `<=0.13.2`
  and patched `0.13.3`; its 0.13.2 patched version was incomplete for
  extensionless checks.
- `GHSA-8q6g-5qp7-8wp2` remains the A1/A2 advisory; its cross-reference now
  points to the A3 fix in 0.13.3.
- Signed notes without gate coverage are still rejected; re-sign with
  `vouch sign --gate .vouch/gate.json` and re-attest.
- The composite action does not accept signing keys and does not provide
  `--require-signature` natively.
- Sigstore keyless, in-toto, key rotation/revocation, and signing in
  `vouch check` remain open in #72.
- The Presencia pilot is at 6/30; this release is not pilot evidence.
- Marketplace remains deferred.

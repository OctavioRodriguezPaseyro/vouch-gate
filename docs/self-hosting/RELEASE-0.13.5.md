# Release 0.13.5 — fail closed on unresolved check analysis

**Published:** 2026-12-09
**Tag:** `v0.13.5`
**Source commit:** `9a4a084dffd99240a2e735c2079c3a954e3d28d1`
**Tag object:** `7df98e1a740d231258e076f73447dc59f32623ed`

## Identity

| Element                | Value                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------- |
| `package.json`         | `0.13.5`                                                                                          |
| `src/version.ts`       | `0.13.5`                                                                                          |
| `action.yml`           | default `0.13.5`                                                                                  |
| CLI SHA-256            | `7e30f68a03eade43c882fbbbcd0dfab4bc485445450f21bf87b3165f6ed5a949`                                |
| `dist/` tree SHA-256   | `6ee2126075306fb75e393173aa845e430a61024c97a2e9266cba422a42c8329b`                                |
| `action.yml` SHA-256   | `c0e50c0faa1be46d76d5de779a2dbc7e3fbcdd9d1ade1b842efb36825a87b25e`                                |
| `release.json` SHA-256 | `b14d953a5cdb55a37e45e35697a61d41b2018c4478454b37fbd52ca4d989ce44`                                |
| npm tarball SHA-256    | `c748ac2885211e742ccd46a926a37c61fe8be814f354c199fa384cea6b366339`                                |
| npm shasum (SHA-1)     | `2311230a6f2048b0eb776975397b5be0ae4ab030`                                                        |
| npm integrity          | `sha512-1yizadeDFMiuRT8SaGEsuhLFEkEqFG2Ly/wtCTye32zFfqeKrEEzi8Jr/XJvPbtr7l+qm6VRrk+jkYzEdBnJlg==` |
| GitHub release         | https://github.com/OctavioRodriguezPaseyro/vouch-gate/releases/tag/v0.13.5                        |
| Provenance             | https://registry.npmjs.org/-/npm/v1/attestations/vouch-gate@0.13.5                                |

The `dist/` tree hash is the SHA-256 of the sorted `sha256sum` listing of the
files under `dist/`.

## Hash formats

`npm dist.shasum` is SHA-1; `npm tarball SHA-256` is SHA-256. The published
0.13.5 tarball has SHA-1 `2311230a6f2048b0eb776975397b5be0ae4ab030` and SHA-256
`c748ac2885211e742ccd46a926a37c61fe8be814f354c199fa384cea6b366339`.
`sha1sum` and `sha256sum` of the downloaded tarball match those values.

## Verification

| Check                   | Result                                                    |
| ----------------------- | --------------------------------------------------------- |
| `npm run ci`            | pass; 357 tests, including `format:check` and `schema`    |
| `npm run smoke`         | pass                                                      |
| `npm run release:check` | pass                                                      |
| `RELEASE-IDENTITY`      | pass at the tag commit (`9a4a084`)                        |
| release workflow        | pass; npm publish and provenance succeeded                |
| published tarball hash  | matches `release.json` (`c748ac28…`)                      |
| published `dist/cli.js` | matches `release.json` (`7e30f68a…`)                      |
| published `dist/` tree  | matches `release.json` (`6ee21260…`)                      |
| `node dist/cli.js`      | prints `0.13.5`                                           |
| npm provenance          | SLSA provenance for `refs/tags/v0.13.5`, commit `9a4a084` |

## Included

- `analyzeCheckCommand` reports whether the command analysis is complete.
- Dynamic dependencies (`$VAR`, backticks, command substitution) and recursion
  depth beyond 8 mark the analysis incomplete.
- A required claim with incomplete analysis and no `sources[]` fails with
  `CLAIM_INPUT_ANALYSIS_INCOMPLETE`; `sources[]` is the explicit escape hatch.
- `checkComplete`/approval subjects also reject incomplete analysis without
  sources.
- Adds `tests/claim-inputs.test.ts` dynamic/recursion cases, gate attack/control
  regressions, and the `edit-dynamic-shell-check` red-team scenario.

## Correction (0.13.6)

The A3 fix in this release was incomplete for shell globbing and Windows
`%VAR%`/`!VAR!` expansion. `0.13.6` treats those forms as unresolved and fails
closed unless the claim declares `sources[]`. The associated advisory was
updated to affected `<=0.13.5` and patched `0.13.6`. The identity hashes above
are unchanged.

## Compatibility and limits

- `GHSA-h8v3-frmq-rv88` was updated after publication to affected `<=0.13.4`
  and patched `0.13.5`.
- `GHSA-8q6g-5qp7-8wp2` remains the A1/A2 advisory; its cross-reference points
  to the A3 fix in 0.13.5.
- Dynamic commands can be covered explicitly with `sources[]`; otherwise the
  gate fails closed.
- Wrappers whose dependencies cannot be resolved still need declared `sources[]`.
- Signed notes without gate coverage are still rejected.
- The composite action does not accept signing keys and does not provide
  `--require-signature` natively.
- Sigstore keyless, in-toto, key rotation/revocation, and signing in
  `vouch check` remain open in #72.
- The Presencia pilot is at 6/30; this release is not pilot evidence.
- Marketplace remains deferred.

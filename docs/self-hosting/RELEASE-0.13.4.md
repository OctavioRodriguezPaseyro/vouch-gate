# Release 0.13.4 — nested shell check inputs

**Published:** 2026-12-09
**Tag:** `v0.13.4`
**Source commit:** `6a7328400e3f8ec977286ce96560de8d722a45a5`
**Tag object:** `ec1cab9ebfdae56e7a88721c721bc32bdd78f993`

## Identity

| Element                | Value                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------- |
| `package.json`         | `0.13.4`                                                                                          |
| `src/version.ts`       | `0.13.4`                                                                                          |
| `action.yml`           | default `0.13.4`                                                                                  |
| CLI SHA-256            | `7e30f68a03eade43c882fbbbcd0dfab4bc485445450f21bf87b3165f6ed5a949`                                |
| `dist/` tree SHA-256   | `c0426ed28a60a24f533f02e571901999cd12801d1110338fb1c1fcb80c2d8ec8`                                |
| `action.yml` SHA-256   | `0974b179cf1395c4174ad7435c12e423204e2a516fc28135bc846b01cbb24160`                                |
| `release.json` SHA-256 | `7b857291c9c02930f1b8eb454c98f3980087ba8b085dfcb1f64340385c64da91`                                |
| npm tarball SHA-256    | `7325399bb4a388ef5ffb5f78d9b52d7370ab5dbd0203cf8e09d913f3b2b598d1`                                |
| npm shasum (SHA-1)     | `9e88b894dc611ebb3f4c1c2cfe1e59556fe5e4a4`                                                        |
| npm integrity          | `sha512-J8XEXfwOjC7T1K3zWcK8fraQYyCqoPAPQVHddXllUneN8YHwWsrKbTDzJCC/s23ElT/mBUirqqnFxcvY1/mRCw==` |
| GitHub release         | https://github.com/OctavioRodriguezPaseyro/vouch-gate/releases/tag/v0.13.4                        |
| Provenance             | https://registry.npmjs.org/-/npm/v1/attestations/vouch-gate@0.13.4                                |

The `dist/` tree hash is the SHA-256 of the sorted `sha256sum` listing of the
files under `dist/`.

## Hash formats

`npm dist.shasum` is SHA-1; `npm tarball SHA-256` is SHA-256. The published
0.13.4 tarball has SHA-1 `9e88b894dc611ebb3f4c1c2cfe1e59556fe5e4a4` and SHA-256
`7325399bb4a388ef5ffb5f78d9b52d7370ab5dbd0203cf8e09d913f3b2b598d1`.
`sha1sum` and `sha256sum` of the downloaded tarball match those values.

## Verification

| Check                   | Result                                                    |
| ----------------------- | --------------------------------------------------------- |
| `npm run ci`            | pass; 353 tests, including `format:check` and `schema`    |
| `npm run smoke`         | pass                                                      |
| `npm run release:check` | pass                                                      |
| `RELEASE-IDENTITY`      | pass at the tag commit (`6a73284`)                        |
| release workflow        | pass; npm publish and provenance succeeded                |
| published tarball hash  | matches `release.json` (`7325399b…`)                      |
| published `dist/cli.js` | matches `release.json` (`7e30f68a…`)                      |
| published `dist/` tree  | matches `release.json` (`c0426ed2…`)                      |
| `node dist/cli.js`      | prints `0.13.4`                                           |
| npm provenance          | SLSA provenance for `refs/tags/v0.13.4`, commit `6a73284` |

## Included

- Recursive resolution of shell wrappers such as `sh -c "node highcheck"`,
  `bash -lc "node highcheck"`, `zsh -c`, `dash -c`, `ksh -c`, `cmd /c`, and
  PowerShell command wrappers.
- Extensionless scripts inside nested wrappers are included in `claim_inputs`
  and the base-to-head input check.
- Adds `tests/claim-inputs.test.ts` shell cases, gate regressions for modified
  and unchanged wrappers, and the `edit-nested-shell-check` red-team scenario.
- Corrects the 0.13.3 changelog attribution: nested-shell support belongs to
  0.13.4, not 0.13.3.

## Correction (0.13.5)

The A3 fix in this release was incomplete for checks with dynamic dependencies,
such as `sh -c "node $CHECK_SCRIPT"`. `0.13.5` fails closed with
`CLAIM_INPUT_ANALYSIS_INCOMPLETE` unless the claim declares `sources[]`. The
associated advisory was updated to affected `<=0.13.4` and patched `0.13.5`.
The identity hashes above are unchanged.

## Compatibility and limits

- `GHSA-h8v3-frmq-rv88` was updated after publication to affected `<=0.13.3`
  and patched `0.13.4`.
- `GHSA-8q6g-5qp7-8wp2` remains the A1/A2 advisory; its cross-reference now
  points to the A3 fix in 0.13.4.
- Wrappers whose dependencies cannot be resolved still need declared
  `sources[]`.
- Signed notes without gate coverage are still rejected.
- The composite action does not accept signing keys and does not provide
  `--require-signature` natively.
- Sigstore keyless, in-toto, key rotation/revocation, and signing in
  `vouch check` remain open in #72.
- The Presencia pilot is at 6/30; this release is not pilot evidence.
- Marketplace remains deferred.

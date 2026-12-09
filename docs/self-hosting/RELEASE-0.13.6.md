# Release 0.13.6 — glob and cmd check analysis

**Published:** 2026-12-09
**Tag:** `v0.13.6`
**Source commit:** `e535b65610f23aa6a1543b675ca1cda4763144e0`
**Tag object:** `cf8d2bc63724a153c10f180c6dcd1255a8caa5b7`

## Identity

| Element                | Value                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------- |
| `package.json`         | `0.13.6`                                                                                          |
| `src/version.ts`       | `0.13.6`                                                                                          |
| `action.yml`           | default `0.13.6`                                                                                  |
| CLI SHA-256            | `7e30f68a03eade43c882fbbbcd0dfab4bc485445450f21bf87b3165f6ed5a949`                                |
| `dist/` tree SHA-256   | `66049b492caa54c5f0cb62f7211df7fc358ae80a14124294aaf84a8f5501e653`                                |
| `action.yml` SHA-256   | `1a67fe9901d11cb11222b50e8044aed2dffade1785ce959fe98cb7d77d4fbaa0`                                |
| `release.json` SHA-256 | `36141b5f1a9882c6e01a25d758d27583c39610ba1e60c1a3398d2dccf416ba9d`                                |
| npm tarball SHA-256    | `08c45b666236b493a58cd51f09523249d31beb9e0b4d67267e7406651cea5cd9`                                |
| npm shasum (SHA-1)     | `8d93dee386ac0c8192c92e7499dd89834e8eec7b`                                                        |
| npm integrity          | `sha512-kR4J8ikxj9Zy5XNCD3W4IceP/LwsIl+dWXH5tuFkackT3Kyqz+TRHJxScxRK0ozrcTGCB6+2b9pTsLReXFULRQ==` |
| GitHub release         | https://github.com/OctavioRodriguezPaseyro/vouch-gate/releases/tag/v0.13.6                        |
| Provenance             | https://registry.npmjs.org/-/npm/v1/attestations/vouch-gate@0.13.6                                |

The `dist/` tree hash is the SHA-256 of the sorted `sha256sum` listing of the
files under `dist/`.

## Hash formats

`npm dist.shasum` is SHA-1; `npm tarball SHA-256` is SHA-256. The published
0.13.6 tarball has SHA-1 `8d93dee386ac0c8192c92e7499dd89834e8eec7b` and SHA-256
`08c45b666236b493a58cd51f09523249d31beb9e0b4d67267e7406651cea5cd9`.
`sha1sum` and `sha256sum` of the downloaded tarball match those values.

## Verification

| Check                   | Result                                                    |
| ----------------------- | --------------------------------------------------------- |
| `npm run ci`            | pass; 362 tests, including `format:check` and `schema`    |
| `npm run smoke`         | pass                                                      |
| `npm run release:check` | pass                                                      |
| `RELEASE-IDENTITY`      | pass at the tag commit (`e535b65`)                        |
| release workflow        | pass; npm publish and provenance succeeded                |
| published tarball hash  | matches `release.json` (`08c45b66…`)                      |
| published `dist/cli.js` | matches `release.json` (`7e30f68a…`)                      |
| published `dist/` tree  | matches `release.json` (`66049b49…`)                      |
| `node dist/cli.js`      | prints `0.13.6`                                           |
| npm provenance          | SLSA provenance for `refs/tags/v0.13.6`, commit `e535b65` |

## Included

- Shell globbing metacharacters (`*`, `?`, `[]`) mark check analysis incomplete.
- Windows `cmd` expansion forms `%VAR%` and `!VAR!` mark analysis incomplete.
- `cmd` options such as `/v:on` are not treated as script paths.
- Required claims without `sources[]` fail with
  `CLAIM_INPUT_ANALYSIS_INCOMPLETE`; `sources[]` is the explicit escape hatch.
- Adds glob/CMD parser and gate regressions, and the `edit-glob-shell-check`
  red-team scenario.

## Correction (0.13.7)

The A3 fix in this release was incomplete for Bash brace expansion and compound
shell commands. `0.13.7` treats those forms as unresolved and fails closed
unless the claim declares `sources[]`. The associated advisory was updated to
affected `<=0.13.6` and patched `0.13.7`. The identity hashes above are
unchanged.

## Compatibility and limits

- `GHSA-h8v3-frmq-rv88` was updated after publication to affected `<=0.13.5`
  and patched `0.13.6`.
- `GHSA-8q6g-5qp7-8wp2` remains the A1/A2 advisory; its cross-reference points
  to the A3 fix in 0.13.6.
- CMD execution was not reproduced on Windows in this environment; the parser
  and gate fail-closed path are covered by tests.
- Shell constructs that are not recognized as dynamic may still need explicit
  `sources[]`; the gate does not claim a complete shell interpreter.
- Wrappers whose dependencies cannot be resolved still need declared `sources[]`.
- Signed notes without gate coverage are still rejected.
- The composite action does not accept signing keys and does not provide
  `--require-signature` natively.
- Sigstore keyless, in-toto, key rotation/revocation, and signing in
  `vouch check` remain open in #72.
- The Presencia pilot is at 6/30; this release is not pilot evidence.
- Marketplace remains deferred.

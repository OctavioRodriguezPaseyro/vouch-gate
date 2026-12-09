# Release 0.13.7 — brace and compound shell analysis

**Published:** 2026-12-09
**Tag:** `v0.13.7`
**Source commit:** `027200a857e15a0cf8f9f2747da8bfe2223d7c1a`
**Tag object:** `8eb81c09d415f4dc289b00ec5a5968657066e391`

## Identity

| Element                | Value                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------- |
| `package.json`         | `0.13.7`                                                                                          |
| `src/version.ts`       | `0.13.7`                                                                                          |
| `action.yml`           | default `0.13.7`                                                                                  |
| CLI SHA-256            | `7e30f68a03eade43c882fbbbcd0dfab4bc485445450f21bf87b3165f6ed5a949`                                |
| `dist/` tree SHA-256   | `3758b125576e9718d7c784074421c5a1898ef3e222063adddf943434d8753fcc`                                |
| `action.yml` SHA-256   | `3b53b7aaeb9600d7b6df4da46e5c6e17a276120cbb4244c6cc079afaa522e0b8`                                |
| `release.json` SHA-256 | `473d1bbcc155aa81cd9adb71032b0c911499615947d7e7d15969ba7dce68f18f`                                |
| npm tarball SHA-256    | `ecb28cd9b345074eee96ac2f08d0d98066cb47750b6834f78502fadbb534a1cf`                                |
| npm shasum (SHA-1)     | `b1340181f092718d41265c09a817855b0b1155a6`                                                        |
| npm integrity          | `sha512-ODYLCqwZagd/aqZf7iwiFJSf0fn3WEkxv+3TCvTMz/r999HdWI1qcBoCEVsn6nRUJ+UDsXFPu2/cvMvrmW1xKA==` |
| GitHub release         | https://github.com/OctavioRodriguezPaseyro/vouch-gate/releases/tag/v0.13.7                        |
| Provenance             | https://registry.npmjs.org/-/npm/v1/attestations/vouch-gate@0.13.7                                |

The `dist/` tree hash is the SHA-256 of the sorted `sha256sum` listing of the
files under `dist/`.

## Hash formats

`npm dist.shasum` is SHA-1; `npm tarball SHA-256` is SHA-256. The published
0.13.7 tarball has SHA-1 `b1340181f092718d41265c09a817855b0b1155a6` and SHA-256
`ecb28cd9b345074eee96ac2f08d0d98066cb47750b6834f78502fadbb534a1cf`.
`sha1sum` and `sha256sum` of the downloaded tarball match those values.

## Verification

| Check                   | Result                                                    |
| ----------------------- | --------------------------------------------------------- |
| `npm run ci`            | pass; 367 tests, including `format:check` and `schema`    |
| `npm run smoke`         | pass                                                      |
| `npm run release:check` | pass                                                      |
| `RELEASE-IDENTITY`      | pass at the tag commit (`027200a`)                        |
| release workflow        | pass; npm publish and provenance succeeded                |
| published tarball hash  | matches `release.json` (`ecb28cd9…`)                      |
| published `dist/cli.js` | matches `release.json` (`7e30f68a…`)                      |
| published `dist/` tree  | matches `release.json` (`3758b125…`)                      |
| `node dist/cli.js`      | prints `0.13.7`                                           |
| npm provenance          | SLSA provenance for `refs/tags/v0.13.7`, commit `027200a` |

## Included

- Bash brace expansion (`high{check,}.js`) marks check analysis incomplete.
- Compound shell operators (`;`, `|`, `&`, parentheses, redirections, newlines)
  mark check analysis incomplete.
- Required claims without `sources[]` fail with
  `CLAIM_INPUT_ANALYSIS_INCOMPLETE`; `sources[]` is the explicit escape hatch.
- Adds brace/compound parser and gate regressions and the
  `edit-brace-shell-check`/`edit-compound-shell-check` red-team scenarios.

## Compatibility and limits

- `GHSA-h8v3-frmq-rv88` was updated after publication to affected `<=0.13.6`
  and patched `0.13.7`.
- `GHSA-8q6g-5qp7-8wp2` remains the A1/A2 advisory; its cross-reference points
  to the A3 fix in 0.13.7.
- CMD execution was not reproduced on Windows in this environment; the parser
  and gate fail-closed path are covered by tests.
- The parser does not implement a complete shell interpreter; syntax it cannot
  resolve requires explicit `sources[]` and otherwise fails closed.
- Signed notes without gate coverage are still rejected.
- The composite action does not accept signing keys and does not provide
  `--require-signature` natively.
- Sigstore keyless, in-toto, key rotation/revocation, and signing in
  `vouch check` remain open in #72.
- The Presencia pilot is at 6/30; this release is not pilot evidence.
- Marketplace remains deferred.

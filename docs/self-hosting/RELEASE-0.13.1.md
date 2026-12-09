# Release 0.13.1 — security hardening

**Published:** 2026-12-09
**Tag:** `v0.13.1`
**Source commit:** `2113c60040eadc38d44ba4f525662e66f5683e01`
**Tag object:** `1f796d592091e33717c7b2e1f080a620ab10b96a`

## Identity

| Element                | Value                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------- |
| `package.json`         | `0.13.1`                                                                                          |
| `src/version.ts`       | `0.13.1`                                                                                          |
| `action.yml`           | default `0.13.1`                                                                                  |
| CLI SHA-256            | `7e30f68a03eade43c882fbbbcd0dfab4bc485445450f21bf87b3165f6ed5a949`                                |
| `dist/` tree SHA-256   | `9176d6560bb0db9c834af3294063f8d1048f625b50f8d4c9a6098d91b5fa86b2`                                |
| `action.yml` SHA-256   | `9a069aa405d8b9ccd74c45a6c2d32cd6880138295847946adb60cc195071b8b7`                                |
| `release.json` SHA-256 | `634a7fc74d257e23b8e8180656125c9599a89cb337283a7744cd238379d55902`                                |
| npm tarball SHA-256    | `f5e1666e6900c55926602702297d3501ee70f8d53d792ea010c6707c2b55112d`                                |
| npm shasum             | `7125c48289dbc28b9cc38a002089697db8622140`                                                        |
| npm integrity          | `sha512-f+RmzUExQEN8G49XEWrTzNnkXlMXFqBFeQOWRSbin0FDd7Hz6FYNeb03mk1ixN7WtOdr2liRKN1jrUKKGSUWfw==` |
| GitHub release         | https://github.com/OctavioRodriguezPaseyro/vouch-gate/releases/tag/v0.13.1                        |
| Provenance             | https://registry.npmjs.org/-/npm/v1/attestations/vouch-gate@0.13.1                                |

The `dist/` tree hash is the SHA-256 of the sorted `sha256sum` listing of the
files under `dist/`.

## Hash formats

`npm dist.shasum` is SHA-1; `npm tarball SHA-256` is SHA-256. The published
0.13.1 tarball has SHA-1 `7125c48289dbc28b9cc38a002089697db8622140` and SHA-256
`f5e1666e6900c55926602702297d3501ee70f8d53d792ea010c6707c2b55112d`.
`sha1sum` and `sha256sum` of the downloaded tarball match those values.

## Verification

| Check                   | Result                                                    |
| ----------------------- | --------------------------------------------------------- |
| `npm run ci`            | pass; 334 tests, including `format:check` and `schema`    |
| `npm run smoke`         | pass                                                      |
| `npm run release:check` | pass                                                      |
| `RELEASE-IDENTITY`      | pass at the tag commit (`2113c60`)                        |
| release workflow        | pass; npm publish and provenance succeeded                |
| published tarball hash  | matches `release.json` (`f5e1666e…`)                      |
| published `dist/cli.js` | matches `release.json` (`7e30f68a…`)                      |
| published `dist/` tree  | matches `release.json` (`9176d656…`)                      |
| `node dist/cli.js`      | prints `0.13.1`                                           |
| npm provenance          | SLSA provenance for `refs/tags/v0.13.1`, commit `2113c60` |

## Included

- Signed attestations cover the gate result. `vouch sign --gate` binds
  `gate_sha256`; `vouch attest` refuses signatures without gate coverage;
  `vouch verify --notes-ref` rejects a rewritten gate.
- The composite action no longer accepts signing keys. That job executes PR
  code; signing is documented as trusted-environment-only.
- Required claim inputs changed in the same PR are blocked with
  `CLAIM_INPUT_CHANGED_AT_BASE`.
- NUL-delimited diff parsing, binary-marked text counting, no implicit `HEAD~1`
  base fallback, process-group timeouts, sanitized review/console output,
  out-of-repo artifact rejection, strict top-level bundle keys, and Action input
  validation.
- Red-team suite 10/10, plus one documented hash-only gap
  (`rehash-unsigned-bundle`) closed by `--require-signature`.

## Compatibility and limits

- Signed notes created by 0.13.0 without `--gate` are rejected by
  `verify --notes-ref`. Re-sign with `vouch sign --gate .vouch/gate.json` and
  re-attest.
- The action signing inputs from 0.13.0 were removed. Do not pass signing keys to
  the composite action.
- Sigstore keyless, in-toto, key rotation/revocation, and signing in
  `vouch check` remain open in #72.
- The Presencia pilot is at 6/30, all `author_adjudicated`; this release is not
  pilot evidence.
- Marketplace remains deferred.

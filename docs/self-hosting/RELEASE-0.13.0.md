# Release 0.13.0 — signed evidence

**Published:** 2026-12-09
**Tag:** `v0.13.0`
**Source commit:** `7a0faf8c016cd4c10e265ab18298d4515f0344b7`
**Tag object:** `5d2f3ed269ee4f988a16561b693fa2737579d45a`

## Identity

| Element                | Value                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------- |
| `package.json`         | `0.13.0`                                                                                          |
| `src/version.ts`       | `0.13.0`                                                                                          |
| `action.yml`           | default `0.13.0`                                                                                  |
| CLI SHA-256            | `7052d0d1de66bb1f95e017b7fe1500239294e84278ea3c23af242ca19ea371a0`                                |
| `dist/` tree SHA-256   | `601d336a30fd6f99437155013ac1c6fce3a6a301cdce694e9f57af322adfc6df`                                |
| `action.yml` SHA-256   | `f73ec4032629d7c3e441b22442ee79da3608fae4bff910cba7cb52414e01e13f`                                |
| `release.json` SHA-256 | `dccda1f03369cae51f97fc11a327560227cb4522e014ab732a7661d31231f5f2`                                |
| npm tarball SHA-256    | `e55dad04637da7e610c24f1233f35da7affa09d23d3719c74aa490bc432d811c`                                |
| npm shasum             | `49fb65c7eb3601a3902b8c4e992d959a28cf0998`                                                        |
| npm integrity          | `sha512-h1VihAjvwQjU/42Bm3vE9tYHjIH6KWtICbAakQ88LBhjuvjzmA2RnY4ZkDswOk35Ujy0wkjZYGPxjHlMBD0A5A==` |
| GitHub release         | https://github.com/OctavioRodriguezPaseyro/vouch-gate/releases/tag/v0.13.0                        |
| Provenance             | https://registry.npmjs.org/-/npm/v1/attestations/vouch-gate@0.13.0                                |

The `dist/` tree hash is the SHA-256 of the sorted `sha256sum` listing of the
files under `dist/`.

## Verification

| Check                   | Result                                                    |
| ----------------------- | --------------------------------------------------------- |
| `npm run ci`            | pass; 319 tests, including `format:check` and `schema`    |
| `npm run smoke`         | pass                                                      |
| `npm run release:check` | pass                                                      |
| `RELEASE-IDENTITY`      | pass at the tag commit (`7a0faf8`)                        |
| release workflow        | pass; npm publish and provenance succeeded                |
| published tarball hash  | matches `release.json` (`e55dad04…`)                      |
| published `dist/cli.js` | matches `release.json` (`7052d0d1…`)                      |
| published `dist/` tree  | matches `release.json` (`601d336a…`)                      |
| `node dist/cli.js`      | prints `0.13.0`                                           |
| npm provenance          | SLSA provenance for `refs/tags/v0.13.0`, commit `7a0faf8` |

## Included

- `vouch sign`: detached Ed25519 signature over the bundle id, commit, and
  signer key.
- `vouch verify --signature --trust-key` and `vouch gate --require-signature`.
- `vouch attest` embeds the verified signature in the git note;
  `vouch verify --notes-ref --trust-key` verifies it.
- Composite action inputs `sign-key`, `trust-key`, and `require-signature`.
- Red-team suite 10/10, including a rehashed signed bundle.
- `docs/signing.md`: key generation, trust model, CI sketch, and limits.

## Compatibility and limits

- Additive release; the evidence bundle wire format is unchanged. Signatures are
  detached and optional.
- Unsigned bundles remain hash-only. `vouch gate` warns; production CI should
  use `--require-signature`.
- Sigstore keyless, in-toto export, key rotation/revocation, and signing in
  `vouch check` remain open in #72.
- The Presencia pilot is at 6/30, all `author_adjudicated`; notes for #223, #219,
  and #227 are trivial (`base == commit`); #225, #226, and #230 have no note.
  This release is not pilot evidence.
- Marketplace remains deferred.

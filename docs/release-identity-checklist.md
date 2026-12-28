# Release identity checklist — vouch-gate / Marketplace

**Status:** npm and GitHub releases are published; Marketplace remains deferred. Do not publish to Marketplace.

## Current state

| Element                  | Current state               |
| ------------------------ | --------------------------- |
| `action.yml` default     | `0.14.0`                    |
| Documentation references | `0.14.0` / tag `v0.14.0`    |
| npm `latest`             | `0.14.0`                    |
| Frozen pilot build       | `35c0d43`, CLI `ddc6a404…`  |
| Release base             | `fa7685d`, version `0.14.0` |
| Tag `v0.3.0`             | `7ace507`, CLI `f2551540…`  |
| Tag `v0.3.1`             | `23368e8`, CLI `8667691f…`  |
| Tag `v0.5.0`             | `cb24d24`, CLI `aaaff5e4…`  |
| Tag `v0.6.0`             | `e981348`, CLI `b79474bf…`  |
| Tag `v0.7.0`             | `4bd903f`, CLI `b79474bf…`  |
| Tag `v0.8.0`             | `6734780`, CLI `b79474bf…`  |
| Tag `v0.9.0`             | `bdb1c26`, CLI `cc85392d…`  |
| Tag `v0.10.0`            | `d6d46e3`, CLI `f8b56edd…`  |
| Tag `v0.10.1`            | `342229e`, CLI `f8b56edd…`  |
| Tag `v0.11.0`            | `80005ff`, CLI `9f9054ac…`  |
| Tag `v0.11.1`            | `7d0b609`, CLI `9f9054ac…`  |
| Tag `v0.11.2`            | `3a967cd`, CLI `6f8119ca…`  |
| Tag `v0.12.0`            | `8c266ea`, CLI `c0dc1d6c…`  |
| Tag `v0.12.1`            | `a77b90a`, CLI `0367efb3…`  |
| Tag `v0.12.2`            | `0026894`, CLI `0367efb3…`  |
| Tag `v0.12.3`            | `deadf9a`, CLI `99c6085d…`  |
| Tag `v0.13.0`            | `5d2f3ed`, CLI `7052d0d1…`  |
| Tag `v0.13.1`            | `1f796d5`, CLI `7e30f68a…`  |
| Tag `v0.13.2`            | `8441eb0`, CLI `7e30f68a…`  |
| Tag `v0.13.3`            | `9bf4acd`, CLI `7e30f68a…`  |
| Tag `v0.13.4`            | `ec1cab9`, CLI `7e30f68a…`  |
| Tag `v0.13.5`            | `7df98e1`, CLI `7e30f68a…`  |
| Tag `v0.13.6`            | `cf8d2bc`, CLI `7e30f68a…`  |
| Tag `v0.13.7`            | `8eb81c0`, CLI `7e30f68a…`  |
| Tag `v0.14.0`            | `539ccd4`, CLI `77a3f035…`  |

The `0.14.0` release identity is published on npm and GitHub with provenance. See [`self-hosting/RELEASE-0.14.0.md`](self-hosting/RELEASE-0.14.0.md) for the manifest. The `0.13.7`, `0.13.6`, `0.13.5`, `0.13.4`, `0.13.3`, `0.13.2`, `0.13.1`, `0.13.0`, `0.12.3`, `0.12.2`, `0.12.1`, `0.12.0`, `0.11.2`, `0.11.1`, `0.11.0`, `0.10.1`, `0.10.0`, `0.9.0`, `0.8.0`, `0.7.0`, `0.6.0`, and `0.5.0` identities remain in their release manifests. `npm run release:check` runs in CI, and tag pushes run the full release-identity check; see [`release-consistency.md`](release-consistency.md). Marketplace remains deferred.

`npm dist.shasum` is SHA-1; the tarball SHA-256 in `release.json` is a different
value. Record both explicitly and verify them with `sha1sum` and `sha256sum`.

## Required release identity

1. One unambiguous source commit.
2. A semantic tag pointing to that commit.
3. An npm package generated from that same commit.
4. `action.yml` selecting the correct version.
5. README, installation guide, and examples consistent with that version.
6. End-to-end test from a clean consumer repository.
7. Package and CLI hashes published in a provenance manifest.

## Required end-to-end checks

The consumer-repo test must verify behavior, not just exit code zero:

- `expect.code` is honored and a mismatch fails the gate.
- Calibration is reported as **configured** before `run` and **executed/calibrated** after it.
- Scanner errors and claim failures remain distinct.
- Advisories and inventory do not become claim failures.
- The PR comment path works with the workflow token and does not duplicate comments.
- Evidence artifacts upload correctly.
- The action works from a pinned tag and from a pinned commit.
- The CLI version printed by the action matches the release manifest.

## Provenance manifest

For the release, publish SHA-256 values for at least:

- npm tarball;
- `dist/cli.js`;
- `action.yml`;
- the exact source commit;
- the tag object.

## Gate

Do not start the release until:

- the independent human review of the OpenCode sample is complete;
- the pilot report has been written with its limitations;
- a release is explicitly authorized;
- the npm publication freeze is lifted for that release.

The frozen pilot remains on `35c0d43` / `ddc6a404…`; the tracker remains operational separately; Marketplace remains deferred.

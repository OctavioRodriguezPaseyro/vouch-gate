# Release 0.3.0 — identity preparation

**Status:** historical 0.3.0 release. Superseded by `0.3.1` (`RELEASE-0.3.1.md`) for the `require_label` honesty fix. Merged locally at `7ace507`; not pushed or published.

## Identity

| Item                   | Value                                                                     |
| ---------------------- | ------------------------------------------------------------------------- |
| Branch                 | `release/0.3.0`                                                           |
| Base                   | `55817bf`                                                                 |
| Release commit         | `7ace507`                                                                 |
| Tag                    | `v0.3.0` (local annotated tag)                                            |
| Declared version       | `0.3.0`                                                                   |
| CLI SHA-256            | `sha256:f25515403dc8e311b15072ac0533cb3952fde3924fb0601134526c591e91929a` |
| `release.json` SHA-256 | `b712c2cf70ef15e4fd343dbe2b55488929794f8845aae036404141f6497df166`        |
| Node                   | `v24.22.1`                                                                |

## Changes

- `package.json` and `package-lock.json` to `0.3.0`.
- `src/version.ts` to `0.3.0`.
- `action.yml` default to `0.3.0`.
- `src/commands/init.ts` workflow to `vouch-gate@0.3.0`.
- `docs/github-action.md` and `RELEASING.md` examples to `0.3.0`.
- `README.md` status to `0.3.0`.
- `CHANGELOG.md` `0.3.0` entry.
- New `release.json` with version, tag, CLI SHA-256, Node version, and build time.

## Verification

| Check                         | Result   |
| ----------------------------- | -------- |
| `npm run ci`                  | pass     |
| `npm run schema`              | pass     |
| `git diff --exit-code schema` | no diff  |
| `npm run smoke`               | pass     |
| `npm run format:check`        | pass     |
| `RELEASE-IDENTITY` check      | **pass** |

The check confirms:

```text
package_version: 0.3.0
lock_version: 0.3.0
source_version: 0.3.0
action_version: 0.3.0
tag: v0.3.0
tag_commit == HEAD
cli_sha256 == recorded_cli_sha256
release_manifest: true
```

## Self-hosting verification

The 0.3.0 promotion dry run gives **7/7 claims pass, 7/7 calibrated**, gate pass, review PASS, and bundle verified. See `PROMOTION-DRY-RUN-0.3.0.md`.

## What is not done

- Not pushed to origin.
- Not published to npm.
- Marketplace not updated.
- The active `.vouch` trust base is unchanged; the self-hosting claims are still proposals.

## Next

1. Owner reviews the local merge.
2. Owner decides whether to push the tag and publish npm.
3. The self-hosting promotion dry run with `0.3.0` gives 7/7; the clean trust-base branch is `self-hosting/promote-v0-clean` at `7bb0924`.
4. Approve the trust-base promotion separately; see `PROMOTION-PR-0.3.0.md`.

## Limits

- A local tag is not a published release.
- The CLI hash is recorded in `release.json`, not signed.
- npm provenance and GitHub release publication remain separate steps.

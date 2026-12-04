# Release 0.3.1 — require_label honesty

**Status:** merged locally at `04e3d98` using the recorded bootstrap exception. Not pushed, not published. Marketplace remains deferred.

## Identity

| Item                            | Value                                                                     |
| ------------------------------- | ------------------------------------------------------------------------- |
| Branch                          | `fix/require-label-honesty`                                               |
| Base                            | `7ace507` (`main`, tag `v0.3.0`)                                          |
| Product fix commit              | `3fa945b`                                                                 |
| Trust-base compatibility commit | `23368e8`                                                                 |
| Release commit / HEAD           | `23368e8`                                                                 |
| Tag                             | `v0.3.1` (local annotated tag)                                            |
| Declared version                | `0.3.1`                                                                   |
| CLI SHA-256                     | `sha256:8667691f2b7b2a0458213831dee3a75a544c9f6e96bdd5de49cec07da2ad2954` |
| `release.json` SHA-256          | `795acc6578291bb73e9e07512ab3e8082cffb98f250f79812ce01349ce9f5d28`        |
| Node                            | `v24.22.1`                                                                |

## Why this release exists

`policy.claim_changes.require_label` was declared but never read by the CLI. Leaving it in the active configuration created a false control: the policy appeared to require a GitHub label, but the gate did not enforce it. The 0.3.0 documentation noted the gap; 0.3.1 removes the false affordance.

## Changes

### Product

- `PolicySchema` now treats `require_label` as optional with no default.
- `vouch validate` fails explicitly when `require_label` is present:
  `policy.claim_changes.require_label is declared but not enforced by Vouch; the CLI does not read GitHub labels.`
- `vouch init` no longer scaffolds the field.
- Default policy examples in `docs/gate-rules.md` and `docs/pilot/three-claims.md` no longer show it.
- `examples/lean`, `examples/reconciliation`, and `bench/sandbox` policies no longer declare it.
- The JSON schema is regenerated; the field is optional and has no default.
- Version, Action default, install docs, and `release.json` move to `0.3.1`.

### Trust-base compatibility

- `.vouch/policy.yaml` no longer declares `require_label`.
- `.vouch/checks/lib/meta.mjs` no longer writes it into synthetic repositories.
- The existing three meta-claims still pass under the new CLI.

This compatibility change is in the prerequisite branch because merging the product fix alone would leave the active self-check configuration invalid. It is still a trust-base change and needs the same owner review.

## Verification

| Check                         | Result                                                |
| ----------------------------- | ----------------------------------------------------- |
| `npm run ci`                  | pass — typecheck, 60 tests, build                     |
| `npm run schema`              | pass                                                  |
| `git diff --exit-code schema` | no diff                                               |
| `npm run smoke`               | pass                                                  |
| `npm run format:check`        | pass                                                  |
| `vouch validate`              | 3 claims, 3 selected, 3 calibration blocks configured |
| `vouch run --base HEAD`       | 3/3 pass, 3/3 calibrated                              |
| `vouch gate`                  | pass, no findings                                     |
| `vouch verify`                | pass, bundle `sha256:c947ae2f…`                       |
| `RELEASE-IDENTITY`            | pass                                                  |
| CLI `--version`               | `0.3.1`                                               |

The release identity check confirms:

```text
package_version: 0.3.1
lock_version: 0.3.1
source_version: 0.3.1
action_version: 0.3.1
tag: v0.3.1
tag_commit == HEAD
cli_sha256 == recorded_cli_sha256
release_manifest: true
```

## What is not done

- Not pushed to origin.
- Not published to npm.
- Marketplace not updated.
- The seven-claim promotion is a separate stacked branch; it is not merged.
- No shadow mode has started.

## Execution

1. The owner approved the prerequisite and the promotion after reviewing the explicit `require_label` failure and the bootstrap procedure.
2. The prerequisite was merged locally first (`23368e8`).
3. The promotion was merged locally as a fast-forward at `04e3d98`.
4. Post-merge verification at `04e3d98`: `vouch validate` pass, `vouch run --base HEAD` 7/7, `vouch gate` pass, `vouch review` PASS, `vouch verify` pass (`sha256:ec2f2ec9…`).
5. Approval record: `../approvals/0.3.1-first-wave.md`.
6. Shadow mode remains a separate milestone.

## Limits

- A local tag is not a published release.
- The CLI hash is recorded in `release.json`, not signed.
- Removing `require_label` does not implement approval metadata; approval remains external until `NO-SELF-APPROVAL` has a real check.
- npm provenance and Marketplace alignment remain separate steps.

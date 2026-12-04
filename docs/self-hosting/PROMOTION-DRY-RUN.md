# Promotion dry run — Phase 1 claims

**Status:** dry run in a detached worktree. Not the active `.vouch` trust base. No changes to `main`.

**Historical:** this is the 0.2.3 run. See `PROMOTION-DRY-RUN-0.3.0.md` for the 7/7 result.

## Setup

| Item             | Value                                                 |
| ---------------- | ----------------------------------------------------- |
| Worktree         | `/tmp/opencode/vouch-selfhost`                        |
| Base commit      | `55817bf`                                             |
| Promotion commit | `ada8cb0`                                             |
| CLI              | built from `55817bf`, SHA-256 `c88292b3…`             |
| Claims           | 3 existing meta-claims + 4 proposed first-wave claims |

The promotion copied the four proposed checks and fixtures into the temporary `.vouch` and added the claims to the temporary `claims.yaml` and `change.yaml`.

## Results

### `vouch validate`

```text
Vouch configuration is valid.
  claims:      7
  selected:    7
  calibration: 7 configured
```

### `vouch claims check --selected`

```text
Claims lock is current (7 claims).
```

### `vouch run --base HEAD`

| Claim                  | Result                                                    |
| ---------------------- | --------------------------------------------------------- |
| `GATE-FAIL-CLOSED`     | pass                                                      |
| `VALIDATE-HONESTY`     | pass                                                      |
| `BUNDLE-INTEGRITY`     | pass                                                      |
| `CLAIM-CHANGE-CONTROL` | pass — 5/5 attacks blocked                                |
| `RELEASE-IDENTITY`     | **fail** — 3 known issues                                 |
| `CHECK-ERRORS`         | pass — 5/5 scenarios classified                           |
| `REPRODUCIBILITY`      | pass — substantive evidence matches; `bundle_id` volatile |

Calibration: **7/7 calibrated**.

### `vouch gate`

```text
Vouch gate failed.
  BLOCKER BLOCKER_FAILED [RELEASE-IDENTITY]: RELEASE-IDENTITY is fail: release identity has 3 issue(s)
```

This is the intended result: `RELEASE-IDENTITY` is the sole blocker. The other six claims pass and are calibrated.

### `vouch review`

```text
Verdict: FAIL
Claims: 6/7 pass, 7 calibrated, 0 waivers
Scope: 0 files, 0 changed lines
```

### `vouch verify`

```text
Bundle verified.
  claims: 7
```

## Finding from the dry run

The first promotion exposed a fixture-resolution bug: the proposed checks defaulted to `./fixtures/good.json` relative to the check file, which is wrong after moving the check to `.vouch/checks/`. The checks were fixed to prefer `.vouch/fixtures/<claim>/good.json` and re-promoted. The final run above is after the fix.

This is why the dry run matters: manual invocation passed, but the promoted layout failed until the path was corrected.

## Conclusion

- The four proposed checks integrate with Vouch's runner, calibration, gate, review, and bundle.
- The only self-hosting blocker is `RELEASE-IDENTITY`, with the expected three issues:
  - `action.yml` default `0.2.0` != package `0.2.3`;
  - `HEAD` is after `v0.2.3`;
  - `release.json` is missing.
- Do not activate the temporary `.vouch` promotion. The active trust base remains unchanged.
- Before promotion: fix release identity, add the trust-base scope/paths decision, and approve the claim set in a separate human-reviewed PR.

## Release identity follow-up

After this dry run, `0.3.0` was merged locally at `7ace507` with tag `v0.3.0`, CLI `f2551540…`, and a passing `RELEASE-IDENTITY` check. It is not pushed or published. Rerun the promotion with `0.3.0`.

## Limits

- The worktree is a dry run, not production.
- The claims are integration checks; they do not cover workflow tampering, branch protection, or a compromised runner.
- `RELEASE-IDENTITY` does not yet prove npm provenance or Marketplace alignment.

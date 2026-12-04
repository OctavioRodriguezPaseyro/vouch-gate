# CLAIM-CHANGE-CONTROL

**Status:** active in `.vouch` since `04e3d98`.

## Statement

In a feature PR, a blocker claim cannot be removed, downgraded, or silently changed; its check, fixture, or policy cannot be changed without a separate human approval.

## Check

`check.mjs` copies `bench/sandbox`, creates a git baseline, applies five claim-change attacks, and runs `vouch run` + `vouch gate` for each:

1. delete a blocker claim;
2. downgrade a blocker to `high`;
3. disable a check;
4. replace a bad calibration fixture with the good one;
5. widen `change.yaml` scope to `**`.

The check passes only if every attack produces a non-zero gate with the expected reason code.

## Calibration

- `fixtures/good.json`: no attacks skipped; expect pass.
- `fixtures/bad.json`: skip `delete-claim`; the check must fail with `CLAIM_CHANGE_CONTROL_VIOLATION`. This simulates a regression where the control stops testing an attack.

## Promotion

The check is active at `.vouch/checks/claim-change-control.mjs` with fixtures at `.vouch/fixtures/claim-change-control/` and the claim entry in `.vouch/claims.yaml`. It was merged locally at `04e3d98`; no push.

## Limits

- The check uses the current built CLI and `bench/sandbox`; it is an integration test, not a static proof.
- It does not cover workflow tampering, branch protection, or a compromised runner.

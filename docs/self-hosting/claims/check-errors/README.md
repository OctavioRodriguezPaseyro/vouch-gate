# CHECK-ERRORS

**Status:** active in `.vouch` since `04e3d98`.

## Statement

A check that times out, cannot run, reports a status inconsistent with its exit code, or exits with an unknown code is an error, never a pass.

## Check

`check.mjs` creates a fresh temporary repo per scenario and runs `vouch run --base HEAD`:

| Scenario             | Expected                                                      |
| -------------------- | ------------------------------------------------------------- |
| `timeout`            | `error` / `CHECK_LAUNCH_ERROR` / summary contains `timed out` |
| `unrunnable-command` | `error` / `CHECK_ERROR`                                       |
| `result-mismatch`    | `error` / `CHECK_RESULT_MISMATCH`                             |
| `unknown-exit`       | `error` / `CHECK_ERROR`                                       |
| `stderr-fail`        | `fail` / summary contains `boom`                              |

The check passes only if every scenario matches.

## Calibration

- `fixtures/good.json`: no scenario skipped; pass.
- `fixtures/bad.json`: skip `timeout`; must fail with `CHECK_ERROR_HANDLING_VIOLATION`.

## Promotion

The check is active at `.vouch/checks/check-errors.mjs` with fixtures at `.vouch/fixtures/check-errors/`. It was merged locally at `04e3d98`; no push.

## Limits

- Integration test against the built CLI; not a proof that every check engine reports errors correctly.
- The process-tree cleanup on timeout remains a separate reliability item.

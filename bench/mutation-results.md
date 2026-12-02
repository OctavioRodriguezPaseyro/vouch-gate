# Input mutation results

Generated against the sandbox and reconciliation example. Each mutation records the
check hash, fixture hash, mutated fixture, expected reason, and observed result.

| Target / class | Generated | Executed | Rejected | Rejected for expected reason | Escaped | Error | Unverified reason |
|---|---:|---:|---:|---:|---:|---:|---:|
| reconciliation:semantic | 2 | 2 | 2 | 2 | 0 | 0 | 0 |
| reconciliation:structural | 2 | 2 | 2 | 2 | 0 | 0 | 0 |
| reconciliation:syntax | 1 | 0 | 0 | 0 | 0 | 1 | 0 |
| role-integrity:semantic | 7 | 7 | 7 | 7 | 0 | 0 | 0 |
| role-integrity:syntax | 1 | 0 | 0 | 0 | 0 | 1 | 0 |

## Individual results

| Target | Mutation | Class | Expected | Observed | Reason verified | Outcome |
|---|---|---|---|---|---|---|
| role-integrity | missing-id | semantic | fail | fail | yes | detected |
| role-integrity | blank-id | semantic | fail | fail | yes | detected |
| role-integrity | duplicate-id | semantic | fail | fail | yes | detected |
| role-integrity | invalid-date-format | semantic | fail | fail | yes | detected |
| role-integrity | impossible-calendar-date | semantic | fail | fail | yes | detected |
| role-integrity | missing-precision | semantic | fail | fail | yes | detected |
| role-integrity | missing-source | semantic | fail | fail | yes | detected |
| role-integrity | malformed-json | syntax | error | error | no | expected_error |
| reconciliation | dashboard-total-mismatch | semantic | fail | fail | yes | detected |
| reconciliation | empty-source | semantic | fail | fail | yes | detected |
| reconciliation | missing-dashboard-total | structural | fail | fail | yes | detected |
| reconciliation | source-row-missing-amount | structural | fail | fail | yes | detected |
| reconciliation | malformed-json | syntax | error | error | no | expected_error |

`escaped` means the check passed a fixture that should have failed. `unverified` means the check failed but not for the expected reason. `error` is not counted as detection.


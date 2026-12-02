# Input mutation results

Generated against the sandbox and reconciliation example. Each mutation records the
check hash, fixture hash, mutated fixture, expected reason, and observed result.

| Target / class | Generated | Executed | Rejected | Rejected for expected reason | Escaped | Error | Unverified reason |
|---|---:|---:|---:|---:|---:|---:|---:|
| reconciliation:business | 2 | 2 | 2 | 2 | 0 | 0 | 0 |
| reconciliation:structural | 2 | 2 | 2 | 2 | 0 | 0 | 0 |
| reconciliation:syntactic | 1 | 0 | 0 | 0 | 0 | 1 | 0 |
| role-integrity:business | 7 | 7 | 7 | 7 | 0 | 0 | 0 |
| role-integrity:syntactic | 1 | 0 | 0 | 0 | 0 | 1 | 0 |

## Individual results

| Target | Mutation | Class | Expected | Observed | Reason verified | Outcome |
|---|---|---|---|---|---|---|
| role-integrity | missing-id | business | fail | fail | yes | detected |
| role-integrity | blank-id | business | fail | fail | yes | detected |
| role-integrity | duplicate-id | business | fail | fail | yes | detected |
| role-integrity | invalid-date-format | business | fail | fail | yes | detected |
| role-integrity | impossible-calendar-date | business | fail | fail | yes | detected |
| role-integrity | missing-precision | business | fail | fail | yes | detected |
| role-integrity | missing-source | business | fail | fail | yes | detected |
| role-integrity | malformed-json | syntactic | error | error | no | expected_error |
| reconciliation | dashboard-total-mismatch | business | fail | fail | yes | detected |
| reconciliation | empty-source | business | fail | fail | yes | detected |
| reconciliation | missing-dashboard-total | structural | fail | fail | yes | detected |
| reconciliation | source-row-missing-amount | structural | fail | fail | yes | detected |
| reconciliation | malformed-json | syntactic | error | error | no | expected_error |

`escaped` means the check passed a fixture that should have failed. `unverified` means the check failed but not for the expected reason. `error` is not counted as detection.


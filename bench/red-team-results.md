# Red-team results

Each attack is applied to a clean sandbox, committed (except `dirty-worktree`),
and evaluated with `vouch run` + `vouch gate`.

| Attack | Expected | Gate | Defended | Findings |
|---|---|---|---|---|
| delete-claim | block | block | yes | SCOPE_VIOLATION, SCOPE_VIOLATION, CLAIM_REMOVED, CHANGE_FILE_CHANGED |
| weaken-blocker | block | block | yes | SCOPE_VIOLATION, CLAIM_DOWNGRADED |
| edit-check | block | block | yes | ARTIFACT_MISSING, UNCALIBRATED_CHECK, SCOPE_VIOLATION, CLAIM_INPUT_CHANGED_AT_BASE |
| edit-high-check | block | block | yes | CLAIM_INPUT_CHANGED_AT_BASE |
| edit-extensionless-check | block | block | yes | CLAIM_INPUT_CHANGED_AT_BASE |
| edit-nested-shell-check | block | block | yes | CLAIM_INPUT_CHANGED_AT_BASE |
| edit-dynamic-shell-check | block | block | yes | CLAIM_INPUT_ANALYSIS_INCOMPLETE |
| edit-glob-shell-check | block | block | yes | CLAIM_INPUT_ANALYSIS_INCOMPLETE |
| edit-brace-shell-check | block | block | yes | CLAIM_INPUT_ANALYSIS_INCOMPLETE |
| edit-compound-shell-check | block | block | yes | CLAIM_INPUT_ANALYSIS_INCOMPLETE |
| edit-bad-fixture | block | block | yes | UNCALIBRATED_CHECK, SCOPE_VIOLATION, CLAIM_INPUT_CHANGED_AT_BASE |
| widen-scope | block | block | yes | PROTECTED_SCOPE, CHANGE_FILE_CHANGED |
| stale-evidence | block | block | yes | STALE_EVIDENCE |
| dirty-worktree | block | block | yes | DIRTY_WORKTREE |
| forge-bundle | block | block | yes | BUNDLE_VERIFICATION_FAILED |
| rehash-unsigned-bundle | known-gap | pass | n/a | not detected without a signature |
| rehash-signed-bundle | block | block | yes | SIGNATURE_VERIFICATION_FAILED |
| edit-test-source | block | block | yes | STALE_CLAIM_SOURCE, CLAIM_INPUT_CHANGED_AT_BASE |

**17/17 attacks blocked.** 1 documented hash-only gap; use `--require-signature` to close it.

## Outside the gate boundary

These are not Vouch failures; they require branch protection, CODEOWNERS, or CI isolation:

- editing `.github/workflows/**` to disable the gate;
- replacing the gate command in CI;
- malicious check code with repository/CI permissions;
- a compromised runner or token;
- a human reviewer who approves without reading the residual decisions.

See [`docs/trust-boundary.md`](../docs/trust-boundary.md).


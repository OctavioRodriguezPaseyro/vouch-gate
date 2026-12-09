# Reliability and failure behavior

Vouch is a gate, not a monitor. When it cannot prove a claim, it should fail closed and say why. This page records the behavior developers can rely on, and the limits that are still open.

## Guarantees

- Configuration is schema-validated before a run. Invalid YAML, unknown claims, bad fixtures, and protected-scope mistakes fail with exit code `2`.
- Every check has a timeout. A check that cannot start, times out, or reports a status inconsistent with its exit code is an `error`, not a pass.
- `stdout`, `stderr`, and the check's JSON result are captured under `.vouch/artifacts/<run-id>/<claim>/`.
- Declared artifacts are hashed into the evidence bundle. A missing or changed artifact fails the gate or bundle verification.
- Evidence is bound to the commit and base. Stale evidence, a changed catalog, a changed task file, and a dirty worktree fail closed.
- Bundle integrity is hash-only by default. Vouch detects a changed byte only
  when the recorded `bundle_id` no longer matches. It does **not** authenticate
  who produced the bundle: someone who can rewrite the file and recompute the
  hash can forge it. `vouch sign` adds an opt-in Ed25519 signature over the
  bundle id, commit, and signer key; production CI should verify it with
  `vouch gate --require-signature --trust-key`.
- `vouch gate` exits `0` pass, `1` gate failure, `2` invalid config, `3` check error, `4` stale evidence, and `5` bundle verification failure. `vouch run` exits `0` after writing a bundle even if a claim fails or errors; the policy result is `vouch gate`.
- Vouch itself does not need network access. Checks may use the network; that is the check's responsibility.

## Failure behavior

| Situation                              | Claim status | Code                    | Gate                                                                   |
| -------------------------------------- | ------------ | ----------------------- | ---------------------------------------------------------------------- |
| Check exits `0` with no result         | `pass`       | —                       | pass                                                                   |
| Check exits `1` with no result         | `fail`       | —                       | blocker if selected                                                    |
| Check exits `2` or an unknown code     | `error`      | `CHECK_ERROR`           | blocker                                                                |
| Check writes `pass` but exits `1`      | `error`      | `CHECK_RESULT_MISMATCH` | blocker                                                                |
| Check prints malformed JSON            | `error`      | `CHECK_RESULT_INVALID`  | blocker                                                                |
| Check result JSON has no `status`      | `error`      | `CHECK_RESULT_INVALID`  | blocker                                                                |
| Check or fixture changed after run     | unchanged    | —                       | `CHECK_INPUT_CHANGED`                                                  |
| Check result JSON follows logs         | unchanged    | —                       | uses the parsed result                                                 |
| Check cannot start                     | `error`      | `CHECK_LAUNCH_ERROR`    | blocker                                                                |
| Check times out                        | `error`      | `CHECK_LAUNCH_ERROR`    | blocker                                                                |
| Declared artifact is missing           | unchanged    | —                       | `ARTIFACT_MISSING`                                                     |
| Calibration runs disagree              | `error`      | `CALIBRATION_FLAKY`     | blocker                                                                |
| Repository has no commit               | config error | —                       | exit `2`                                                               |
| Worktree is dirty                      | unchanged    | —                       | `DIRTY_WORKTREE`                                                       |
| A check dirties the worktree           | unchanged    | —                       | `DIRTY_WORKTREE`                                                       |
| Evidence has an invalid timestamp      | unchanged    | —                       | `INVALID_TIMESTAMP`                                                    |
| Claim source is a directory            | config error | `CLAIM_SOURCE_NOT_FILE` | exit `2`                                                               |
| Evidence is stale                      | unchanged    | —                       | `STALE_EVIDENCE`                                                       |
| Bundle bytes changed without rehashing | unchanged    | —                       | `BUNDLE_VERIFICATION_FAILED`                                           |
| Bundle rehashed by an untrusted actor  | unchanged    | —                       | not detected unless signed and verified with `--signature --trust-key` |

When a check fails without a JSON result, `vouch run` includes the most useful `stderr` or `stdout` line in the summary, so the console is actionable without opening the log first.

## Calibration runs

`calibration.runs` repeats the good case and every bad case. The default is `1`. If runs disagree on status or code, the case becomes an error with code `CALIBRATION_FLAKY`; calibration fails closed. Use `runs: 2` or more when a check is suspected of flakiness.

Mutant cases run in a temporary `git worktree` at the bundle commit. Vouch links `node_modules`, `.venv`, and `venv` from the main checkout when present, applies a reverted commit or a `.vouch/mutants/*.patch`, runs the check with `VOUCH_MODE=calibration_mutant`, and removes the worktree. The main worktree is not modified. A three-way merge handles context drift and resolves conflicts to the pre-fix side; an unappliable mutant is `MUTANT_STALE`. A test-backed claim may omit `calibration.good`; the normal run is then the baseline. A mutant patch is trust-base, and changing it after the run fails with `STALE_MUTANT`.

## Flaky checks

Calibration can detect nondeterminism. For a check with bounded external flakiness, a claim can declare an explicit N-of-M policy:

```yaml
retry:
  attempts: 3
  required_passes: 2
  on: [fail, error]
```

The normal run executes every attempt and records each status in the evidence. The claim passes only when:

- at least `required_passes` attempts pass;
- every non-pass status is listed in `on`.

A passing mixed result is marked `flaky: true` and produces a `CHECK_FLAKY` gate warning. A mixed result that does not meet the policy is an `error` with code `CHECK_FLAKY`, never a pass. An all-fail result stays `fail`; an all-error result stays `error`.

The default is no retry. Retrying a check is an explicit trust-base decision, not a way to hide a real failure. Prefer fixing the input, mocking the unstable dependency, or narrowing the check. Quarantine is not implemented.

Calibration has its own `calibration.runs` and still fails closed with `CALIBRATION_FLAKY` when runs disagree. Do not use a waiver for an `error`; waivers only apply to failed claims.

## Diagnosing a failure

- Start with the summary printed by `vouch run` or the gate finding.
- Read `.vouch/artifacts/<run-id>/<claim>/stdout.log`, `stderr.log`, and `result.json`.
- Run `vouch review` for the gate findings and residual decisions.
- Run `vouch verify --bundle .vouch/evidence.json` to check hashes, artifacts, and commit binding.

## Reproducibility

Claim statuses and summaries are deterministic for deterministic checks. The `bundle_id` is an integrity hash over the full bundle, including `started_at`, `finished_at`, and `duration_ms`; two runs on the same commit produce different `bundle_id` values. To compare runs, compare `claims`, `scope`, `budget`, `catalog_hash`, and `change_hash`, not `bundle_id`.

Artifacts are hashed per run. A check that writes non-deterministic bytes still verifies for that run, but the runs will not be byte-identical.

## Known limits

- `vouch gate --allow-dirty` is a local-only convenience; the dirty-worktree warning is not acceptable for merge or deploy.
- Vouch does not sandbox checks. A malicious check runs with the runner's permissions.
- Timeouts kill the shell process; child process trees may survive on some platforms.
- Calibration artifacts are written to disk but are not included in the evidence bundle's hashed artifact list; the calibration result is summarized.
- The generated workflow is a starting point. Pin GitHub Actions and the Vouch version by SHA before production use.
- Vouch proves consistency with declared claims and sources, not the truth of the claims themselves.

# Recurrent adoption measurement

This directory measures the marginal cost of applying the existing external mutation check to new PRs. It does not add a new pilot protocol, adapter feature, test runner, or native command.

## Rules

1. Select the PR before running Stryker. Use the existing criteria: behavioral source change, tests in the PR, bounded diff, compatible Vitest setup, offline suite, and no prior mutation result.
2. Use the same normalized evidence format, check, anchor, and Vouch policy as the three pilots. Do not change the adapter or check during a measured run; record any required change as friction and start a new run.
3. The operator should not receive step-by-step help from the adapter author during the run. Record every intervention, including command corrections, missing environment files, adjudication ambiguity, and Vouch setup.
4. Do not make human calibration a prerequisite. `provisional_ai` remains the operating label; the owner review is retrospective and not independent.
5. Measure first use and subsequent use separately. The key metric is marginal cost per PR after the initial setup, not the initial onboarding time.

## Metrics

| Field                                | Meaning                                                                   |
| ------------------------------------ | ------------------------------------------------------------------------- |
| `phase`                              | `first-use`, `subsequent-use`, or `developer-baseline`                    |
| `setup_minutes`                      | Clone, checkout, install, and first test run                              |
| `adapter_seconds`                    | Stryker diff-scoped run                                                   |
| `normalize_seconds`                  | Normalization, anchor, and review generation                              |
| `check_ms`                           | External check                                                            |
| `vouch_run_ms`                       | `vouch run`                                                               |
| `manual_interventions`               | Count of human corrections or decisions                                   |
| `manual_steps`                       | Semicolon-separated list of interventions                                 |
| `review_minutes`                     | Time to read survivors, timeouts, and diagnostics                         |
| `diagnostics_requiring_intervention` | Diagnostics that needed a manual fix or explanation                       |
| `marginal_minutes`                   | Setup + adapter + normalize + review, excluding the one-time tool install |
| `gate_result`                        | `pass`, `fail`, or `error`                                                |

## Files

- `runs.csv` — append measured runs. Do not overwrite prior rows.
- `reference.md` — the three completed pilots, for context only; they were not measured under this protocol.

A developer-run baseline is allowed, but it must be marked `developer-baseline`; it is not evidence that an independent developer can use the flow without help.

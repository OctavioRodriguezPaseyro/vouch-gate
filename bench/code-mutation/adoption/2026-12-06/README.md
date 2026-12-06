# Recurrent adoption measurement

This directory measures the marginal cost of applying the existing external mutation check to new PRs. It does not add a new pilot protocol, adapter feature, test runner, or native command.

## Observation classes

Do not mix these populations in a single average:

| Class                  | What it measures                                                     |
| ---------------------- | -------------------------------------------------------------------- |
| `external_pilot`       | Whether the mechanism works in another repository                    |
| `developer_baseline`   | The cost of repeating it for the person who built the adapter        |
| `independent_adoption` | Whether another operator can use it without implementation knowledge |

The two Antfu PRs share repository, operator, and environment. They are not two independent pilots.

## Adoption verdict rule

Only an `external_user` can produce an independent-adoption verdict. The verdict is assigned from the recorded fields, not from the narrative of the run:

| operator_relationship    | assistance_level         | adoption_verdict                     |
| ------------------------ | ------------------------ | ------------------------------------ |
| `external_user`          | `self_served`            | `independent_self_served`            |
| `external_user`          | `documentation_assisted` | `independent_documentation_assisted` |
| `external_user`          | `developer_assisted`     | `external_use_developer_assisted`    |
| `author` or `maintainer` | any                      | `not_independent`                    |

`external_use_developer_assisted` is external use, but **not** independent onboarding. A run with any developer intervention cannot count as `self_served`; record the intervention time and use the assisted verdict.

Record `developer_interventions` and `developer_intervention_minutes` even when the intervention is small. Onboarding friction is the metric; hiding a five-minute fix would defeat the experiment.

These verdicts are pre-registered. Do not invent a new verdict after seeing the result.

## Rules

1. Select the PR before running Stryker. Use the existing criteria: behavioral source change, tests in the PR, bounded diff, compatible Vitest setup, offline suite, and no prior mutation result.
2. Use the same normalized evidence format, check, anchor, and Vouch policy as the three pilots. Do not change the adapter or check during a measured run; record any required change as friction and start a new run.
3. The operator should not receive step-by-step help from the adapter author during the run. Record every intervention, including command corrections, missing environment files, adjudication ambiguity, and Vouch setup.
4. Do not make human calibration a prerequisite. `provisional_ai` remains the operating label; the owner review is retrospective and not independent.
5. Measure first use and subsequent use separately. The key metric is marginal cost per PR after the initial setup.
6. Keep observed time and estimated time separate. Do not convert a review estimate into an exact measurement.

## Metrics

| Field                                | Meaning                                                                                                                  |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| `observation_class`                  | `external_pilot`, `developer_baseline`, or `independent_adoption`                                                        |
| `phase`                              | `first-use` or `subsequent-use`                                                                                          |
| `operator_relationship`              | `author`, `maintainer`, or `external_user`                                                                               |
| `assistance_level`                   | `self_served`, `documentation_assisted`, or `developer_assisted`                                                         |
| `adoption_verdict`                   | `not_independent`, `independent_self_served`, `independent_documentation_assisted`, or `external_use_developer_assisted` |
| `setup_minutes`                      | Clone, checkout, install, and first test run                                                                             |
| `adapter_seconds`                    | Stryker diff-scoped run                                                                                                  |
| `normalize_seconds`                  | Normalization, anchor, and review generation                                                                             |
| `check_ms`                           | External check                                                                                                           |
| `vouch_run_ms`                       | `vouch run`                                                                                                              |
| `manual_interventions`               | Count of human corrections or decisions                                                                                  |
| `manual_steps`                       | Semicolon-separated list of interventions                                                                                |
| `developer_interventions`            | Count of interventions by the adapter author/developer                                                                   |
| `developer_intervention_minutes`     | Time the developer spent helping; record small fixes too                                                                 |
| `review_minutes`                     | Time to read survivors, timeouts, and diagnostics; mark whether estimated                                                |
| `diagnostics_requiring_intervention` | Diagnostics that needed a manual fix or explanation                                                                      |
| `observed_minutes`                   | Machine path measured with timestamps                                                                                    |
| `estimated_minutes`                  | Observed path plus estimated setup/review time                                                                           |
| `time_basis`                         | How `observed_minutes` and `estimated_minutes` were derived                                                              |
| `gate_result`                        | `pass`, `fail`, or `error`                                                                                               |

## Next run: external operator

The next measurement should change one variable: the operator. Keep the Vitest setup.

- Choose a different Vitest repository with an active PR and tests.
- Record selection before running Stryker.
- The operator should use the existing documentation and check without help from the adapter author.
- Measure time to first valid evidence, manual interventions, configuration errors, interpretation time, error recovery, and the next-PR repetition cost.
- Record `operator_relationship=external_user` and the honest `assistance_level`.
- Record `developer_interventions` and `developer_intervention_minutes` even if the developer only answers one configuration question.
- Assign `adoption_verdict` from the pre-registered rule. `developer_assisted` is external use, not independent onboarding.
- Do not change the test runner in the same experiment. Runner support is a separate question with separate demand.

## Files

- `runs.csv` — append measured runs. Do not overwrite prior rows.
- `reference.md` — the three completed pilots, for context only; they were not measured under this protocol.

A developer-run baseline is allowed, but it must be marked `developer_baseline`; it is not evidence that an independent developer can use the flow without help.

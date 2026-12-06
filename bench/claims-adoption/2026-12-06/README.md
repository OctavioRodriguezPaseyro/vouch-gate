# Claims adoption measurement

This is the Vouch-side protocol for adopting Vouch claims in a foreign repository. It is separate from `bench/code-mutation/adoption/`; do not mix mutation-evidence runs with claims-onboarding runs.

## Scope

Measure whether a repository can introduce one Vouch claim, run it deterministically, and review the result without weakening its existing trust base.

The first experiment should protect one important guarantee, not many. Do not choose the easiest test; choose a guarantee the owner would defend.

## Claim selection

- A concrete business invariant, not a style or implementation detail.
- An existing test that checks it.
- Deterministic execution.
- No mandatory Redis, Mongo, or external service unless that dependency is explicitly part of the guarantee.
- A result the owner can interpret and approve.

If the existing test is flaky or environment-dependent, classify the baseline before using it as a claim. Do not convert a failure into a pass through an exception or waiver.

## Baseline classification

Record each pre-existing failure as one of:

- `reproducible_functional`: the same input fails consistently;
- `environmental`: missing service, variable, fixture, or permission;
- `flaky`: the same input changes result across controlled repetitions;
- `unknown`: not enough evidence.

Do not use a `flaky` or `environmental` check as the first critical claim until it can produce an interpretable result.

## Bootstrap

A repository without `.vouch/**` needs three distinct results:

1. **Self-validation:** `vouch validate` and a run against `HEAD` confirm the new configuration and checks work.
2. **Evaluation against `main`:** the bootstrap PR is evaluated as a change. The trust-base files may match a denied scope; record the result instead of weakening the policy.
3. **Bootstrap approval:** a human owner authorizes the new authority through a documented procedure. Vouch cannot self-authorize its own trust base.

Do not modify the policy or weaken scope to obtain a green bootstrap gate.

## Metrics

| Field                            | Meaning                                                          |
| -------------------------------- | ---------------------------------------------------------------- |
| `observation_class`              | `external_pilot`, `maintainer_trial`, or `independent_adoption`  |
| `phase`                          | `first-claim` or `subsequent-claim`                              |
| `operator_relationship`          | `author`, `maintainer`, or `external_user`                       |
| `assistance_level`               | `self_served`, `documentation_assisted`, or `developer_assisted` |
| `adoption_verdict`               | Same pre-registered rule as mutation adoption                    |
| `claim_id`                       | Stable claim identifier                                          |
| `claim_statement`                | The guarantee being protected                                    |
| `check_command`                  | Exact deterministic command                                      |
| `deterministic`                  | `yes`, `no`, or `unknown`                                        |
| `external_dependencies`          | Services or variables required                                   |
| `bootstrap_stage`                | `self_validation`, `main_evaluation`, or `bootstrap_approval`    |
| `bootstrap_result`               | Observed result for that stage                                   |
| `claim_created_minutes`          | Time to write the claim and check                                |
| `run_minutes`                    | Time to run and diagnose the claim                               |
| `review_minutes`                 | Time to interpret and approve; mark whether estimated            |
| `manual_interventions`           | Count and list of operator interventions                         |
| `developer_interventions`        | Count of adapter/author interventions                            |
| `developer_intervention_minutes` | Time the author spent helping, even if small                     |
| `gate_result`                    | `pass`, `fail`, or `error`                                       |

## Adoption verdict

Only an `external_user` can count as independent adoption:

| operator_relationship    | assistance_level         | adoption_verdict                     |
| ------------------------ | ------------------------ | ------------------------------------ |
| `external_user`          | `self_served`            | `independent_self_served`            |
| `external_user`          | `documentation_assisted` | `independent_documentation_assisted` |
| `external_user`          | `developer_assisted`     | `external_use_developer_assisted`    |
| `author` or `maintainer` | any                      | `not_independent`                    |

If the developer intervenes, the run cannot be `self_served`. Record the intervention time.

## Files

- `runs.csv` — append claims-adoption runs. Do not overwrite rows.
- `HANDOFF.md` — coordination note for integrations owned by another agent or person.

The mutation-evidence adoption registry is separate and remains at `bench/code-mutation/adoption/`.

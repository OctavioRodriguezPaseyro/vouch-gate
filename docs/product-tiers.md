# Product tiers

Vouch has more capabilities than a new team needs. Adopt it in levels; do not
treat every feature as a prerequisite.

| Level         | Responsibility                                        | Default? | Required to get value? |
| ------------- | ----------------------------------------------------- | -------- | ---------------------- |
| **Core**      | Claims, checks, evidence, scope, budget, gate, review | yes      | yes                    |
| **Assurance** | Calibration, compare, git-notes attestations          | opt-in   | no                     |
| **Research**  | Mutation testing, experiments, adoption measurements  | separate | no                     |

## Core: the smallest useful Vouch

```bash
vouch init
vouch validate
vouch run --base origin/main
vouch gate
vouch review
```

At this level you get:

- a human-owned claim catalog;
- deterministic commands as checks;
- a commit-bound evidence bundle;
- scope and diff-budget checks;
- a fail-closed gate;
- a one-page review.

You do not need to understand calibration, mutation testing, note attestation,
or adoption benchmarks to use Core.

The generated policy enables calibration because Vouch prefers a fail-closed
default. A team starting with Core can explicitly disable it:

```yaml
require:
  severities: [blocker]
  human_owned_blockers: true
  calibration: false
```

Re-enable it when the first claims have good and bad fixtures. Do not disable
it just to make a weak check pass.

## Assurance: confidence in the checks

Add when the first claims exist and the team wants stronger evidence:

- **Calibration**: good/bad fixtures or code mutants prove the check can fail.
- **Compare**: distinguish a new regression from a pre-existing failure.
- **Git-notes attestation**: a local CI can record a passing bundle and a deploy
  can verify it without GitHub Actions.

Assurance is valuable, but it is not a prerequisite for the first gate.

## Research: only with a question

Mutation testing and adoption measurement answer specific questions:

- Are the tests missing behavioral gaps?
- Does Vouch catch real defects in real PRs?
- Does it reduce review time or add maintenance?

They are not default requirements. A mutant survivor is not automatically a
defect; it may be equivalent, out of scope, or irrelevant. Use Research only
when the question and the decision are explicit.

## Recommended adoption path

1. Core with three important claims.
2. Run it on real changes for two to four weeks.
3. Add Assurance only if the claims and checks survive daily use.
4. Use Research when a concrete question needs it.

The active real-world evaluation is
[`pilot/presencia-soberana.md`](pilot/presencia-soberana.md).

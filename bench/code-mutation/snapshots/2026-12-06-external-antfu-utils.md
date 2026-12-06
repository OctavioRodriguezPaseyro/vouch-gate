# Third external mutation pilot — antfu/utils#57

**Date:** 2026-12-06
**Status:** exploratory pilot, completed.
**Selection record:** [`2026-12-06-external-antfu-utils-selection.md`](2026-12-06-external-antfu-utils-selection.md)
**Question:** does the external-check pattern still work in a different organization and a different single-package Vitest setup?

This pilot used schema `0.2` with strict fingerprint v2 and the per-survivor review. It did not modify upstream, Vouch `.vouch/**`, the trust base, the gate, or the claim graph.

## Subject

| Field          | Value                                         |
| -------------- | --------------------------------------------- |
| Repository     | `github.com/antfu/utils`                      |
| PR             | [#57](https://github.com/antfu/utils/pull/57) |
| Base commit    | `91f8cf73bebddae8f7ebcac82e47c9bcba9805e2`    |
| Head commit    | `dbeb1ea0004c977c30d29b531088d60f91dfbec0`    |
| Source         | `src/array.ts`                                |
| Tests          | `src/array.test.ts`                           |
| Runner         | Vitest 3.2.4                                  |
| Adapter commit | `20c9b2b2af33827cd6abbcbbb7b5e6c31374eb2c`    |

The PR fixes `range(start, stop, step)` so a negative step counts down instead of looping forever.

## Protocol and timing

| Stage                                | Result                                  |
| ------------------------------------ | --------------------------------------- |
| Clone and checkout PR head           | 3s                                      |
| `pnpm install --frozen-lockfile`     | 12s                                     |
| Baseline test file                   | 2s, 12/12 pass                          |
| Local Stryker 10 + runner install    | 8s, `--no-save`; tracked files restored |
| Adapter, diff-scoped, `--tests auto` | 34.6s, 18 mutants                       |
| Normalize schema `0.2` + review      | under 1s                                |
| External check                       | 183ms                                   |
| `vouch run`                          | 107ms                                   |
| `vouch gate`                         | failed as intended                      |

The repeatable machine path was about 60s from clone to gate.

## Mutation result

| Metric        | Value |
| ------------- | ----: |
| Mutants       |    18 |
| Killed        |    13 |
| Survived      |     1 |
| No coverage   |     0 |
| Timeout       |     4 |
| Error/ignored |   0/0 |

Automatic test selection executed three test files, identified `src/array.test.ts` as the covering file, selected 3 of 14 tests, and counted 11 as unnecessary. All 18 mutants had coverage.

## Adjudication

Two independent AI review sessions classified the single survivor and agreed 2/2 on both dimensions.

| Classification                  | Count |
| ------------------------------- | ----: |
| Equivalent, agreed              |     1 |
| Non-equivalent, agreed in-scope |     0 |
| Out of scope                    |     0 |
| Indeterminate                   |     0 |

The survivor is `id 5`, `if (step > 0)` replaced by `step >= 0`. It is equivalent because `step = step || 1` runs before the branch, so `0`, `-0`, and `NaN` become `1`; `step` can never be `0` at the comparison. Reviewer A and Reviewer B both reached `equivalent` / `in_scope`.

Raw reviews and the final decision:

- [`adjudication-a.json`](adjudication-a.json) — sha256 `9abf45b689741a6414a8feb77a29e297a42975e8fd52ddcfd47631ea3ca6f4df`
- [`adjudication-b.json`](adjudication-b.json) — sha256 `56f792fc5f29e685033218c1496a627894a0d79234783b8c7d78226bd5397409`
- [`adjudication-final.json`](adjudication-final.json) — sha256 `20384fd2aae4b2b7ba5cd88d8d1b9a2eb665ab2b041d25e925ab0e14825a3d0f`

The four timeouts are execution incompleteness, not survivors. They are `id 10`, `id 11`, `id 15`, and `id 16`: the loop-comparison and assignment mutations on the new positive/negative loops. They are shown separately in the per-survivor review.

### Timeout origin

The four timeouts are **mutation-induced non-termination**, not infrastructure timeouts. Stryker reports `Hit limit reached` with counts such as `3501/3500`, which indicates repeated test execution rather than a tool crash.

| Mutant  | Mutation                               | Why it does not terminate                                                                |
| ------- | -------------------------------------- | ---------------------------------------------------------------------------------------- |
| `id 10` | `current < stop` -> `current >= stop`  | `range(0)` satisfies `0 >= 0`; the loop increments forever.                              |
| `id 11` | `current += step` -> `current -= step` | For a positive range such as `range(2, 5)`, `current` moves away from `stop`.            |
| `id 15` | `current > stop` -> `current <= stop`  | For `range(1, 5, -1)`, `current` decreases while remaining `<= stop`.                    |
| `id 16` | `current += step` -> `current -= step` | For `range(5, 1, -1)`, subtracting a negative step increases `current` away from `stop`. |

The current policy keeps these as `timeout: error` and `execution_completeness: incomplete`. A future schema could distinguish `mutation_induced_timeout`, `infrastructure_timeout`, and `unknown_timeout`, but that classification is not part of this pilot's evidence and does not change the gate result.

## Vouch consumption

The normalized package was consumed in a temporary `.vouch` repository with:

- `require_anchor: true`
- `require_environment: true`
- `require_commit: false` (the consuming repo has its own commit; the subject head is still anchored)
- `timeout: error`
- `no_coverage: fail`
- `indeterminate: block`

The check returned:

```text
status: error
code: MUTATION_TIMEOUT
execution incomplete: timeout
mutation policy pass: 0 non-equivalent in-scope, 1 equivalent,
  0 out-of-scope, 0 unresolved, 0 advisory
18 mutants, 13 killed, 1 survived, 0 no-coverage, 4 timeout,
  0 error, 0 unresolved, 0 out-of-scope, 0 advisory
```

This is the first pilot where the two axes differ:

| Axis                     | Result                                     |
| ------------------------ | ------------------------------------------ |
| `mutation_policy_result` | **pass** — the only survivor is equivalent |
| `execution_completeness` | **incomplete** — four timeouts             |
| Overall check            | **error**                                  |
| Vouch gate               | **failed** (`BLOCKER_FAILED`)              |

If Vouch used only the policy result, this run would incorrectly pass. The execution-completeness axis blocks it.

Logs and key material:

- [`check.json`](check.json)
- [`normalized/mutation-evidence.json`](normalized/mutation-evidence.json) — artifact sha256 `bbd92b179cc5d2c63648f2aa68bceeb2705e19b07017d17d3870eda68cfde14b`
- [`normalized/anchor.json`](normalized/anchor.json)
- [`normalized/mutation-review.md`](normalized/mutation-review.md)
- [`vouch/run.txt`](vouch/run.txt)
- [`vouch/gate.txt`](vouch/gate.txt)
- [`vouch/review.txt`](vouch/review.txt)

## Integrity

| Case                                                         | Result                                  |
| ------------------------------------------------------------ | --------------------------------------- |
| Change the equivalent decision and recompute internal hashes | `MUTATION_ANCHOR_MISMATCH`, exit 2      |
| Change the source after the report                           | `MUTATION_HASH_MISMATCH`, exit 2        |
| Change `tsconfig.json` after the report                      | `MUTATION_ENVIRONMENT_MISMATCH`, exit 2 |
| Replay the head report against the base source               | `MUTATION_HASH_MISMATCH`, exit 2        |
| Replace the anchor with another subject's anchor             | `MUTATION_ANCHOR_MISMATCH`, exit 2      |

All five were rejected. The results are in [`integrity/`](integrity/).

## Findings

1. **The external pattern works in a different organization and a different single-package Vitest setup.** No adapter or Vouch runtime change was needed.
2. **The two-axis result is now observable.** Policy passed, execution was incomplete, and the overall check correctly stayed `error`. This is exactly the distinction the second pilot motivated.
3. **Timeouts are not survivors and not passes.** Four loop mutations hung; the gate refused to approve even though the only surviving mutant was equivalent.
4. **Test selection is useful but not free.** The adapter executed three files, but only `src/array.test.ts` covered the mutants; 11 of 14 tests were unnecessary for this diff. This is runtime/maintenance information, not a correctness result.
5. **The per-survivor review is now usable without opening the JSON.** The generated Markdown shows the survivor, full range, replacement, covering tests, decision, rationale, and human calibration status. The four timeouts have their own section.
6. **Fingerprint v2 produced 18 unique identities.** No collision occurred in this run. The corrected Consola addendum covers the historical collision case.
7. **Onboarding remains cheap for a small package.** About 60s of machine time and roughly five recurring manual steps; the main cost is still interpretation, not execution.
8. **No non-equivalent survivor was found in this diff.** That is a valid outcome, not a failure of the pilot; the timeouts still produced an incomplete evaluation.

## Decision

The external-check pattern remains sufficient. A native `vouch mutation` command is still not justified: the remaining work is interpretation, human calibration, and adoption, not running Vouch. The next effort should be more external pilots or human calibration, not more infrastructure.

## Limits

- One PR, one repository, one organization, one toolchain. This is a case study, not a population estimate.
- Vitest only; the adapter does not yet support a different test framework.
- The AI review is provisional; human calibration is pending.
- The four timeouts mean the evaluation is incomplete even though the policy result is pass.
- The consuming Vouch repo has no own diff; the subject identity is anchored.
- No upstream, trust-base, gate, or claim-graph change.

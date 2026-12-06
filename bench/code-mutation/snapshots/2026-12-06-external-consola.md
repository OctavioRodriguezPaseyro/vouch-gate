# External mutation pilot — unjs/consola#471

**Date:** 2026-12-06
**Status:** exploratory pilot, completed.
**Fingerprint correction:** [`2026-12-06-external-consola-fingerprint-addendum.md`](2026-12-06-external-consola-fingerprint-addendum.md) — the original evidence is preserved; the addendum registers the corrected rerun.
**Selection record:** [`2026-12-06-external-consola-selection.md`](../2026-12-06-external-consola-selection.md)
**Question:** can a developer obtain, interpret, and use mutation evidence on a real PR without becoming a Stryker or Vouch specialist?

This pilot used schema `0.2` and did not modify upstream, Vouch `.vouch/**`, the trust base, the gate, or the claim graph.

## Subject

| Field          | Value                                                                        |
| -------------- | ---------------------------------------------------------------------------- |
| Repository     | `github.com/unjs/consola`                                                    |
| PR             | [#471](https://github.com/unjs/consola/pull/471)                             |
| Base commit    | `c47faac1738b7383971c6c20b5a34ffa15e7cc3b`                                   |
| Head commit    | `f41af52c40b95634e1b84ffa013b1f57fc385ab2`                                   |
| Source         | `src/utils/error.ts`                                                         |
| Tests          | `test/consola.test.ts`                                                       |
| Runner         | Vitest 3.0.9                                                                 |
| Adapter commit | `1076e3a2e0cb667eef57a5cb0f75bc4a7dc492d7`                                   |
| Normalizer     | `14347b8` (decision keying by mutant id; recorded here, not in the evidence) |

The PR preserves captured stack frames when `error.message` gains extra lines.

## Protocol and timing

| Stage                                      | Result                                   |
| ------------------------------------------ | ---------------------------------------- |
| Clone and checkout PR head                 | 4s                                       |
| `pnpm install --frozen-lockfile`           | 19s                                      |
| Baseline test file                         | 5s, 5/5 pass                             |
| Local Stryker 10 + runner + TS 5.9 install | 14s, `--no-save`; tracked files restored |
| Adapter, diff-scoped, `--tests auto`       | 23.6s, 37 mutants                        |
| Normalize schema `0.2`                     | under 1s                                 |
| External check                             | 249ms                                    |
| `vouch run`                                | 230ms                                    |
| `vouch gate`                               | failed as intended                       |

The repeatable machine path was about 66s from clone to gate. Human adjudication time was not instrumented.

## Mutation result

| Metric        | Value |
| ------------- | ----: |
| Mutants       |    37 |
| Killed        |    15 |
| Survived      |    18 |
| No coverage   |     2 |
| Timeout       |     2 |
| Error/ignored |   0/0 |

Automatic test selection executed one test file with 5 tests, selected 2, and counted 3 as unnecessary. It found no additional test files. It did not hide the two no-coverage mutants.

No-coverage:

- `id 15`, line 16, `StringLiteral` -> `"Stryker was here!"` in the nullish fallback `rawLines[0] ?? ""`.
- `id 33`, line 22, `StringLiteral` -> `"Stryker was here!"` in the second nullish fallback.

Timeouts:

- `id 34`, line 23, `BlockStatement` -> `{}` in the while body.
- `id 35`, line 24, `UpdateOperator` -> `headerLines--`.

Neither no-coverage nor timeout is represented as a pass.

## Adjudication

Two independent AI review sessions classified the same 18 survivors. They agreed on 17/18 behavior-change classifications and 18/18 contract-scope classifications. The raw reviews are preserved:

- [`adjudication-a.json`](adjudication-a.json) — sha256 `f61359a9714a61c090efeacdb2490d3a303a4c3616c098f948f695f96f43f43c`
- [`adjudication-b.json`](adjudication-b.json) — sha256 `af06be4153682afdc473bfba8cd00780c2b1480627090709d807ee8d46599014`
- [`adjudication-final.json`](adjudication-final.json) — sha256 `a82cf8dcbdafee19164c570a109c7941e17f1400eb8134396a5ce2b1503ea7d8`

| Classification                  | Count |
| ------------------------------- | ----: |
| Equivalent, agreed              |     5 |
| Non-equivalent, agreed in-scope |    12 |
| Non-equivalent, disputed        |     1 |
| Out of scope                    |     0 |
| Final indeterminate             |     0 |

The disputed mutant and the single `unresolved` case are the same mutant: `id 7`. It is counted once, not twice. The 18 survivors are therefore 5 equivalent + 12 agreed non-equivalent + 1 disputed/unresolved = 18.

Equivalent ids: `3`, `10`, `11`, `24`, `25`.

The disagreement is `id 7`, the whole `if` condition replaced by `true`. Reviewer A classified it non-equivalent because a frame-first stack (`    at foo\n    at bar`) loses its first frame. Reviewer B classified it equivalent because it read the mutation as replacing only `rawLines.length > 0`. The final decision keeps A's `non_equivalent` but marks `behavior_change` as `disagreed`, so the policy treats it as unresolved instead of inventing consensus. The normalized report contains 1 unresolved survivor (`id 7`).

The two AI sessions used the same model/provider. Correlated errors remain a limitation; human calibration is still pending.

## Vouch consumption

The normalized package was consumed in a temporary `.vouch` repository with:

- `require_anchor: true`
- `require_environment: true`
- `require_commit: false` (the consuming repo has its own commit; the subject head is still anchored)
- `timeout: error`
- `no_coverage: fail`
- `indeterminate: block`

The external check returned:

```text
status: error
code: MUTATION_TIMEOUT
summary: provisional_ai evidence is invalid: MUTATION_TIMEOUT:34; 37 mutants,
  15 killed, 18 survived, 2 no-coverage, 2 timeout, 0 error, 1 unresolved,
  0 out-of-scope, 0 advisory.
```

`vouch gate` failed with `BLOCKER_FAILED`, and `vouch review` showed `Verdict: FAIL` and the same full denominator. The check did not call Stryker or an AI. `vouch verify` verified the bundle.

This is the intended behavior: two timeouts and two no-coverage mutants prevent a pass even though 15 mutants were killed and 5 survivors were adjudicated equivalent. The evidence also contains 12 agreed non-equivalent in-scope survivors, so a policy that ignored timeouts would still fail.

Logs and key material:

- [`check.json`](check.json)
- [`normalized/mutation-evidence.json`](normalized/mutation-evidence.json) — artifact sha256 `b1a85ff90ff171bf43257fdd64f2504af4a4362593f9cbef7cbb8ddbd836afe3`
- [`normalized/anchor.json`](normalized/anchor.json)
- [`vouch/run.txt`](vouch/run.txt)
- [`vouch/gate.txt`](vouch/gate.txt)
- [`vouch/review.txt`](vouch/review.txt)

## Integrity

| Case                                                | Result                                  |
| --------------------------------------------------- | --------------------------------------- |
| Change a decision and recompute all internal hashes | `MUTATION_ANCHOR_MISMATCH`, exit 2      |
| Change the source after the report                  | `MUTATION_HASH_MISMATCH`, exit 2        |
| Change `tsconfig.json` after the report             | `MUTATION_ENVIRONMENT_MISMATCH`, exit 2 |
| Replay the head report against the base source      | `MUTATION_HASH_MISMATCH`, exit 2        |
| Replace the anchor with another subject's anchor    | `MUTATION_ANCHOR_MISMATCH`, exit 2      |

All five were rejected. The results are in [`integrity/`](integrity/).

## Findings

1. **The external pattern works on a real PR.** Stryker produced the mutations, the adapter normalized them, two AI reviewers classified survivors, and Vouch consumed the anchored package without Stryker or AI in its runtime.
2. **The policy did not turn incomplete execution into a pass.** Two timeouts and two no-coverage mutants blocked the gate. The full denominator was visible in `run`, `gate`, and `review`.
3. **A real test gap survived.** The unanchored regex mutation (`id 0`, `^` removed) changes behavior for a header containing `at` but the tests do not cover it. The whole-condition mutation and several loop-bound mutations also survived. This is exactly the kind of gap ordinary green tests miss.
4. **The adapter fingerprint is ambiguous for some mutants.** `id 7` and `id 10` share fingerprint `986b47c2c7f4abe3` because the fingerprint omits the mutation range end (columns 69 vs 26). A second pair, `id 19` and `id 21`, shares `814674d6c00a153b` for the same reason. The adapter's unresolved list therefore repeats fingerprints. The normalizer keys decisions by mutant id, but a user of the adapter's own fingerprint-keyed adjudication could apply one decision to different mutations. This is a concrete defect to fix before scaling, not a reason for a native command. The correction is in the [fingerprint addendum](2026-12-06-external-consola-fingerprint-addendum.md).
5. **Review friction is in the per-survivor explanation.** Vouch's review shows status and counts, but not the rationale for each survivor. A reviewer must open the normalized report and the adjudication files. A future report could carry a short rationale per decision; that is a report improvement, not a new engine.
6. **Onboarding is feasible but still manual.** Clone, install, adapter install, run, adjudicate, normalize, and place the report/anchor were about six recurring manual steps. The adapter install is reusable; normalization and anchoring are per diff.

## Decision

The external check pattern is sufficient for the next adoption step. A native `vouch mutation` command is not justified by this pilot: the main cost is adjudication and review, not running Vouch. The next effort should be:

- fix the adapter fingerprint ambiguity (include the range/column or key by mutant id);
- improve per-survivor diagnostics in the normalized report;
- run another external pilot on a different repository, with human calibration when a reviewer is available;
- keep mutation evidence out of the claim graph until the contract/tests/mutations relationship is defined.

## Limits

- One PR, one repository, one toolchain, one run. This is a case study, not a population estimate.
- The AI review is provisional; human calibration is pending.
- The normalizer commit is recorded here, not anchored in the evidence. The adapter commit and subject commits are anchored.
- The pilot did not modify upstream. The external clone is clean at the PR head.
- The no-coverage and timeout categories are visible, but no coverage-report artifact was separately anchored beyond the adapter evidence and the environment files.

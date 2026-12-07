# Mutation testing prototype

**Status:** experiment. Not part of the runtime, the gate, or the active trust base.

## Question

Can Vouch vouch for something stronger than “the tests pass”? Mutation testing injects faults into the implementation and checks whether the test suite notices. A surviving mutant is a concrete, falsifiable test gap.

Vouch’s role is not to be the mutation engine. It is the voucher around the run: commit-bound evidence, diff scope, calibration, baseline comparison, and adjudicated survivors.

## When to use it

Mutation testing is optional and risk-based, not a universal requirement. It is
most defensible for security, authorization, migrations, money, identity, and
other changes where the cost of a missed behavior is high. It is usually poor
value for copy, documentation, styling, or mechanical dependency updates.

A surviving mutant is a question, not a defect. It may be equivalent, redundant,
out of scope, or blocked by a test that is already covered elsewhere. Record the
adjudication and the limitation; do not turn a raw survivor count into a gate
policy without a concrete decision.

## Experiment

- Tool: StrykerJS `10.1.1`, command test runner.
- Target: `src/core/compare.ts` (the new `vouch compare` logic).
- Tests: `tests/compare.test.ts` only.
- Configuration: one file mutated, `coverageAnalysis: "off"`, two workers, 30s per-mutant timeout, JSON report.
- Runtime: about two minutes for 90 mutants on one file.
- Compatibility note: the repository uses TypeScript 7. The prototype used TypeScript 5.9 locally because StrykerJS 10 still calls `ts.parseConfigFileTextToJson`, which TypeScript 7 no longer exposes. This is an integration issue, not a Vouch issue.

## First run

| Metric        | Value |
| ------------- | ----: |
| Mutants       |    90 |
| Killed        |    84 |
| Survived      |     6 |
| No coverage   |     0 |
| Timeout/error |     0 |
| Score         | 93.3% |

The six survivors were not equivalent noise. They split into three classes:

| Class         | Survivors | Finding                                                                   |
| ------------- | --------: | ------------------------------------------------------------------------- |
| Missing tests |         3 | `error` status was never classified; the base snapshot was never asserted |
| Dead code     |         2 | `classify()` still handled a removed claim that is handled elsewhere      |
| Output shape  |         1 | An optional `code` key could silently become `code: undefined`            |

Concrete examples:

```text
src/core/compare.ts:66  isFailure(status)  status === "fail" || "error"
  -> status === "fail" || false          survived: no test uses status "error"

src/core/compare.ts:74  if (!head) return "removed_claim"
  -> if (false)                          survived: the branch is dead code

src/core/compare.ts:101 ...(base ? { base } : {})
  -> ...(base ? {} : {})                 survived: tests never inspect base snapshots
```

## Fixes

- Added tests for `error` as a failure status: new failure, pre-existing failure, and fixed.
- Asserted the full base and head snapshots, including that absent optional codes are absent rather than `undefined`.
- Removed the dead `!head` branch from `classify()`; removed claims are built by the caller.

## Second run

| Metric        | Value |
| ------------- | ----: |
| Mutants       |    86 |
| Killed        |    86 |
| Survived      |     0 |
| No coverage   |     0 |
| Timeout/error |     0 |
| Score         |  100% |
| Runtime       | 1m51s |

Mutation testing found real test gaps, the fixes were small, and the second run proved the gaps were closed. That is the useful part; the score is incidental.

## Reproduce

Use an isolated worktree. StrykerJS 10 needs TypeScript 5.x for its `tsconfig` preprocessor, while this repository uses TypeScript 7; do not install the prototype versions into the main checkout.

```bash
npm install --no-save --package-lock=false --ignore-scripts \
  @stryker-mutator/core@10.1.1 typescript@5.9.3
./node_modules/.bin/stryker run stryker.config.json
```

The prototype configuration:

```json
{
  "mutate": ["src/core/compare.ts"],
  "testRunner": "command",
  "commandRunner": {
    "command": "npx vitest run tests/compare.test.ts --reporter=dot"
  },
  "coverageAnalysis": "off",
  "reporters": ["clear-text", "json"],
  "jsonReporter": { "fileName": "reports/mutation.json" },
  "timeoutMS": 30000,
  "concurrency": 2,
  "ignorePatterns": [
    "/schema",
    ".vouch",
    "bench",
    "examples",
    "docs",
    "*.tgz",
    "dist"
  ]
}
```

## Broader benchmark

The same harness then ran six core files. The “before” column is the first run with the existing tests; the “after” column is the current branch after adding behavioral tests.

| File                    | Before | After | Mutants |     Time |
| ----------------------- | -----: | ----: | ------: | -------: |
| `src/core/scope.ts`     |  81.8% | 90.9% |      22 |    42.2s |
| `src/core/glob.ts`      |  56.3% | 75.0% |      16 |    40.0s |
| `src/core/canonical.ts` |  64.1% |  100% |      39 |    39.9s |
| `src/core/compare.ts`   |   100% |  100% |      86 |   149.1s |
| `src/core/bundle.ts`    |  30.8% | 97.4% |      78 |   100.1s |
| `src/core/args.ts`      |  58.6% | 72.7% |     374 |   530.6s |
| **Total**               |        |       | **615** | **~15m** |

Totals after the test additions: 505 killed, 103 survived, 0 no coverage, 7 timeout. `args.ts` alone is 59% of the runtime.

What the benchmark found:

- `bundle.ts` had the weakest tests. The additions cover failed and error claims, a mixed pass/fail bundle, the default `waivers` list, write/read round-trips, missing/invalid/schema-mismatched bundles, artifact hash mismatch, and absolute artifact paths. Score: 30.8% → 97.4%.
- `canonical.ts` reached 100% after adding primitive, nested, empty, and invalid-value tests.
- `compare.ts` stayed at 100% after the earlier fixes.
- `scope.ts` and `glob.ts` retain a few survivors that look equivalent or near-equivalent (empty deny handling, the dot-prefix constant, validation probe). They need human adjudication, not more assertions.
- `args.ts` remains the weak spot: 95 survivors, mostly parser edge cases and error-message branches, plus 7 timeouts. Whole-file mutation is too slow to iterate on; per-test coverage and diff scoping are required before this becomes a regular check.

## Test selection

The first benchmark used the Stryker `command` runner, which runs the whole targeted test file for every mutant. Switching to the Vitest runner with `coverageAnalysis: "perTest"` selects only the tests that cover each mutant.

| File           | Command runner | Vitest per-test | Speedup |
| -------------- | -------------: | --------------: | ------: |
| `scope.ts`     |          42.2s |            9.4s |    4.5× |
| `glob.ts`      |          40.0s |           32.7s |    1.2× |
| `canonical.ts` |          39.9s |           17.2s |    2.3× |
| `compare.ts`   |         149.1s |           18.6s |    8.0× |
| `bundle.ts`    |         100.1s |           19.3s |    5.2× |
| `args.ts`      |         530.6s |           49.8s |   10.7× |
| **Total**      |       **~15m** |        **147s** | **~6×** |

The Vitest run reports 506 killed, 88 survived, **15 no coverage**, and **6 timeouts**. No coverage is not a pass: those 15 `args.ts` mutants are on changed lines with no related test. The six remaining timeouts are loop-index mutations; they stay in their own category. `args.ts` remains the largest survivor set at 80, but the runtime is now practical.

Snapshots:

- Initial aggregate: [`bench/code-mutation/snapshots/2026-12-05-initial.md`](../bench/code-mutation/snapshots/2026-12-05-initial.md)
- Command runner, exact results: [`2026-12-05-command.json`](../bench/code-mutation/snapshots/2026-12-05-command.json)
- Vitest per-test, exact results: [`2026-12-05-vitest.json`](../bench/code-mutation/snapshots/2026-12-05-vitest.json)

The repeatable benchmark lives in [`bench/code-mutation/`](../bench/code-mutation/). It is experimental and not part of CI.

## Diff-scoped prototype

`bench/code-mutation/diff-scoped.mjs` mutates only lines added or modified between a base ref and the current HEAD. It uses the Vitest runner with per-test coverage and restricted test files.

Validated on real diffs:

| Diff                            | Mutants | Result                                                                                                                                                   |
| ------------------------------- | ------: | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `importer.ts` (`84f4d14..HEAD`) |       2 | One survivor: `renderClaims` could emit an empty object while the test only checked the generated header. Adding an assertion resolved it; rerun passed. |
| `compare.ts` (`f2e6ef9..HEAD`)  |      86 | 86 killed, 0 survived, about 19s.                                                                                                                        |
| `args.ts` (`eb0b03f..HEAD`)     |     374 | 273 killed, 80 survived, 15 no coverage, 6 timeouts; about 72s. Fails with `MUTATION_SURVIVED`.                                                          |
| `glob.ts` (`5736be9..HEAD`)     |      16 | 4 survivors adjudicated for the prototype; rerun passed.                                                                                                 |

Baseline fingerprint matching was validated by running `compare.ts` twice: all 86 mutants matched as `same`. The comparator matches on source, mutator, replacement, and original line, not on percentages.

The prototype reports `NoCoverage` and `Timeout` separately. Neither can become a pass. Unadjudicated survivors fail the run. Adjudications use only `equivalent` (a reviewer determined the behavior does not change) or `waived` (the owner accepts the risk, with owner and reason); `accepted` is rejected as ambiguous. Execution results (`mutation_execution`) and human resolution (`adjudication`) are separate fields, and adjudicated survivors remain in the report.

Each run also writes a manifest with the diff hash, config hash, Stryker report hash, evidence hash, adjudication hash, and Node/Stryker/Vitest versions. Fingerprint identity is tested for shifted lines, renamed files, formatting changes, duplicate identities, and added/removed mutations.

This is still a benchmark prototype. It has no claim-graph integration and no CI gate. The next experiment is an external repository with a stable baseline, followed by automatic test selection and a holdout mutation set.

## External pilot

The first foreign-repository pilot used `unjs/ufo` PR #335, a security fix that collapses leading slashes in `withoutBase`.

- Base `a7b94e6`, PR head `5ec83b2`, source `src/utils.ts`, tests `test/base.test.ts`.
- The adapter found one surviving mutant: the anchored `replace(/^\/+/, "")` could become unanchored.
- The existing tests covered path slashes but not a query string. For `/legacy?next=//evil.com`, the mutant changes `/?next=//evil.com` to `/?next=evil.com`.
- A local-only test added in the temporary clone killed the survivor: 4/5 → 5/5, verdict fail → pass.
- No upstream branch or policy was changed. See [`snapshots/2026-12-05-external-ufo.md`](../bench/code-mutation/snapshots/2026-12-05-external-ufo.md).

This is the strongest evidence so far that mutation testing can expose a missing test in a security-relevant change that ordinary green tests do not reveal.

## Second external pilot

The second foreign-repository pilot selected `unjs/consola` PR #471 before running the adapter, using criteria recorded in [`snapshots/2026-12-06-external-consola-selection.md`](../bench/code-mutation/snapshots/2026-12-06-external-consola-selection.md). The PR preserves captured stack frames when `error.message` gains lines. It was not selected because survivors were expected.

| Metric       | Value |
| ------------ | ----: |
| Mutants      |    37 |
| Killed       |    15 |
| Survived     |    18 |
| No coverage  |     2 |
| Timeout      |     2 |
| Adapter time | 23.6s |
| Check time   | 249ms |

Automatic test selection used one test file with 5 tests, selected 2, and counted 3 as unnecessary. Two independent AI reviews agreed on 17/18 behavior-change classifications and 18/18 contract-scope classifications. The final provisional classification was 5 equivalent, 12 agreed non-equivalent in-scope, 1 disputed non-equivalent, and 0 out-of-scope. The disputed case (`id 7`, whole `if` condition replaced by `true`) remains unresolved; the report does not invent consensus.

Vouch consumed the anchored package with `require_anchor`, `require_environment`, `timeout: error`, `no_coverage: fail`, and `indeterminate: block`. The check returned `MUTATION_TIMEOUT` and the gate failed with `BLOCKER_FAILED`; the full denominator showed 2 no-coverage and 2 timeouts. The pilot did not turn incomplete execution into a pass.

Integrity tests rejected all five attempts: decision tampering with recomputed internal hashes, stale source, changed `tsconfig.json`, replay against the base source, and an anchor from another subject. The pilot also found a real adapter defect: two different mutants can share a fingerprint because the fingerprint omits the mutation range end. Decisions must be keyed by mutant id. See [`snapshots/2026-12-06-external-consola.md`](../bench/code-mutation/snapshots/2026-12-06-external-consola.md).

Fingerprint v2 fixes the defect: it includes repository, source SHA-256, head commit, mutator, replacement, full start/end range, and original source span. A separate line-shift `match_key` is used only for baseline comparison, never for adjudication. The check fails closed with `MUTATION_FINGERPRINT_COLLISION` when two mutants in one execution share a fingerprint. The check also reports `mutation_policy_result` and `execution_completeness` separately, and `bench/code-mutation/review.mjs` renders a per-survivor Markdown review. The original Consola evidence is preserved; the corrected rerun and the old/new identity map are in [`snapshots/2026-12-06-external-consola-fingerprint-addendum.md`](../bench/code-mutation/snapshots/2026-12-06-external-consola-fingerprint-addendum.md).

## Third external pilot

The third pilot used `antfu/utils` PR #57, a different organization and a single-package Vitest setup. The PR fixes `range()` with a negative step. Selection is recorded in [`snapshots/2026-12-06-external-antfu-utils-selection.md`](../bench/code-mutation/snapshots/2026-12-06-external-antfu-utils-selection.md).

| Metric       | Value |
| ------------ | ----: |
| Mutants      |    18 |
| Killed       |    13 |
| Survived     |     1 |
| No coverage  |     0 |
| Timeout      |     4 |
| Adapter time | 34.6s |
| Check time   | 183ms |

The only survivor was `if (step > 0)` -> `step >= 0`; two independent reviews agreed it is equivalent because `step = step || 1` normalizes zero and NaN before the branch. The four loop mutations timed out. The check produced the first split result:

- `mutation_policy_result`: **pass** (1 equivalent, 0 non-equivalent in-scope, 0 unresolved)
- `execution_completeness`: **incomplete** (4 timeouts)
- overall: **error**; `vouch gate` failed with `BLOCKER_FAILED`

This confirms that the policy axis and execution-completeness axis are both necessary: a policy-only gate would have passed an incomplete evaluation. The per-survivor Markdown review and the integrity suite (tamper, stale source, changed environment, source replay, foreign anchor) are in [`snapshots/2026-12-06-external-antfu-utils.md`](../bench/code-mutation/snapshots/2026-12-06-external-antfu-utils.md).

The four timeouts were mutation-induced non-termination, not infrastructure timeouts: each mutated loop moves away from its stop condition for a tested range. Stryker reported `Hit limit reached`, not a tool crash. The current policy keeps them as `timeout: error`; a future schema could distinguish `mutation_induced_timeout`, `infrastructure_timeout`, and `unknown_timeout` without changing the current gate behavior.

## Cross-pilot measurements

| Pilot              | Organization | Mutants | Killed | Survived | No coverage | Timeout | Adapter |           Check | Gate  |
| ------------------ | ------------ | ------: | -----: | -------: | ----------: | ------: | ------: | --------------: | ----- |
| `unjs/ufo#335`     | unjs         |       5 |      4 |        1 |           0 |       0 |      6s | pre-check pilot | fail  |
| `unjs/consola#471` | unjs         |      37 |     15 |       18 |           2 |       2 |   23.6s |           249ms | error |
| `antfu/utils#57`   | antfu        |      18 |     13 |        1 |           0 |       4 |   34.6s |           183ms | error |

This is three repositories and two external organizations, not a population sample. All three used Vitest; there is still no evidence for a different test runner. The two pilots that used the normalized check and anchor rejected all five integrity attacks (tamper, stale source, environment change, source replay, foreign anchor); Ufo predates that check. Runtime dependencies added: zero.

## Human calibration sample

A five-case blind calibration packet is prepared in [`bench/code-mutation/human-calibration/2026-12-06/`](../bench/code-mutation/human-calibration/2026-12-06/). It covers:

- Antfu equivalent survivor;
- Consola disputed mutant;
- Consola agreed non-equivalent survivor;
- Antfu loop timeout origin;
- Ufo query-string regex.

The packet is not a human review requirement for using Vouch. It is a sample to measure the provisional AI adjudication and timeout interpretation. The reviewer receives only `reviewer-packet/`; the hidden labels and the comparator live in `sealed-adjudication/`. `validate-responses.mjs` writes the response hash, and `compare-human.mjs` refuses to read the labels unless the response, packet, cases, template, and labels hashes all match. The sample is not extrapolated to all mutants.

The owner is the human authority. An external independent reviewer is not required and does not block adoption. The owner review is recorded as a retrospective, unblinded, non-independent calibration based on summaries, not direct inspection or reproduction of the five cases: **4/5 exact agreement**. The result is descriptive of this exercise, not an estimate of adjudicator reliability. The only disagreement is the already-disputed Consola `id 7`, which the owner kept unresolved rather than forcing consensus. The historical evidence keeps `human_calibration: pending`; the owner review is a separate calibration artifact, not a rewrite of the normalized reports. Independent human review was not performed; operational use of `provisional_ai` remains allowed experimentally. The sealed packet remains available if a genuinely independent reviewer appears later.

## Recurrent adoption measurement

The first measured subsequent-use run is `antfu/utils#56`, executed in the same clone and environment as `antfu/utils#57`:

| Metric                |             Value |
| --------------------- | ----------------: |
| Mutants               |                 8 |
| Killed                |                 8 |
| Survived              |                 0 |
| Adapter               |               23s |
| Normalize             |              0.4s |
| External check        |             355ms |
| Gate                  |              pass |
| Manual interventions  |                 6 |
| Observed machine path | about 0.5 minutes |
| Estimated total       |   about 2 minutes |

The observation classes are separate: `external_pilot`, `developer_baseline`, and `independent_adoption`. This run is a **developer_baseline**: the operator built the adapter. The two Antfu PRs share repository, operator, and environment; they are not independent pilots. The 8/8 result is a happy path with no survivors, indeterminate cases, or adjudication, so it does not measure difficult review. The observed machine path is timestamp-based but excludes untimed consumption setup; the 2-minute total includes a review estimate. The protocol and `runs.csv` are in [`bench/code-mutation/adoption/2026-12-06/`](../bench/code-mutation/adoption/2026-12-06/).

Independent adoption requires `operator_relationship=external_user`. The pre-registered verdicts are `independent_self_served`, `independent_documentation_assisted`, and `external_use_developer_assisted`; the last is external use but not independent onboarding. The record includes `developer_interventions` and `developer_intervention_minutes`, even when the intervention is small. A run with any developer intervention cannot be classified as `self_served`. The next measurement should use a different Vitest repository and an external operator, without changing the test runner at the same time.

## Test selection

The adapter can run with `--tests auto` (the default when `--tests` is omitted). Vitest per-test coverage then selects the tests that cover each mutant.

| Target       | Manual reference                            | Auto                                        | Difference                                               |
| ------------ | ------------------------------------------- | ------------------------------------------- | -------------------------------------------------------- |
| `compare.ts` | 1 file, 3/4 tests, 86/0                     | 1 file, 3/4 tests, 86/0                     | none                                                     |
| `bundle.ts`  | 1 file, 15/15 tests, 76/2                   | 2 files, 19/19 tests, 76/2                  | auto included `tests/compare.test.ts`; no outcome change |
| `args.ts`    | 1 file, 13/13 tests, 273/80, 15 no coverage | 1 file, 13/13 tests, 273/80, 15 no coverage | none                                                     |

Automatic selection found four covering tests that the single-file manual reference omitted for `bundle.ts`. It also identified one test on `compare.ts` that covers no mutant on the changed lines. Runtime stayed effectively flat because per-test coverage still selects tests per mutant.

The comparison is preserved in [`snapshots/2026-12-05-test-selection.md`](../bench/code-mutation/snapshots/2026-12-05-test-selection.md).

## Holdout evaluation

A holdout set was frozen at `f2a0c85` before running it: `claim-graph`, `claim-sources`, `sources`, and `claim-doctor`. No tests, source, or adjudications were changed for these targets after the freeze.

| Target             | Mutants |  Killed | Survived | No coverage | Timeouts |
| ------------------ | ------: | ------: | -------: | ----------: | -------: |
| `claim-graph.ts`   |     118 |      62 |       19 |          37 |        0 |
| `claim-sources.ts` |      62 |      52 |       10 |           0 |        0 |
| `sources.ts`       |      42 |      29 |       11 |           2 |        0 |
| `claim-doctor.ts`  |     282 |     186 |       82 |          13 |        1 |
| **Total**          | **504** | **329** |  **122** |      **52** |    **1** |

All 122 survivors started unresolved. A stratified sample of 24 was frozen before review and adjudicated by an independent agent, followed by a validation pass:

| Classification | Count |
| -------------- | ----: |
| equivalent     |     2 |
| non-equivalent |    21 |
| out of scope   |     0 |
| indeterminate  |     1 |

The independent review classified the ordering-only diagnostic case as out of scope; validation reclassified it as indeterminate because CLI ordering is not defined as a suite property. Counts are not extrapolated to the 122 survivors. See [`adjudication/review-summary-v2.md`](../bench/code-mutation/holdout/2026-12-05/adjudication/review-summary-v2.md).

The review exposed a tooling bug: Stryker's JSON schema locations are 1-based, and the adapter had treated them as 0-based. Adapter fix `befbccd` corrected lines, source excerpts, columns, and fingerprints. The same 24 mutant IDs were retained; mutation status counts did not change. Pre-fix and corrected evidence are preserved as separate identities in [`PROVENANCE.md`](../bench/code-mutation/holdout/2026-12-05/PROVENANCE.md).

A blind packet for human review is in [`human-review/`](../bench/code-mutation/holdout/2026-12-05/human-review/). It separates:

- `runner_outcome`: frozen Stryker result (`killed`/`survived`), immutable;
- `behavior_change`: human adjudication;
- `contract_scope`: human adjudication;
- `detection_relevance`: optional human judgment for killed mutants (incidental vs relevant).

`equivalent` means no relevant difference within the behavior and domain examined, not a mathematical proof over all inputs. The reviewer must be independent, complete and sign the response before unblinding, and record the `responses.json` SHA-256 before opening prior labels. See [`REVIEW-PROTOCOL.md`](../bench/code-mutation/holdout/2026-12-05/human-review/REVIEW-PROTOCOL.md). The 52 no-coverage cases and the timeout are analyzed separately in [`no-coverage-and-timeouts.md`](../bench/code-mutation/holdout/2026-12-05/no-coverage-and-timeouts.md); they are not equivalent mutants and not passes.

This is the first independent sensitivity sample. It shows substantial untested or weakly tested behavior in claim graph, source conflict handling, and claim diagnostics. It does not prove those survivors are defects.

## Independent AI review

The 24-case sample was also reviewed by two blind AI reviewers with different prompts: contract-first (A) and reproduction-first/adversarial (B). Both are the same model/provider in independent sessions.

| Collapsed result |   A |   B | Prior AI C |
| ---------------- | --: | --: | ---------: |
| equivalent       |   2 |   2 |          2 |
| non_equivalent   |  21 |  22 |         21 |
| out_of_scope     |   1 |   0 |          0 |
| indeterminate    |   0 |   0 |          1 |

A/B agreement was 23/24 collapsed, 24/24 on behavior change, and 23/24 on contract scope. The only disagreement is the diagnostic-ordering mutant: A treats order as outside the contract, B treats it as in-scope and non-equivalent, and the prior AI review called it indeterminate. That disagreement is the reason for the human audit.

A five-case blind human audit packet is prepared in [`human-audit/`](../bench/code-mutation/holdout/2026-12-05/human-audit/): the disagreement plus four deterministic agreements. It includes a contract-evidence checklist and a post-unblinding comparator that refuses to read the AI comparison unless the human response hash matches. It is not completed. The AI review is not human review, and its 24-case counts are not extrapolated.

## Vouch external check

The first consumption prototype is documented in [`mutation-evidence-format.md`](mutation-evidence-format.md) and implemented in [`examples/mutation-evidence-demo`](../examples/mutation-evidence-demo/).

- The adapter produces a normalized package before Vouch runs.
- The external check validates hashes, identity, adapter config, adjudication integrity, and an explicit policy.
- `provisional_ai` and `human_calibration: pending` are preserved in the result and review.
- The check never calls an AI or a mutation engine.
- GOOD passes; BAD fails the gate; stale, corrupt, no-coverage, timeout, indeterminate, and out-of-scope cases are distinguished.
- A tampered report with recomputed internal hashes is rejected against an external anchor (`MUTATION_ANCHOR_MISMATCH`).

No claim-graph or trust-base change is included.

## Dogfooding the real adapter

The real Stryker diff-scoped adapter was run on two Vouch changes and normalized into the consumption format:

| Target                         | Base      | Mutants | Killed | Survived | Time |
| ------------------------------ | --------- | ------: | -----: | -------: | ---: |
| `src/core/compare.ts`          | `f2e6ef9` |      86 |     86 |        0 |  15s |
| `src/core/compare.ts` (repeat) | `f2e6ef9` |      86 |     86 |        0 |  14s |
| `src/claims/importer.ts`       | `84f4d14` |       2 |      2 |        0 |   6s |

A temporary `.vouch` repo consumed each normalized report with the external check. Both `run` and `gate` passed; the check ran in under 100ms and did not invoke Stryker or an AI. The repeat run produced the same sorted mutant set, statuses, and source/test/diff hashes. `generated_at` and array order differ, so report hashes differ.

Schema `0.2` re-normalized the existing adapter evidence with `semantic_digest`, explicit producer/subject identity, and environment files. The two `compare` runs have the same semantic digest (`9a1178a0…`) while their artifact hashes and execution IDs differ. That is functional reproducibility without claiming byte-for-byte identity. The producer adapter commit and the subject base/head commits are separate fields; the subject commits remain anchored even when the consuming Vouch repo has a different commit.

Integrity tests:

- a report with a changed mutant/totals and recomputed internal hashes was rejected by the external anchor (`MUTATION_ANCHOR_MISMATCH`);
- a report consumed after the source changed was rejected by the source hash (`MUTATION_HASH_MISMATCH`);
- the example now also rejects a changed environment file (`MUTATION_ENVIRONMENT_MISMATCH`) and a wrong semantic digest (`MUTATION_SEMANTIC_DIGEST_MISMATCH`).

Friction: about four manual steps per diff (select inputs, run adapter, normalize, place report/anchor) in this manual dogfood. First-time Stryker/Vitest-runner/TypeScript-5 setup was reused and not measured from zero. The check does not rerun tests. See [`bench/code-mutation/dogfooding/2026-12-06/`](../bench/code-mutation/dogfooding/2026-12-06/).

Limits: neither dogfood diff had survivors, so survivor/indeterminate policy was exercised by the example fixtures, not these runs. The temporary Vouch repos have different commits; the check binds source/test/diff content and the anchor, with `require_commit` false. The dogfooding artifacts themselves were produced with schema `0.1`; the v0.2 re-normalization is the comparison above, and the second external pilot will use v0.2 end to end.

## Claim graph boundary

Mutation evidence must not be confused with a claim–test verification edge. [`claim-mutation-relations.md`](claim-mutation-relations.md) separates:

- `verified_by`: a human-reviewed semantic relation between a claim and a test or check;
- `exercised_by`: a coverage-observed relation;
- mutation evidence: sensitivity of a specific test set to specific generated alterations.

Coverage can select candidate tests, but it cannot create a `verified_by` relation. Mutation evidence can support or weaken that relation, but it does not prove the claim. No `.vouch/**` or trust-base change is included in this design note.

## What this does not prove

- One file is not a benchmark. It shows the mechanism, not a product result.
- A command runner executes the whole targeted test file for every mutant. A production adapter should use per-test coverage so each mutant runs only the relevant tests.
- Mutants in unexecuted lines are “no coverage,” not “survived.” They need different policy and reporting.
- Equivalent mutants still need human adjudication.
- Mutation testing is meaningless when the base test suite is red or flaky. Vouch must mark the run `unverified` in that case.

## Proposed Vouch integration

1. Normalize tool output into a `mutation-report.json`: tool/version, commit, base, changed files, mutants, statuses, and failure codes.
2. Scope the run to changed files or changed lines; cache by file hash; cap and report truncation.
3. Compare mutations on base and head; only new survivors block. This reuses the `vouch compare` philosophy.
4. Calibrate the adapter itself: one known-killable mutant and one known-survivor must produce the expected result codes.
5. Require a disposition for every survivor: new assertion, equivalent with evidence, or waiver with owner and expiry.
6. Report survivors in `REVIEW.md` with file, line, operator, and the killing test, not just a percentage.

## Verdict

Worth keeping as a nice-to-have experiment. The next decision is whether to run it on one real repository with a stable baseline. If it finds a real test gap there within a bounded runtime, it deserves first-class support.

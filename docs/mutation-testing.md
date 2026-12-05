# Mutation testing prototype

**Status:** experiment. Not part of the runtime, the gate, or the active trust base.

## Question

Can Vouch vouch for something stronger than “the tests pass”? Mutation testing injects faults into the implementation and checks whether the test suite notices. A surviving mutant is a concrete, falsifiable test gap.

Vouch’s role is not to be the mutation engine. It is the voucher around the run: commit-bound evidence, diff scope, calibration, baseline comparison, and adjudicated survivors.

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

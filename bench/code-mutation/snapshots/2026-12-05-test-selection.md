# Test selection comparison — 2026-12-05

Adapter commit: `8a8c0ef` (after the 1-based location fix). All runs used a clean worktree.

The manual reference passes one test file. The automatic mode omits `testFiles` and lets Vitest per-test coverage select the tests that cover each mutant.

| Target       | Mode   | Executed files | Covering files | Selected tests | Unnecessary tests | Killed / survived | No coverage | Time |
| ------------ | ------ | -------------: | -------------: | -------------: | ----------------: | ----------------: | ----------: | ---: |
| `compare.ts` | manual |              1 |              1 |            3/4 |                 1 |              86/0 |           0 |  12s |
| `compare.ts` | auto   |              1 |              1 |            3/4 |                 1 |              86/0 |           0 |  13s |
| `bundle.ts`  | manual |              1 |              1 |          15/15 |                 0 |              76/2 |           0 |  14s |
| `bundle.ts`  | auto   |              2 |              2 |          19/19 |                 0 |              76/2 |           0 |  14s |
| `args.ts`    | manual |              1 |              1 |          13/13 |                 0 |            273/80 |          15 |  37s |
| `args.ts`    | auto   |              1 |              1 |          13/13 |                 0 |            273/80 |          15 |  43s |

## Observations

- For `compare.ts` and `args.ts`, automatic selection matched the manual file. No tests were omitted or added.
- For `bundle.ts`, automatic selection included `tests/compare.test.ts` in addition to `tests/bundle.test.ts`. The manual reference omitted four tests that cover bundle mutants, but the outcome did not change (76 killed, 2 survived in both).
- Automatic selection identified one test in `compare.test.ts` that covers no mutant on the changed lines: 1/4 unnecessary for this run.
- `args.ts` keeps 15 no-coverage mutants under both modes. Test selection cannot fix a missing test.
- Runtime was effectively unchanged. The extra covering file for `bundle.ts` did not incur a measurable penalty because per-test coverage still runs only relevant tests.

## Limits

- One reference file per target. A production selection policy needs a larger sample and a reference set derived from coverage, not a guessed single file.
- “Unnecessary” means “covers no mutant in this changed range,” not “useless for the repository.”
- The comparison does not yet measure tests omitted by coverage gaps rather than by file selection.
- `args.ts` remains dominated by 80 survivors and 15 no-coverage mutants; selection is not a substitute for writing missing tests or adjudicating.

## Evidence

Each subdirectory contains `mutation-evidence.json`, `manifest.json`, `stryker.config.json`, and the raw Stryker report.

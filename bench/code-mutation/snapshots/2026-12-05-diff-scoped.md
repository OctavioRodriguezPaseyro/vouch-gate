# Diff-scoped prototype snapshot — 2026-12-05

Adapter commit: `79f1316` (after the 1-based location fix in `befbccd`). All runs used a clean worktree. Each subdirectory contains the raw Stryker report, the exact config, `mutation-evidence.json`, and `manifest.json` with SHA-256 hashes for the diff, config, report, evidence, and adjudications. This snapshot was regenerated after the 1-based location fix; earlier line/fingerprint labels were one line late.

| Diff                           | Base      | Mutants | Killed | Survived | No coverage | Timeouts | Verdict                     | Time |
| ------------------------------ | --------- | ------: | -----: | -------: | ----------: | -------: | --------------------------- | ---: |
| `src/claims/importer.ts`       | `84f4d14` |       2 |      2 |        0 |           0 |        0 | pass                        |  16s |
| `src/core/compare.ts`          | `f2e6ef9` |      86 |     86 |        0 |           0 |        0 | pass                        |  37s |
| `src/core/args.ts`             | `eb0b03f` |     374 |    273 |       80 |          15 |        6 | fail                        |  95s |
| `src/core/glob.ts`             | `5736be9` |      16 |     12 |        4 |           0 |        0 | pass after adjudication     |  10s |
| `src/core/compare.ts` baseline | `f2e6ef9` |      86 |     86 |        0 |           0 |        0 | pass; 86/86 baseline `same` |  18s |

## Evidence directories

- [`importer/`](2026-12-05-diff-scoped/importer/)
- [`compare/`](2026-12-05-diff-scoped/compare/)
- [`args/`](2026-12-05-diff-scoped/args/)
- [`glob/`](2026-12-05-diff-scoped/glob/)
- [`baseline-compare/`](2026-12-05-diff-scoped/baseline-compare/)

## Commands

```bash
node bench/code-mutation/diff-scoped.mjs \
  --base 84f4d14 --source src/claims/importer.ts --tests tests/importer.test.ts

node bench/code-mutation/diff-scoped.mjs \
  --base f2e6ef9 --source src/core/compare.ts --tests tests/compare.test.ts

node bench/code-mutation/diff-scoped.mjs \
  --base eb0b03f --source src/core/args.ts --tests tests/args.test.ts

node bench/code-mutation/diff-scoped.mjs \
  --base 5736be9 --source src/core/glob.ts --tests tests/glob.test.ts \
  --adjudications bench/code-mutation/snapshots/2026-12-05-diff-scoped/glob-adjudications.json

node bench/code-mutation/diff-scoped.mjs \
  --base f2e6ef9 --source src/core/compare.ts --tests tests/compare.test.ts \
  --baseline-report <compare-stryker-report.json>
```

## Findings

- `importer.ts`: the first run found a survivor where `renderClaims` could emit an empty object. The test only checked for the generated header. Adding a structural assertion changed the result from 1 survivor to 0.
- `compare.ts`: the full new file was 86/86 killed in 37 seconds.
- `args.ts`: 80 unadjudicated survivors, 15 no-coverage mutants, and 6 timeouts. The execution is incomplete, the adjudication is unresolved, and the run fails with `MUTATION_SURVIVED`. This is the strongest evidence that a mutation score cannot be a pass/fail gate without adjudication and no-coverage handling.
- `glob.ts`: the four survivors are marked `waived` with owner `prototype` in the demo adjudication file. This is a prototype risk-acceptance demo, not proof of equivalence; a real owner decision is required. The survivors remain in the report.
- Baseline comparison: the second `compare.ts` run matched all 86 mutants by fingerprint (`source`, `mutator`, `replacement`, original line) and classified them `same`. The comparator does not compare percentages.

## Limits

- The adapter is StrykerJS/Vitest-specific.
- `testFiles` restricts the run to a single test file; a production adapter should derive the test set from coverage and repository configuration.
- Baseline reports must be produced separately; the adapter compares raw Stryker reports by fingerprint.
- Adjudications are manual and keyed by fingerprint.
- No claim-graph integration and no CI gate yet.

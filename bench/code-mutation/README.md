# Code mutation benchmark

Experimental benchmark for the "mutation testing voucher" idea. It mutates a small set of core files and runs their targeted test files. It is not part of the runtime, the gate, or the active trust base.

## What it answers

Ordinary tests answer “does the code pass?” Mutation testing answers “would the tests notice if the code were wrong?” A surviving mutant is a concrete test gap or an equivalent mutant that needs adjudication.

## Prerequisites

StrykerJS is not a dependency of this repository. Run the benchmark in an isolated worktree because StrykerJS 10 still needs the TypeScript 5 API for its `tsconfig` preprocessor, while this repository uses TypeScript 7.

```bash
npm install --no-save --package-lock=false --ignore-scripts \
  @stryker-mutator/core@10.1.1 @stryker-mutator/vitest-runner@10.1.1 typescript@5.9.3
node bench/code-mutation/run.mjs
```

Run a subset:

```bash
node bench/code-mutation/run.mjs src/core/bundle.ts src/core/args.ts
```

Set `MUTATION_CONCURRENCY=2` to reduce load. The default is 4.

The default runner is `vitest` with `coverageAnalysis: "perTest"`, so each mutant runs only the tests that cover it. Set `MUTATION_RUNNER=command` to reproduce the earlier command-runner measurements:

```bash
MUTATION_RUNNER=command node bench/code-mutation/run.mjs
```

Per-test coverage can report `NoCoverage` mutants. Those are not passes; they mean the changed line has no related test. Timeouts are reported separately and are never counted as killed.

## Targets

| Source                  | Tests                     | Why                                           |
| ----------------------- | ------------------------- | --------------------------------------------- |
| `src/core/scope.ts`     | `tests/scope.test.ts`     | Diff scope and deny precedence                |
| `src/core/glob.ts`      | `tests/glob.test.ts`      | Dotfile and glob matching                     |
| `src/core/canonical.ts` | `tests/canonical.test.ts` | Canonical JSON and hashing                    |
| `src/core/compare.ts`   | `tests/compare.test.ts`   | Base-vs-head classification                   |
| `src/core/bundle.ts`    | `tests/bundle.test.ts`    | Bundle verdict, persistence, and verification |
| `src/core/args.ts`      | `tests/args.test.ts`      | CLI parsing and help                          |

The harness writes `results.json` and `results.md` next to this file. Results are merged per target, so a subset run does not erase the other rows.

## Limits

- The command runner executes the whole targeted test file for every mutant. The Vitest runner with per-test coverage is the default and is much faster.
- Per-test coverage reports `NoCoverage` mutants; they are not passes.
- Timeouts remain a separate category; the current `args.ts` timeouts are loop-index mutations.
- Equivalent mutants are expected. A survivor is a finding to inspect, not automatically a defect.
- The harness does not compare base and head. Mutation baseline comparison is a separate step.
- A red or flaky test baseline makes mutation results meaningless. Mark those runs unverified.
- Rust, Python, and Java need different adapters; StrykerJS is the first reference implementation.

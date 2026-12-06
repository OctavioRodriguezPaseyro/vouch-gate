# Second external pilot: selection record

**Date:** 2026-12-06
**Status:** frozen before running the adapter.
**Question:** can a developer obtain, interpret, and use mutation evidence on a real PR without becoming a Stryker or Vouch specialist?

This record exists so the PR is not chosen after seeing its mutation result. The adapter has not been run for this pilot when this file is committed.

## Criteria

| ID  | Criterion                                                                          | Why                                                    |
| --- | ---------------------------------------------------------------------------------- | ------------------------------------------------------ |
| C1  | Public, active repository with a permissive license                                | The pilot must be reproducible and publishable.        |
| C2  | Open, non-draft, mergeable PR with exact base and head commits                     | The subject identity must be unambiguous.              |
| C3  | Behavioral source change, not docs/types/dependency-only                           | Mutation evidence needs behavior to exercise.          |
| C4  | Tests changed in the same PR; Vitest runner                                        | The adapter supports Vitest per-test selection.        |
| C5  | Source diff is small enough to run and review, but large enough to exercise policy | Avoid both a one-line toy and a multi-minute suite.    |
| C6  | Offline test suite with no secrets, network services, or external accounts         | The pilot must run in an isolated clone.               |
| C7  | Toolchain compatible with Stryker 10 and TypeScript 5.9                            | The adapter does not patch upstream dependencies.      |
| C8  | One primary source file and one or two relevant test files                         | Keeps normalization, anchoring, and review legible.    |
| C9  | No prior mutation result known for this PR                                         | Avoid selecting a case because survivors are expected. |

## Candidate pool

Queried on 2026-12-06 from open PRs in small `unjs/*` repositories with Vitest suites.

| PR                 | Source diff       | Tests | Toolchain        | Fit                                                                     |
| ------------------ | ----------------- | ----- | ---------------- | ----------------------------------------------------------------------- |
| `unjs/consola#471` | 19 lines, 1 file  | +30   | Vitest 3, TS 5.8 | C1-C9 pass                                                              |
| `unjs/citty#306`   | 24 lines, 1 file  | +39   | Vitest 4, TS 7   | C7 fails: Stryker 10 needs TypeScript 5.9 for its tsconfig preprocessor |
| `unjs/pathe#297`   | 1 line, 1 file    | +13   | Vitest 4, TS 6   | C5 weak: likely too few mutants to exercise the policy                  |
| `unjs/ofetch#673`  | 4 lines, 1 file   | +17   | Vitest 4, TS 5.9 | C5 weak: compact, but limited mutant surface                            |
| `unjs/ofetch#675`  | 93 lines, 2 files | +216  | Vitest 4, TS 5.9 | C8 weak: two source files and a larger runtime                          |
| `unjs/scule#150`   | 1 line, 1 file    | +12   | Vitest 1, TS 5.4 | C5 weak: likely too few mutants                                         |

The pool is not a representative sample. It is a feasibility pool for the adoption question.

## Selected subject

| Field           | Value                                                           |
| --------------- | --------------------------------------------------------------- |
| Repository      | `github.com/unjs/consola`                                       |
| License         | MIT                                                             |
| PR              | [#471](https://github.com/unjs/consola/pull/471)                |
| Base commit     | `c47faac1738b7383971c6c20b5a34ffa15e7cc3b`                      |
| Head commit     | `f41af52c40b95634e1b84ffa013b1f57fc385ab2`                      |
| Source          | `src/utils/error.ts`                                            |
| Changed tests   | `test/consola.test.ts`                                          |
| Diff size       | 2 files, +49/-3                                                 |
| Runner          | Vitest 3.0.9                                                    |
| Package manager | pnpm 10.6.3                                                     |
| Behavioral fix  | Preserve captured stack frames when `error.message` gains lines |

`consola#471` is selected because it passes the criteria and has the clearest combination of a behavioral source change, changed tests, a compatible toolchain, and a reviewable size. It was not selected because of an expected survivor count.

## Protocol

1. Clone the repository at the PR head in `/tmp`; record base and head with `git rev-parse`.
2. Install the existing dependencies without changing tracked files.
3. Install Stryker 10.1.1, its Vitest runner, and TypeScript 5.9.3 locally with `--no-save` only if needed for compatibility.
4. Run `bench/code-mutation/diff-scoped.mjs --tests auto` against `src/utils/error.ts`.
5. Normalize with schema `0.2`, including producer adapter identity, subject repository/base/head, test identities, and environment files.
6. Consume the package in a temporary `.vouch` repository with the external check and `require_anchor: true`, `require_environment: true`, `require_commit: false`.
7. Adjudicate survivors as `provisional_ai` with explicit `behavior_change`, `contract_scope`, and reviewer agreement; do not invent consensus.
8. Test tampering, stale source, environment change, and replay.
9. Record onboarding time, adapter runtime, check runtime, manual interventions, survivors by class, rejected evidence, and maintenance friction.

## Measurement

| Metric                   | Observation                                                   |
| ------------------------ | ------------------------------------------------------------- |
| Onboarding               | Clone, install, adapter setup, first error, time to first run |
| Automatic test selection | Executed and covering test files; unnecessary tests           |
| Mutants                  | Total, killed, survived, no coverage, timeout, error, ignored |
| Adjudication             | Equivalent, non-equivalent, out-of-scope, indeterminate       |
| Review friction          | Time and information needed to understand each survivor       |
| Rejected evidence        | Tamper, stale source, environment change, replay              |
| Maintenance              | What must be repeated on the next PR                          |

## Constraints

- No upstream branch, issue, or policy change.
- No change to Vouch `.vouch/**`, the trust base, the gate, or the claim graph.
- No native `vouch mutation` command.
- No mutation evidence in the claim graph.
- The result is a single exploratory pilot, not a population estimate.

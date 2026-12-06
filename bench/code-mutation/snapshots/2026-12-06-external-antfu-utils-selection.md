# Third external pilot: selection record

**Date:** 2026-12-06
**Status:** frozen before running the adapter.
**Question:** does the external-check pattern still work in a different organization and a different single-package Vitest setup?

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
| C9  | Different organization from the first two pilots                                   | Increase diversity beyond `unjs`.                      |
| C10 | No prior mutation result known for this PR                                         | Avoid selecting a case because survivors are expected. |

## Candidate pool

Queried on 2026-12-06. The shortlist below is not a representative sample.

| PR                                         | Source diff      | Tests | Toolchain                    | Fit                                                            |
| ------------------------------------------ | ---------------- | ----- | ---------------------------- | -------------------------------------------------------------- |
| `antfu/utils#57`                           | 11 lines, 1 file | +4    | Vitest 3.2.4, TS 5.9.2       | C1-C10 pass; single package, bounded behavior, clean mergeable |
| `antfu/utils#56`                           | 1 line, 1 file   | +13   | Vitest 3.2.4, TS 5.9.2       | C5 weak: too little source surface                             |
| `antfu/utils#58`                           | types only       | +11   | Vitest 3.2.4, TS 5.9.2       | C3 weak: type-level change, not runtime behavior               |
| `vuejs/pinia#3220`                         | behavioral       | tests | Vitest, pnpm workspace       | C5/C8 weaker: monorepo and broader package setup               |
| `honojs/hono#5525`                         | behavioral       | tests | `vp test`, unified toolchain | C7 uncertain: adapter expects a direct Vitest setup            |
| `colinhacks/zod#6377`                      | behavioral       | tests | `nub`, Vitest                | C7/C8 weaker: monorepo and custom runner                       |
| `modelcontextprotocol/typescript-sdk#3282` | behavioral       | tests | pnpm workspace, Vitest       | C7/C8 weaker: monorepo and multiple packages                   |

`antfu/utils#57` is selected because it passes the criteria and has the clearest combination of a behavioral bug fix, changed tests, a compatible single-package Vitest setup, and a reviewable size. It was not selected because of an expected survivor count.

## Selected subject

| Field           | Value                                                             |
| --------------- | ----------------------------------------------------------------- |
| Repository      | `github.com/antfu/utils`                                          |
| License         | MIT                                                               |
| PR              | [#57](https://github.com/antfu/utils/pull/57)                     |
| Base commit     | `91f8cf73bebddae8f7ebcac82e47c9bcba9805e2`                        |
| Head commit     | `dbeb1ea0004c977c30d29b531088d60f91dfbec0`                        |
| Source          | `src/array.ts`                                                    |
| Changed tests   | `src/array.test.ts`                                               |
| Diff size       | 2 files, +15/-4                                                   |
| Runner          | Vitest 3.2.4                                                      |
| Package manager | pnpm 10.17.0                                                      |
| Behavioral fix  | Respect a negative `step` in `range()` instead of looping forever |

## Protocol

1. Clone the repository at the PR head in `/tmp`; record base and head with `git rev-parse`.
2. Install the existing dependencies without changing tracked files.
3. Install Stryker 10.1.1 and its Vitest runner locally with `--no-save` only if needed.
4. Run `bench/code-mutation/diff-scoped.mjs --tests auto` against `src/array.ts`.
5. Normalize with schema `0.2`, strict fingerprints, subject environment, and the per-survivor review.
6. Consume the package in a temporary `.vouch` repository with `require_anchor: true`, `require_environment: true`, `require_commit: false`.
7. Adjudicate survivors as `provisional_ai` with explicit `behavior_change`, `contract_scope`, and reviewer agreement; preserve disagreements.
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

# Adoption measurement — `antfu/utils#56` selection

**Date:** 2026-12-06
**Phase:** developer-baseline (the operator is the adapter author; this is not independent adoption evidence).
**Purpose:** measure marginal cost of a second PR in the same repository and environment.

This selection is recorded before running the adapter.

## Criteria

- Public repository, MIT license.
- Open, non-draft, mergeable PR, exact base and head.
- Behavioral source change with tests in the PR.
- Vitest runner, compatible TypeScript.
- Bounded diff, offline suite, no secrets.
- No prior mutation result for this PR.

## Subject

| Field          | Value                                                         |
| -------------- | ------------------------------------------------------------- |
| Repository     | `github.com/antfu/utils`                                      |
| PR             | [#56](https://github.com/antfu/utils/pull/56)                 |
| Base           | `91f8cf73bebddae8f7ebcac82e47c9bcba9805e2`                    |
| Head           | `6f682fa91782daa3be09c0f1243ffa72fbe4fd27`                    |
| Source         | `src/string.ts`                                               |
| Tests          | `src/string.test.ts`                                          |
| Diff           | 2 files, +14/-1                                               |
| Behavioral fix | Preserve falsy values in `template()` instead of falling back |

This is the second PR in the same repository after `antfu/utils#57`. The environment, Stryker install, and dependency tree are reused. It measures marginal cost, not first-use onboarding. It was not selected for an expected survivor count.

## Measurement notes

- Operator is the adapter author; mark the run `developer-baseline`.
- Reuse the existing `/tmp/opencode/pilot-antfu-utils/repo` clone and node_modules.
- Record fetch/checkout, baseline test, adapter, normalize, check, Vouch, adjudication, and review time.
- Do not change the adapter or check during the run.

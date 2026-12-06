# Mutation evidence demo

This example shows how Vouch consumes mutation evidence without becoming a mutation engine.

```text
Stryker / adapter
      |
      v
mutation/evidence.json
      |
      v
scripts/mutation-check.mjs   (external check; no AI calls)
      |
      v
vouch run / gate / review
```

## What the check validates

- Evidence schema and report hash.
- Source, test, and diff hashes against the current example tree.
- Adapter name/version/config hash.
- Provisional adjudication source, status, reviewers, agreement, and decisions.
- Adjudication hash.
- An external anchor (`.vouch/mutation-anchor.json` or a fixture sibling `.anchor.json`) pinned outside the mutable report.
- Explicit policy for survivors, no coverage, timeouts, and indeterminate cases.

Internal hashes prove consistency, not authenticity. The anchor pins the report, adjudication, source, tests, and diff to a reference that is not recomputed from the report itself. In a real repository, `.vouch` is the protected trust base; in this example, the fixture anchors are local.

`pass` means the declared policy was met. It does not mean the code is correct.

## Fixtures

| Fixture                                | Expected                       |
| -------------------------------------- | ------------------------------ |
| `good.json`                            | pass                           |
| `bad-survivor.json`                    | fail `MUTATION_SURVIVOR`       |
| `no-coverage.json`                     | fail `MUTATION_NO_COVERAGE`    |
| `timeout.json`                         | error `MUTATION_TIMEOUT`       |
| `indeterminate.json` (block policy)    | fail `MUTATION_INDETERMINATE`  |
| `indeterminate.json` (advisory policy) | pass                           |
| `out-of-scope.json`                    | pass, excluded counted         |
| `corrupt.json`                         | error `MUTATION_HASH_MISMATCH` |

## Commands

```bash
node scripts/build-fixtures.mjs
node scripts/check-fixtures.mjs
node scripts/mutation-check.mjs
```

Run Vouch inside this directory:

```bash
node ../../dist/cli.js validate
node ../../dist/cli.js run --base HEAD
node ../../dist/cli.js gate
node ../../dist/cli.js review
```

The mutation report is generated before Vouch runs. The check never calls an AI or an external API. `provisional_ai` and `human_calibration: pending` stay in the result details.

## Real adapter

The fixture generator is intentionally local. The real adapter produces the same normalized evidence with Stryker; see `bench/code-mutation/diff-scoped.mjs` in the Vouch repository. This example validates the consumption side, not the mutation engine.

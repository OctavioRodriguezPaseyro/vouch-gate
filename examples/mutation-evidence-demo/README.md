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

- Evidence schema and internal report hash.
- Producer identity: adapter name/version/commit, config hash, and environment hash.
- Subject identity: repository, base commit, head commit, source, tests, and diff hashes against the current example tree.
- Environment files pinned by the producer and rehashed when `require_environment` is true.
- Provisional adjudication source, status, reviewers, agreement, and decisions.
- Adjudication hash.
- Semantic digest of the meaningful evidence content.
- Fingerprint uniqueness within the execution; duplicates fail closed.
- An external anchor (`.vouch/mutation-anchor.json` or a fixture sibling `.anchor.json`) pinned outside the mutable report.
- Explicit policy for survivors, no coverage, timeouts, and indeterminate cases.
- Separate `mutation_policy_result` and `execution_completeness` in the result.

Internal hashes prove consistency, not authenticity. The anchor pins the exact artifact, the report hash, the adjudication hash, the semantic digest, the producer config/environment, and the subject source/tests/diff. In a real repository, `.vouch` is the protected trust base; in this example, the fixture anchors are local.

`pass` means the declared policy was met. It does not mean the code is correct.

## Identity layers

| Layer             | Field                       | Purpose                                                        |
| ----------------- | --------------------------- | -------------------------------------------------------------- |
| Exact artifact    | `anchor.artifact_sha256`    | Byte identity of the report file.                              |
| Internal report   | `integrity.report_sha256`   | Consistency of the report without its own hash.                |
| Meaningful result | `integrity.semantic_digest` | Mutants, statuses, identities, config, environment, decisions. |
| Execution         | `execution.execution_id`    | Identifies one run; excluded from semantic reproducibility.    |
| Producer          | `producer.adapter_commit`   | The adapter code that produced the evidence.                   |
| Subject           | `subject.*_commit`          | The repository code the evidence describes.                    |

A repeated run can have a different `artifact_sha256`, `report_sha256`, `generated_at`, `execution_id`, and mutant order while keeping the same `semantic_digest`. That is functional reproducibility, not byte-for-byte reproducibility.

## Fixtures

| Fixture                                | Expected                                  |
| -------------------------------------- | ----------------------------------------- |
| `good.json`                            | pass                                      |
| `bad-survivor.json`                    | fail `MUTATION_SURVIVOR`                  |
| `no-coverage.json`                     | fail `MUTATION_NO_COVERAGE`               |
| `timeout.json`                         | error `MUTATION_TIMEOUT`                  |
| `indeterminate.json` (block policy)    | fail `MUTATION_INDETERMINATE`             |
| `indeterminate.json` (advisory policy) | pass                                      |
| `out-of-scope.json`                    | pass, excluded counted                    |
| `tampered-survivor.json`               | error `MUTATION_ANCHOR_MISMATCH`          |
| `environment-mismatch.json`            | error `MUTATION_ENVIRONMENT_MISMATCH`     |
| `semantic-digest-mismatch.json`        | error `MUTATION_SEMANTIC_DIGEST_MISMATCH` |
| `fingerprint-collision.json`           | error `MUTATION_FINGERPRINT_COLLISION`    |
| `corrupt.json`                         | error `MUTATION_ANCHOR_MISMATCH`          |

The tampered fixture rewrites an adjudication and recomputes every internal hash, including the semantic digest, but the anchor is unchanged. The environment fixture is internally consistent and anchored, but the declared environment file hash does not match the file on disk. The semantic fixture is internally consistent and anchored, but its semantic digest is wrong.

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

The fixture generator is intentionally local. The real adapter produces the same normalized evidence with Stryker; see `bench/code-mutation/diff-scoped.mjs` and `bench/code-mutation/normalize.mjs` in the Vouch repository. This example validates the consumption side, not the mutation engine.

The check summary always shows the full denominator: mutants, killed, survived, no-coverage, timeout, error, unresolved, out-of-scope, and advisory. A pass cannot hide an excluded or incomplete category.

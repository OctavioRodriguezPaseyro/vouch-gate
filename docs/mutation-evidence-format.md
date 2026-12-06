# Mutation evidence format and external check

**Status:** experimental. This does not change `.vouch/**`, the claim schema, the policy schema, or the trust base.

## Separation

```text
mutation engine (e.g. Stryker)
        |
        v
adapter -> normalized evidence package
        |
        v
provisional adjudication (produced before Vouch runs)
        |
        v
external Vouch check
        |
        v
vouch run / gate / review
```

Vouch validates an artifact. It does not call an AI or a mutation engine during `vouch run`.

## Evidence package

The reference implementation is [`examples/mutation-evidence-demo/mutation/evidence.json`](../examples/mutation-evidence-demo/mutation/evidence.json). Schema `0.2` separates the producer from the subject:

```json
{
  "producer": {
    "adapter": "vouch-diff-scoped-stryker",
    "adapter_version": "10.1.1",
    "adapter_commit": "<adapter-sha>",
    "adapter_dirty": false,
    "config": {},
    "config_sha256": "<sha256>",
    "environment": {
      "node": "v24.x",
      "platform": "linux",
      "arch": "x64",
      "tool_versions": { "stryker": "10.1.1", "vitest": "3.x" },
      "files": [
        { "path": "pnpm-lock.yaml", "sha256": "<sha256>", "role": "config" }
      ]
    },
    "environment_sha256": "<sha256>"
  },
  "subject": {
    "repository": "github.com/owner/repo",
    "base_commit": "<base-sha>",
    "head_commit": "<head-sha>",
    "source": "src/file.ts",
    "source_sha256": "<sha256>",
    "tests": [{ "path": "test/file.test.ts", "sha256": "<sha256>" }],
    "tests_sha256": "<sha256>",
    "diff": "mutation/diff.patch",
    "diff_sha256": "<sha256>"
  },
  "execution": {
    "execution_id": "<run-id>",
    "runner": "stryker",
    "selection": {},
    "totals": {},
    "mutants": []
  },
  "adjudication": {},
  "integrity": {
    "adjudication_sha256": "<sha256>",
    "semantic_digest": "<sha256>",
    "report_sha256": "<sha256>"
  }
}
```

`producer.adapter_commit` identifies the adapter. `subject.base_commit` and `subject.head_commit` identify the code that was evaluated. They are allowed to differ. `subject.repository` is required; a local temporary Vouch repo can consume evidence for a foreign subject, but the subject identity remains anchored.

`subject.tests` is a list because automatic test selection can involve more than one test file. `tests_sha256` is the hash of the sorted list. `producer.environment.files` pins the lockfile, test-runner config, TypeScript config, and any explicit `--env-file` that can change execution.

## Mutation identity

Three identifiers have different jobs:

| Identifier    | Scope           | Use                                                                   |
| ------------- | --------------- | --------------------------------------------------------------------- |
| `mutant_id`   | One execution   | Associate a decision inside `execution_id`.                           |
| `fingerprint` | Strict identity | Unique within an execution; binds subject, range, and source span.    |
| `match_key`   | Cross-version   | Line-shift-tolerant comparison for baselines; never for adjudication. |

`fingerprint` includes the repository, source path, source SHA-256, head commit, mutator, replacement, full start/end range, and the original source span. Two different mutations must not share it. If two mutants in one execution have the same fingerprint, the check fails closed with `MUTATION_FINGERPRINT_COLLISION`; it does not pick one.

Adjudication decisions are keyed by `mutant_id` inside the report's `execution_id`. The fingerprint is an additional identity check, not the association key. `match_key` exists only so `compare`-style baseline matching can survive line insertions without weakening adjudication identity.

## Identity layers

| Layer             | Field                       | Purpose                                                        |
| ----------------- | --------------------------- | -------------------------------------------------------------- |
| Exact artifact    | `anchor.artifact_sha256`    | Byte identity of the report file.                              |
| Internal report   | `integrity.report_sha256`   | Consistency of the report without its own hash.                |
| Meaningful result | `integrity.semantic_digest` | Mutants, statuses, identities, config, environment, decisions. |
| Execution         | `execution.execution_id`    | Identifies one run; excluded from semantic reproducibility.    |
| Producer          | `producer.adapter_commit`   | The adapter code that produced the evidence.                   |
| Subject           | `subject.*_commit`          | The repository code the evidence describes.                    |

`semantic_digest` sorts tests and mutants, canonicalizes adjudication decisions, and excludes `generated_at`, `execution_id`, `duration_ms`, array order, and the integrity block. Two runs with the same subject, config, environment, mutants, statuses, and decisions have the same semantic digest even when the artifact bytes differ.

`anchor.artifact_sha256` is in the anchor, not in the report, because a file cannot contain its own byte hash without circularity. The anchor binds the exact artifact, the internal report hash, the adjudication hash, the semantic digest, the producer identity/config/environment, and the subject commits/source/tests/diff.

## Check behavior

The check recomputes:

- the artifact hash;
- the producer config and environment hashes;
- the source, test, and diff hashes against the current tree;
- the environment file hashes when policy requires it;
- the adjudication hash;
- the semantic digest;
- the report hash;
- execution totals from per-mutant statuses;
- agreement totals from decisions;
- fingerprint uniqueness within the execution.

A report for another source/test/diff is a stale report, not evidence for the current tree. A changed environment file is an environment mismatch, not a pass.

## Two result axes

The check reports two separate axes:

| Axis                     | Question                                                                             |
| ------------------------ | ------------------------------------------------------------------------------------ |
| `mutation_policy_result` | Did the adjudicated survivors, no-coverage, and indeterminate cases meet the policy? |
| `execution_completeness` | Did the mutation run complete, or are there timeouts/errors?                         |

The overall process result still has to be one value for Vouch. Timeouts and execution errors take precedence with `error`; otherwise a policy failure is `fail`; otherwise `pass`. The summary and details show both axes, so an `error` caused by timeouts does not hide the policy finding that twelve non-equivalent in-scope survivors exist. Conversely, a timeout-only run can show `mutation_policy_result: pass` while `execution_completeness: incomplete`.

## Per-survivor review

`bench/code-mutation/review.mjs` renders a Markdown `mutation-review.md` from the normalized report, the adapter evidence, and the adjudication input. Each survivor shows:

- `mutant_id` and full fingerprint;
- file and full source range;
- original source line and replacement;
- covered test files and test names when available;
- execution result;
- provisional adjudication and reviewer agreement;
- rationale, when the adjudication input provides one;
- `human_calibration` status.

No-coverage and timeout cases have their own sections and are labeled as not a pass. The Markdown is a derived view; the normalized JSON and anchor remain authoritative.

## Authenticity

Internal hashes alone are not authenticity. An attacker who can edit the report can recompute every internal hash. The check therefore requires an **anchor** pinned outside the mutable report:

- `.vouch/mutation-anchor.json` for the normal evidence;
- a sibling `.anchor.json` for each calibration fixture.

The demo includes:

- `tampered-survivor.json`, which rewrites an adjudication and recomputes every internal hash; it is rejected with `MUTATION_ANCHOR_MISMATCH`.
- `environment-mismatch.json`, which is internally consistent and anchored, but changes the declared environment-file hash; it is rejected with `MUTATION_ENVIRONMENT_MISMATCH`.
- `semantic-digest-mismatch.json`, which is internally consistent and anchored, but changes the semantic digest; it is rejected with `MUTATION_SEMANTIC_DIGEST_MISMATCH`.

In a real repository, `.vouch` must be protected by branch protection and CODEOWNERS. If an attacker can modify the anchor and the check together, no local check can establish authenticity; that is a trust-base problem, not a hash problem.

## Check policy

The policy is explicit and separate from the evidence. The demo uses `mutation/policy.json`.

| Situation                                   | Result                                       |
| ------------------------------------------- | -------------------------------------------- |
| Relevant mutation killed                    | compatible with pass                         |
| Non-equivalent, in-scope survivor           | fail `MUTATION_SURVIVOR`                     |
| Equivalent, agreed provisional adjudication | pass if policy allows                        |
| Out of scope                                | excluded and counted                         |
| No coverage                                 | fail or error by policy; never implicit pass |
| Timeout                                     | error                                        |
| Invalid report, hash, or environment        | error                                        |
| Disputed or indeterminate                   | policy-defined; never invented consensus     |

`pass` means the declared policy was met, not that the code is correct. The summary always includes the full denominator: mutants, killed, survived, no-coverage, timeout, error, unresolved, out-of-scope, and advisory.

## Provisional AI

`provisional_ai` is part of the check result and review, not a hidden implementation detail. The demo includes `human_calibration: pending`; it does not claim human review. The AI adjudication is produced before Vouch runs and is bound by hash. Reviewer disagreements are preserved in `reviewer_agreement`; they are not collapsed into agreement.

## Example

[`examples/mutation-evidence-demo`](../examples/mutation-evidence-demo/) has its own `.vouch` and fixtures for:

- GOOD: all relevant mutations killed.
- BAD: a non-equivalent in-scope survivor fails the gate.
- No coverage, timeout, indeterminate, out-of-scope, corrupt, tampered, environment mismatch, and semantic digest mismatch.
- A stale report after source or environment changes.

Run `npm run test:mutation-example` to execute the check fixtures and the Vouch end-to-end smoke.

## Boundaries

- The example uses a local fixture adapter; the Stryker adapter emits the same normalized package for real runs.
- No claim-graph relation is introduced yet.
- No native `vouch mutation` command is introduced yet.
- No trust-base or gate policy change is part of this experiment.

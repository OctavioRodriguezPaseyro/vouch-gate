# Vouch specification v1 (draft)

Status: draft, schema version `1`. The wire format is frozen at v1.0 after dogfooding.

## 1. Purpose

Vouch binds a change to a set of falsifiable claims and machine-checkable evidence, so a human can decide whether to merge without reconstructing the change from scratch.

The spec is deliberately small. It does not define a programming language, a theorem prover, or an LLM interface. It defines files, a process protocol, an evidence bundle, and gate rules.

## 2. Files

```
.vouch/
  claims.yaml
  change.yaml
  policy.yaml
  checks/
  fixtures/
  artifacts/       # generated, gitignored
```

- `claims.yaml` is the catalog. It is human-owned and CODEOWNED.
- `change.yaml` is per-PR. It declares the task, scope, and selected claims. It is human-owned and protected by CODEOWNERS; the agent reads it but does not edit it. This is what makes the scope fence real rather than self-declared.
- `policy.yaml` is human-owned.
- `checks/` and `fixtures/` are human-owned.
- `artifacts/`, `evidence.json`, `gate.json`, and `REVIEW.md` are generated and gitignored by the scaffold.
- `claims.yaml`, `change.yaml`, `policy.yaml`, and `waivers.yaml` are strict: an
  unknown key is a configuration error, not an ignored field. Claim `severity`,
  `owner`, and `always_run` are required, and every declared `source` or
  `sources[]` entry requires a `sha256:` hash. This makes a typo such as
  `always_runs` or `sorce` fail closed instead of silently disabling a check.

## 3. Claim catalog

```yaml
version: 1
claims:
  - id: string
    statement: string
    severity: blocker | high | medium | low
    owner: human | agent
    always_run: boolean
    check: string
    timeout_seconds: integer
    retry:
      attempts: integer
      required_passes: integer
      on: [fail, error]
    calibration:
      good: path # optional when a mutant case provides the baseline
      bad: path | [path] # legacy, optional
      cases:
        - { name, bad: path }
        - { name, mutant: { revert: commit, paths: [path] } }
        - { name, mutant: { patch: .vouch/mutants/file.patch } }
      runs: integer
    source:
      kind: catalog | test | adr | manual
      path: path
      locator: string
      hash: sha256:...
    statement_source:
      kind: catalog | test | adr | manual
      path: path
      locator: string
      hash: sha256:...
    artifacts: [path]
    tags: [string]
    env:
      KEY: value
      FROM_PROCESS: "${NAME}"
```

Rules:

- `id` is stable and unique. It must not encode a PR number.
- `statement` must be falsifiable. “Works correctly” is invalid.
- `severity: blocker` means the gate fails if the claim does not pass.
- `owner: human` means the claim and its check are in a human-owned path. A blocker must be human-owned by default.
- `always_run: true` means the claim runs on every PR, even if not selected. This is the regression set.
- `check` is a shell command or executable path, run from the repository root.
- `retry` is an explicit N-of-M policy for the normal run: run `attempts`, require `required_passes`, and retry only the statuses listed in `on`. A mixed result that meets the policy passes with `flaky: true` and a gate warning; a mixed result that does not meet it is `CHECK_FLAKY`. Calibration is not retried; use `calibration.runs`.
- `calibration` is optional in the schema but required by default policy for blockers.
- `calibration.runs` repeats each calibration case. If runs disagree on status or code, the case is an error (`CALIBRATION_FLAKY`) and calibration fails closed.
- `artifacts` are paths produced by the check, relative to `VOUCH_ARTIFACT_DIR` or the repository root.
- `env` adds environment variables to the check process. `${NAME}` is expanded from the parent process; `${NAME:-default}` uses the fallback when the variable is missing or empty. A reference with no fallback stays literal when missing.

## 4. Change selection

```yaml
version: 1
task: string
title: string
scope:
  allow: [glob]
  deny: [glob]
claims: [claim_id]
assumptions: [string]
not_covered: [string]
trusted_base: [string]
rollback: string
```

Rules:

- `scope.allow` must match every changed file. `scope.deny` takes precedence.
- `scope.allow` must not match the trust base: `claims.yaml`, `change.yaml`, `policy.yaml`, `checks/**`, or `fixtures/**`. Those paths are human-owned. A task-setup PR that changes them is a separate, explicitly reviewed change.
- `claims` selects claims. `always_run` claims are added automatically.
- A feature PR cannot add new claims to the catalog. Add the claim in a separate, human-reviewed PR first.
- `assumptions`, `not_covered`, and `trusted_base` are copied into the bundle and the review. They are not optional decoration; they are the boundary of the proof.

## 4.1 Claim sources

A claim may record where it came from:

- `source` is the check source (a test file or a generated script).
- `statement_source` is the statement source (a Markdown check table or an ADR block).

Each source may carry a SHA-256. The gate verifies both hashes for the claims it runs. A changed source fails with `STALE_CLAIM_SOURCE`; a missing source fails with `CLAIM_SOURCE_MISSING`.

`vouch claims import` compiles `claims.yaml` from a Markdown table, ADR blocks, and `@vouch` test annotations. The generated lock is reviewed and committed. See [`claims.md`](claims.md).

## 5. Check protocol

### Environment

| Variable             | Meaning                                         |
| -------------------- | ----------------------------------------------- |
| `VOUCH_CLAIM_ID`     | Claim id                                        |
| `VOUCH_COMMIT`       | Head commit                                     |
| `VOUCH_BASE`         | Base commit                                     |
| `VOUCH_REPO_ROOT`    | Repository root                                 |
| `VOUCH_ARTIFACT_DIR` | Artifact directory for this run                 |
| `VOUCH_RESULT_FILE`  | Path for the JSON result                        |
| `VOUCH_MODE`         | `normal`, `calibration_good`, `calibration_bad` |
| `VOUCH_FIXTURE`      | Fixture path in calibration mode                |

### Result

```json
{
  "status": "pass | fail | error | not_applicable",
  "code": "STABLE_MACHINE_CODE",
  "summary": "human-readable one-liner",
  "details": {},
  "artifacts": ["report.json"],
  "metrics": { "checked": 1234, "failed": 0 },
  "failing": ["suite > test name"]
}
```

- The result may be written to `VOUCH_RESULT_FILE` or printed as JSON on stdout.
- If no JSON is available, the exit code decides: `0` pass, `1` fail, `2` error, `3` not applicable.
- If JSON and exit code disagree, the result is an error. Never a pass.
- `code` is a stable interface. `pass` should not carry an error code; `fail` should carry one when a calibration case expects it; `error` never satisfies `expect.code`.
- `failing` is an optional array of failing test names. `expect.failing` compares it as an exact set.
- `not_applicable` is a valid check status. It blocks a required claim like `fail` or `error`; it is not a policy waiver.
- A check that declares an artifact but does not produce it fails the gate.

### Calibration

For a claim with `calibration`:

1. If `calibration.good` is present, run with `VOUCH_MODE=calibration_good` and `VOUCH_FIXTURE=<good>`; expect `pass`. If it is absent, the claim's normal `vouch run` result is the good baseline.
2. Run once per fixture case with `VOUCH_MODE=calibration_bad`; each must return `fail`.
3. Apply each mutant case in a temporary `git worktree` at the bundle commit. `revert` undoes the changes of that commit on `paths`; `patch` applies a repo-relative patch under `.vouch/mutants/`. Run the check with `VOUCH_MODE=calibration_mutant` and no fixture; it must return `fail`.
4. If a case declares `expect.code`, the observed `code` must match and the status must be `fail`; an `error` never matches. If it declares `expect.failing`, the observed `failing` set must match exactly unless `expect.allow_extra` is true. `>` and spaces are equivalent between test-name components.

Mutant calibration is for test-backed claims whose check ignores `VOUCH_FIXTURE`. The natural bad case is the code before the fix. The temporary worktree links `node_modules`, `.venv`, and `venv` from the main checkout when present; the main worktree is never modified. Mutant application uses a three-way merge when plain context no longer fits, resolving conflicts to the pre-fix side. An unappliable mutant is `error` with `MUTANT_STALE`; a missing source is `MUTANT_INVALID`. `vouch mutants refresh --claim <id>` proposes a current-context patch for a `revert` case. A patch file is trust-base: it must live under `.vouch/mutants/`, and changing it after `vouch run` fails the gate with `STALE_MUTANT`.

If a bad or mutant case passes, calibration is `uncalibrated`. If all fail but a code does not match, it is `unverified`. If a run or mutant application errors, calibration is `error`. Policy decides whether calibration is required.

## 6. Evidence bundle

```json
{
  "schema_version": "1",
  "bundle_id": "sha256:...",
  "commit": "...",
  "base": "...",
  "branch": "...",
  "task": "...",
  "title": "...",
  "change_file": ".vouch/change.yaml",
  "catalog_hash": "sha256:...",
  "change_hash": "sha256:...",
  "policy_hash": "sha256:...",
  "vouch_version": "0.13.4",
  "claim_inputs": [
    {
      "claim_id": "API-404",
      "path": "tests/api/test_unknown_id.py",
      "sha256": "sha256:..."
    }
  ],
  "claims": [],
  "scope": { "allowed": [], "actual": [], "violations": [] },
  "budget": {
    "max_files": 20,
    "files": 1,
    "max_changed_lines": 600,
    "changed_lines": 10,
    "tests": {
      "max_files": 20,
      "files": 3,
      "max_changed_lines": 2000,
      "changed_lines": 800,
      "ok": true
    },
    "excluded_files": 2,
    "excluded_lines": 2400,
    "ok": true
  },
  "trusted_base": [],
  "assumptions": [],
  "not_covered": [],
  "rollback": "...",
  "waivers": [
    {
      "id": "W-2026-12-06-1",
      "claim_id": "CHECK-ERRORS",
      "reason": "Known provider outage; fix tracked in issue #123.",
      "approver": "owner",
      "created_at": "2026-12-06T00:00:00.000Z",
      "expires_at": "2026-12-13T00:00:00.000Z",
      "status": "applied"
    }
  ],
  "waivers_hash": "sha256:...",
  "worktree_dirty": false,
  "verdict": "pass | fail | incomplete",
  "started_at": "...",
  "finished_at": "..."
}
```

### Canonicalization and hashing

- Canonical JSON follows RFC 8785 for the subset Vouch emits.
- `bundle_id = sha256(canonical JSON excluding bundle_id)`.
- Artifacts record `path`, `sha256`, and `bytes`.
- A claim with `retry` records every `attempt`, plus `flaky` when a mixed result passes.
- The configured Vouch directory (`.vouch/**`) is excluded from the diff budget but still counts for scope.
- `commit` must equal the checked-out HEAD at merge time.
- `base` must be an ancestor of HEAD.
- Bundles are stored as CI artifacts. They may be committed to the PR branch for audit, but generated bundles should not be committed to `main`.

## 7. Gate rules

| Rule                                          | Default | Code                                                                                                                           |
| --------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Required-severity claims pass                 | on      | `BLOCKER_FAILED`                                                                                                               |
| `always_run` claims present and pass          | on      | `REGRESSION_FAILED`, `MISSING_REQUIRED_CLAIM`                                                                                  |
| Selected claims present                       | on      | `MISSING_SELECTED_CLAIM`                                                                                                       |
| Bundle base matches expected base             | on      | `WRONG_BASE`                                                                                                                   |
| Bundle base is not the evidence commit        | on      | `TRIVIAL_BASE`                                                                                                                 |
| Bundle claims match the current catalog       | on      | `UNKNOWN_BUNDLE_CLAIM`, `BUNDLE_CLAIM_MISMATCH`                                                                                |
| Changed files within scope                    | on      | `SCOPE_VIOLATION`                                                                                                              |
| Scope never covers the trust base             | on      | `PROTECTED_SCOPE`                                                                                                              |
| Code diff within budget                       | on      | `BUDGET_EXCEEDED`, `POLICY_MISMATCH`                                                                                           |
| Test diff within its own budget               | on      | `TEST_BUDGET_EXCEEDED`, `POLICY_MISMATCH`                                                                                      |
| Bundle bound to HEAD                          | on      | `STALE_EVIDENCE`                                                                                                               |
| Base is an ancestor of HEAD                   | on      | `STALE_BASE`                                                                                                                   |
| Catalog and task declaration match the bundle | on      | `STALE_CATALOG`, `STALE_CHANGE_FILE`                                                                                           |
| Blocker checks calibrated                     | on      | `UNCALIBRATED_CHECK`                                                                                                           |
| Blocker claims human-owned                    | on      | `HUMAN_OWNED_BLOCKER`                                                                                                          |
| Claim approvals match the subject             | off     | `CLAIM_NOT_APPROVED`, `CLAIM_APPROVAL_STALE`                                                                                   |
| Human-owned change file unchanged             | on      | `CHANGE_FILE_CHANGED`                                                                                                          |
| Task file exists at the base commit           | on      | `TASK_FILE_MISSING_AT_BASE`                                                                                                    |
| Flaky N-of-M pass remains visible             | on      | `CHECK_FLAKY` (warning)                                                                                                        |
| Claim removals/downgrades blocked             | on      | `CLAIM_REMOVED`, `CLAIM_DOWNGRADED`                                                                                            |
| Statement/check changes blocked               | on      | `CLAIM_CHANGED`, `CHECK_CHANGED`                                                                                               |
| Artifacts present and hashed                  | on      | `ARTIFACT_MISSING`                                                                                                             |
| Claim sources match the lock                  | on      | `STALE_CLAIM_SOURCE`, `CLAIM_SOURCE_MISSING`                                                                                   |
| Waiver file matches the bundle                | on      | `STALE_WAIVERS`                                                                                                                |
| Mutant patch matches the bundle               | on      | `STALE_MUTANT`                                                                                                                 |
| Waiver valid, unexpired, and approved         | on      | `WAIVER_EXPIRED`, `WAIVER_TOO_LONG`, `WAIVER_MISSING_APPROVER`, `WAIVER_UNKNOWN_CLAIM`, `WAIVER_DUPLICATE`, `WAIVERS_DISABLED` |
| Waived claim remains visible                  | on      | `CLAIM_WAIVED` (warning)                                                                                                       |
| Unused waiver remains visible                 | on      | `WAIVER_UNUSED` (warning)                                                                                                      |

A gate result has `verdict: pass | fail` and a list of reasons with `code`, `severity`, `message`, and optional `claim_id`.

## 8. Trusted base

Every bundle should declare what the evidence rests on:

- source documents and their hashes,
- metric definitions and versions,
- human approvers,
- assumptions and known gaps.

Vouch can prove consistency with these. It cannot prove they are true. Making the trusted base explicit is the point.

## 9. Versioning

- `schema_version` versions the wire format.
- The CLI has an independent semver.
- Breaking schema changes require a new `schema_version` and a migration note.
- The v1 schema is frozen at v1.0.

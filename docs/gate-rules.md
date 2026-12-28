# Gate rules

The gate is a policy evaluation over an evidence bundle. It does not run checks. This separation lets a reviewer re-evaluate a bundle under a different policy without re-running anything.

## Default policy

```yaml
version: 1
require:
  severities: [blocker]
  human_owned_blockers: true
  calibration: true
  claim_approval: off
approvals: {}
limits:
  max_files: 20
  max_changed_lines: 600
  max_bundle_age_hours: 24
  exclude:
    - "pnpm-lock.yaml"
    - "data/**"
  tests:
    include:
      - "tests/**"
      - "**/*.test.ts"
    max_files: 20
    max_changed_lines: 2000
claim_changes:
  allow_remove: false
  allow_downgrade: false
  allow_change_file: false
waivers:
  enabled: true
  max_days: 7
  require_approver: true
```

## Rules

### Blocker results

Every claim whose severity is in `require.severities` must have `status: pass`. A `fail`, `error`, or `not_applicable` blocks.

### Severity and required severities

`severity` is a property of the claim; `require.severities` is the policy. A `high` claim can fail while the gate passes if the policy requires only blockers. Use `blocker` for a specific requirement that must block, or add `high` to `require.severities` for a global rule. The review table must still show failed non-required claims, so a policy pass is not read as an all-green result.

### Regression set

Every `always_run: true` claim must be present in the bundle and must pass,
regardless of `require.severities`. A failure is `REGRESSION_FAILED`; a missing
result is `MISSING_REQUIRED_CLAIM`. The gate also requires a result for every
claim selected by `change.yaml` (`MISSING_SELECTED_CLAIM`).

### Scope

Every changed file must match `scope.allow` and must not match `scope.deny`. Deny wins.

The catalog, checks, fixtures, and policy are normally outside the allowed scope for a feature PR. That is deliberate: the agent cannot rewrite the theorem.

The gate also fails with `PROTECTED_SCOPE` if a scope pattern would match any trust-base path, even if the pattern is broad enough to hide the violation (for example `**`).

### Budget

The change must stay within `max_files` and `max_changed_lines`. Small changes are easier to review and less likely to hide a regression.

Renames are evaluated as a deletion of the old path plus an addition of the new one (`git diff --no-renames`). Both paths count for scope and for the line budget, so moving a denied file into an allowed directory still violates scope.

`limits.exclude` is a list of glob patterns for files that do not count toward the budget, such as lockfiles or generated data batches. Excluded files still count for scope: they must be inside `scope.allow` and cannot hide a trust-base or denied-path violation. The bundle records `excluded_files` and `excluded_lines`, and the review shows them.

The trust base (`.vouch/**` or the configured Vouch directory) is automatically excluded from the code budget. It still counts for scope, so a bootstrap PR still fails with `SCOPE_VIOLATION`; it does not also fail `BUDGET_EXCEEDED` just because the new checks and fixtures are large.

`limits.tests` gives test files their own budget instead of hiding them in `exclude`. Files that match `tests.include` count only toward the test budget; every other non-excluded file counts toward the code budget. Test files remain in scope and remain visible in the review. If any test file does not match `include`, it counts against the code budget, which fails closed toward more review rather than less.

`limits.docs` works the same way for documentation (`**/*.md`, `docs/**`, or any declared globs), with its own `budget.docs` and `DOCS_BUDGET_EXCEEDED`. A file matched by both `tests.include` and `docs.include` counts once as a test. If no category is declared, all non-excluded files count toward the single code budget, as before.

The bundle records `budget.tests` and `budget.docs` with their own `max_files`, `files`, `max_changed_lines`, `changed_lines`, and `ok`. The gate reports `TEST_BUDGET_EXCEEDED` and `DOCS_BUDGET_EXCEEDED` separately from `BUDGET_EXCEEDED`, and `budget.ok` requires every configured budget to pass. The gate compares the recorded counts against the **current** `policy.limits`; if the bundle recorded different maxima, it fails with `POLICY_MISMATCH` rather than trusting the bundle's limits. The bundle also records `policy_hash`; changing any policy field, including `limits.exclude`, `tests.include`, or `docs.include`, fails with `POLICY_MISMATCH` until the evidence is rerun.

### Freshness

- `bundle.commit` must equal `HEAD`.
- `bundle.base` must be an ancestor of `HEAD`.
- `--post-merge` uses `HEAD^1` as the base for a merge commit. A fast-forward or rebase must pass an explicit pre-merge base (`--base` for run, `--expect-base` for gate/attest); a single-parent `HEAD` without one fails closed. A bundle whose base equals its commit is still `TRIVIAL_BASE`.
- The bundle must be younger than `max_bundle_age_hours`.

A stale bundle is a failed gate, not a warning. The catalog and task declaration must also match the hashes recorded in the bundle; if either changed after `run`, the gate fails with `STALE_CATALOG` or `STALE_CHANGE_FILE`.

### Retries

A claim may declare `retry: { attempts, required_passes, on }`. Every attempt is recorded. The claim passes only if enough attempts pass and every non-pass status is explicitly retryable. A mixed result that meets the policy produces a `CHECK_FLAKY` warning; one that does not is `CHECK_FLAKY` error. No retry configuration means one attempt, as before.

### Calibration

For required severities, the claim must declare calibration and the calibration must be `calibrated`: the good baseline passes, and every bad fixture or mutant case fails. Test-backed claims can omit `good` and use the normal run as the baseline; their bad case is a `revert` or a versioned `.vouch/mutants/*.patch`. A missing calibration is `UNCALIBRATED_CHECK`. A mutant that can no longer be applied is `MUTANT_STALE`; a missing commit or patch is `MUTANT_INVALID`. A mutant patch that changes after the bundle is `STALE_MUTANT`.

### Human ownership

Blockers must be `owner: human` by default. This is the separation between the
agent that writes the proof and the human who writes the theorem. `owner` is a
declaration of responsibility; it is **not** proof that a human approved the
claim. For verifiable authority, enable `require.claim_approval` and use signed
`vouch-approval/*` tags. See [`claim-approvals.md`](claim-approvals.md).

### Change file

`change.yaml` or `.vouch/changes/<task>.yaml` is the human-owned task declaration. The bundle records `change_file`; the gate loads that exact file. If it differs from the base commit, the gate fails with `CHANGE_FILE_CHANGED`. If a task file under `.vouch/changes/` did not exist at the base commit, it fails with `TASK_FILE_MISSING_AT_BASE`. The gate requires a result for every claim selected by that file; `vouch run --claim` cannot silently skip one. `claim_changes.allow_change_file` must be explicitly enabled to allow either case. A feature PR must not widen its own scope.

Task-setup PRs that add or change the declaration are a separate, human-reviewed operation. Add the task file to `main` before the feature work; enable `allow_change_file` only for the setup policy, then turn it off. See [`tasks.md`](tasks.md).

### Claim diff

The gate compares the base catalog to the head catalog:

| Change                         | Default               |
| ------------------------------ | --------------------- |
| Add a claim                    | allowed               |
| Remove a claim                 | `CLAIM_REMOVED`       |
| Lower severity                 | `CLAIM_DOWNGRADED`    |
| Change statement               | `CLAIM_CHANGED`       |
| Change a blocker check command | `CHECK_CHANGED`       |
| Remove calibration             | `CALIBRATION_REMOVED` |

This is the rule that stops an agent from “fixing” a red gate by deleting the red claim.

### Claim approvals

`require.claim_approval` is `off` by default for compatibility. When set to
`blockers` or `all`, every matching claim in the current catalog needs a valid
approval tag whose subject matches the claim definition, the approval-relevant
policy, and the check/fixture/source bytes.

| Condition                       | Reason                 |
| ------------------------------- | ---------------------- |
| No approval tag                 | `CLAIM_NOT_APPROVED`   |
| Claim, policy, or check changed | `CLAIM_APPROVAL_STALE` |
| Invalid signature or verifier   | `CLAIM_APPROVAL_STALE` |

Approval is derived from git tags, not from `owner` or a YAML field. Use
`vouch claims approve --claim <id>` and push the tag. Local signing requires an
interactive confirmation; CI should use an external `approvals.verify_command`.
The default git verifier also requires the signer fingerprint in
`approvals.allowed_signers`; a valid signature from an unauthorized key is
rejected. The subject includes a stable `repository_id`, the claim, the
approval-relevant policy, check/fixture/source bytes, and any
`approvals.subject_paths`. An opaque check without declared sources is
incomplete and cannot be approved. See [`claim-approvals.md`](claim-approvals.md).

### Approval metadata

Vouch does not read GitHub labels. `claim_changes.require_label` is not enforced; if it is present, every command that loads the policy fails explicitly. GitHub labels, branch protection, and `CODEOWNERS` remain useful external controls, but they are not a substitute for a verifiable claim approval when `require.claim_approval` is enabled.

### Check and fixture inputs

The bundle records `claim_inputs`: the check-command files, declared sources, and
calibration fixtures that implement each claim, with their SHA-256 hashes. The
gate recomputes those inputs from the current repository and fails with
`CHECK_INPUT_CHANGED` if a check or fixture changed after `vouch run`. It also
compares the PR diff to the selected blocker claim inputs and fails with
`CLAIM_INPUT_CHANGED_AT_BASE` if a check, fixture, or declared source changed in
the same PR. Update those files in a separate human-approved change. The input
resolver follows interpreter script arguments, including extensionless files,
and recursive shell wrappers such as `sh -c "node highcheck"`. If a command
contains a dynamic dependency (`$VAR`, backticks, command substitution),
shell globbing, brace expansion, shell command separators/pipelines,
Windows `%VAR%`/`!VAR!` expansion, or exceeds the recursion limit, the gate
fails with `CLAIM_INPUT_ANALYSIS_INCOMPLETE` unless the claim declares
`sources[]`. Opaque
commands such as `npx jest` also need declared `sources[]` to cover their
implementation.

### Claim sources

If a selected claim records a `source` or `statement_source` hash, the gate verifies it. A changed test, catalog, or ADR fails with `STALE_CLAIM_SOURCE`; a missing or unreadable file fails with `CLAIM_SOURCE_MISSING`; a directory fails with `CLAIM_SOURCE_NOT_FILE`. Regenerate the lock with `vouch claims import` and review the diff.

This is the rule that stops an agent from weakening the test or the ADR that justifies a claim.

### Artifacts

Every declared artifact must exist and its hash must match. A missing artifact is `ARTIFACT_MISSING`.

### Worktree

A dirty worktree is a **blocker**. Vouch checks the worktree status before and after the checks; if a check writes to the repository, the bundle is marked dirty and the gate fails. The evidence must describe the committed tree; an uncommitted file can change the code after the checks ran. Commit first, then run the gate.

Gitignored files are invisible to this check. A check that writes `.env`, `coverage/`, or another ignored path does not mark the bundle dirty. Checks that need to persist output must write to `VOUCH_ARTIFACT_DIR`; checks that generate source or fixtures must commit them or declare them as artifacts.

## Gate result

```json
{
  "verdict": "fail",
  "reasons": [
    {
      "code": "SCOPE_VIOLATION",
      "severity": "blocker",
      "message": "README.md: outside the allowed scope"
    }
  ],
  "checked_at": "2026-12-01T12:00:00Z",
  "bundle_id": "sha256:..."
}
```

Exit codes: `0` pass, `1` fail, `2` invalid config, `3` check error, `4` stale evidence, `5` tampered or unverifiable bundle.

When claim approvals are enforced, `gate.json` also includes an `approvals` array with the derived `approved` / `proposed` / `stale` state, subject hashes, approver, commit, tag, and stale reason.

## Waivers

A waiver is a human-owned, time-limited exception declared in `.vouch/waivers.yaml`. It can cover one of three things (`kind`, default `claim`):

```yaml
version: 1
waivers:
  - id: W-2026-12-06-1
    kind: claim
    claim_id: CHECK-ERRORS
    reason: "Known provider outage; fix tracked in issue #123."
    approver: "owner"
    created_at: "2026-12-06T00:00:00.000Z"
    expires_at: "2026-12-13T00:00:00.000Z"
  - id: W-2026-12-20-1
    kind: scope
    paths: [".github/**", ".opencode/**"]
    reason: "Agent configuration reviewed in PR #303."
    approver: "owner"
    created_at: "2026-12-20T00:00:00.000Z"
    expires_at: "2026-12-21T00:00:00.000Z"
  - id: W-2026-12-20-2
    kind: budget
    budget: docs # code (default), tests, or docs
    commit: "<exact commit sha>"
    max_changed_lines: 2600
    reason: "Roadmap rewrite; reviewed in two passes."
    approver: "owner"
    created_at: "2026-12-20T00:00:00.000Z"
    expires_at: "2026-12-21T00:00:00.000Z"
```

Rules:

- `policy.waivers.enabled` must be `true`; every waiver needs a reason, an approver, `created_at`, and `expires_at`. `expires_at` must be after `created_at`, and the lifetime must not exceed `policy.waivers.max_days`. `policy.waivers.require_approver` enforces a non-empty approver.
- `kind: claim` names one claim and applies only when its status is `fail`. It does **not** waive an `error`, a missing artifact, stale evidence, a dirty worktree, or an uncalibrated/human-owned blocker.
- `kind: scope` lists path globs and applies only to matching `SCOPE_VIOLATION` findings. It **never** covers protected trust-base paths (`.vouch/**`, checks, fixtures, policy, waivers), `PROTECTED_SCOPE`, or `CLAIM_INPUT_CHANGED_AT_BASE`. It does not modify `scope.allow`.
- `kind: budget` names the exact `commit`, the budget category (`code`, `tests`, `docs`), and raised `max_files` and/or `max_changed_lines`. It applies only to that commit and can only raise limits, never lower them.
- The gate revalidates the current waiver file against the bundle hash. If the file changed after `vouch run`, the gate fails with `STALE_WAIVERS`.
- An applied waiver is recorded in the bundle and review and produces a `CLAIM_WAIVED`, `SCOPE_WAIVED`, or `BUDGET_WAIVED` warning. The original violation remains visible.
- An expired, too-long, missing-approver, unknown-claim, duplicate, invalid-target, or disabled waiver is a blocker. An unused waiver produces a `WAIVER_UNUSED` warning.
- `.vouch/waivers.yaml` is protected trust base: `scope.allow` must not include it. Only a human with trust-base write access can grant an exception; an agent cannot waive its own gate.

There are no silent skips.

## Human overrides

When a human owner deliberately merges a red gate, `vouch override` creates a signed, commit-bound override record for the exact bundle and gate result. `vouch attest --override <file> --trust-key <pub.pem>` writes an attestation with `decision: "human_override"` while preserving `gate.verdict: "fail"` and every red reason. `vouch verify --notes-ref --trust-key <pub.pem>` fails closed unless `--allow-override` is also given, and then prints `WARN HUMAN_OVERRIDE` rather than a green gate.

Only policy-shape blockers are overridable: `SCOPE_VIOLATION`, `BUDGET_EXCEEDED`, `TEST_BUDGET_EXCEEDED`, `DOCS_BUDGET_EXCEEDED`, `CHANGE_FILE_CHANGED`, and `TASK_FILE_MISSING_AT_BASE`. Integrity, claim-diff, calibration, ownership, stale-evidence, and dirty-worktree findings are never overridable. See [`overrides.md`](overrides.md).

## CI trust base

Without GitHub branch protection, protecting `.github/` stops nothing: the real
risk is the script that runs the gate (`tools/ci.sh`) and the script that
verifies evidence at deploy (`deploy/scripts/`). Declare them in
`policy.protected_paths`:

```yaml
protected_paths:
  - "tools/ci.sh"
  - "deploy/scripts/**"
```

Those paths behave like the rest of the trust base: `scope.allow` must not
match them (`PROTECTED_SCOPE`), and gate scope validation fails if it does.
Protect them with CODEOWNERS or server-side branch rules as well.

`vouch doctor` scans tracked files for scripts that invoke `vouch
run|gate|attest|verify|override|sign|check` and warns about any entrypoint not
covered by `protected_paths`, an empty `protected_paths` list, or a shallow git
clone (which breaks mutant calibration). Use `vouch doctor --strict` in local
CI to fail on warnings.

## Service-dependent claims

A claim may declare `requires_services: [mongo]` when its check needs an external service. Checks receive `VOUCH_REQUIRES_SERVICES` and should report `status: "error"` with `code: "SERVICE_UNAVAILABLE"` when the service cannot be reached.

By default that is an `error` blocker (exit 3), indistinguishable in severity from a broken check but explicit in its code. For cloud agent sessions without the service, `vouch run --allow-missing-services` (also on `vouch check` and `vouch gate`) downgrades only those declared `SERVICE_UNAVAILABLE` claims to `not_applicable` and produces a `SERVICE_UNAVAILABLE` warning with skipped calibration. This is **local-only**, like `--allow-dirty`: `vouch attest` refuses any bundle containing a `SERVICE_UNAVAILABLE` claim, so a merge or deploy gate can never certify an unverified blocker.

## Local dirty mode

`vouch gate --allow-dirty` downgrades `DIRTY_WORKTREE` from a blocker to a warning. Use it only for local review while the worktree still has uncommitted changes. It is never valid for merge or deploy, and the warning says so.

The default remains strict: without the flag, a dirty worktree fails closed. A waiver cannot hide `DIRTY_WORKTREE`.

## Bootstrap PRs

The first PR that introduces `.vouch/**` is a trust-base bootstrap. It normally fails its own gate with `SCOPE_VIOLATION` on the new trust-base files. That is expected: the new authority cannot judge its own introduction. Do not widen `scope.allow` or weaken the policy. Follow [`bootstrap.md`](bootstrap.md) and merge with explicit human approval.

## Policy changes are claim changes

Changing `policy.yaml` can weaken the gate. Treat it as a human-owned change, protect it with CODEOWNERS, and review it like code.

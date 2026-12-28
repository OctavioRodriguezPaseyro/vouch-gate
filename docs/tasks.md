# Per-task change scopes

A single `.vouch/change.yaml` is fine for one task at a time. When several
branches or work threads run in parallel, use `.vouch/changes/<task>.yaml`
instead. The old file remains the default for existing repositories.

## Layout

```
.vouch/
  change.yaml                 # default, optional when changes/ is used
  changes/
    PS-1.yaml
    PS-2.yaml
```

Each task file has the same schema as `change.yaml`:

```yaml
version: 1
task: PS-1
title: "Sincronización semanal"
scope:
  allow: ["services/**", "tests/**"]
  deny: ["data/**"]
claims: [SUPLENCIAS-001]
assumptions:
  - "The weekly run is the only scheduler path."
not_covered:
  - "Backfill is out of scope."
trusted_base:
  - "The fix commit used by the mutant calibration."
rollback: "Revert the commit."
```

## Scaffolding and owner-set caps

Create a task-scoped scaffold directly:

```sh
vouch init --task PS-1
```

In a repository without `.vouch/`, this creates the whole scaffold with
`.vouch/changes/PS-1.yaml` instead of `.vouch/change.yaml`. When `.vouch/`
already exists, it writes only the task file; `--force` replaces that task file
and never touches claims, policy, waivers, or checks. Commit it
in a separate human-approved commit on `main` before starting the feature PR
(`TASK_FILE_MISSING_AT_BASE`).

To stop parallel threads from widening their own authority, the owner can set
upper bounds in `policy.yaml`:

```yaml
task_limits:
  max_scope_patterns: 6
  max_claims: 10
  max_tasks: 20 # optional cap on the number of task files
```

`vouch validate` (and `vouch run`) checks every file under `.vouch/changes/`
against those caps and reports `TASK_SCOPE_TOO_BROAD`, `TASK_TOO_MANY_CLAIMS`,
or `TASK_LIMIT_EXCEEDED`. A task file still cannot change in a feature PR.

## Selection

`vouch run`, `vouch validate`, `vouch gate`, and `vouch claims check --selected`
select the task file in this order:

1. `--task <name>`: `.vouch/changes/<name>.yaml`.
2. The current branch name, or its final component. For branch `feat/PS-1`,
   both `changes/feat/PS-1.yaml` and `changes/PS-1.yaml` match.
3. If `.vouch/changes/` contains exactly one file, that file.
4. `.vouch/change.yaml`.

If more than one file exists and the branch matches none (or more than one),
Vouch fails with `Ambiguous task selection` and asks for `--task`.

`vouch gate` uses the `change_file` recorded in the bundle. `--task` only selects
the config when the bundle has no `change_file`; if the task changed, rerun
`vouch run --task <name>` instead of expecting the gate flag to override the
bundle.

## Approval

`.vouch/changes/**` is trust-base. A task file must exist at the base commit
before the feature PR starts:

- Add or change the task file in a separate human-approved commit on `main`.
- If the selected task file did not exist at the base commit, the gate fails
  with `TASK_FILE_MISSING_AT_BASE`.
- If it changed relative to the base, the gate fails with
  `CHANGE_FILE_CHANGED`.
- Only an explicit `policy.claim_changes.allow_change_file` permits either case;
  use it for task-setup PRs, not feature PRs.

`scope.allow` must never include `.vouch/changes/**`.

## Evidence and review

The bundle records `change_file`, the repo-relative task file that produced the
evidence. `vouch gate` loads that exact file instead of guessing from the
current branch, and the review shows both the task and task file. A task file
cannot be swapped after `vouch run` without failing `STALE_CHANGE_FILE`.

## Example

```bash
git switch -c feat/PS-1
vouch run --task PS-1
vouch gate
vouch review
```

```bash
git switch -c feat/PS-2
vouch run --task PS-2
vouch gate
vouch review
```

Both tasks keep independent scopes and claim selections.

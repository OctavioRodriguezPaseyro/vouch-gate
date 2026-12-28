# Version migrations

Vouch fails closed when its policy or CLI contract changes. This file records
the **breaking or workflow-changing** steps by version, with the symptom you
will see and the exact change to make in `tools/ci.sh`, `scripts/ci.sh`, or
`deploy.sh`.

Upgrade one version at a time on a maintenance commit, not inside a feature PR.
Record upgrades during an external pilot as maintenance, not as pilot results.

## 0.11.0 — per-task change files and git notes

- **What changed:** `.vouch/changes/<task>.yaml` selected by `--task` or branch
  name; `vouch attest` / `vouch verify --notes-ref` for local CI without GitHub
  Actions; explicit N-of-M retries.
- **Symptom:** `Ambiguous task selection` when several files exist under
  `.vouch/changes/`.
- **Action:** pass `--task <name>` to `run`/`validate`/`claims check --selected`,
  or name the file after the branch. A task file must exist at the base commit
  before the feature PR starts (`TASK_FILE_MISSING_AT_BASE`); add it in a
  separate human-approved commit. See [`tasks.md`](tasks.md).

## 0.11.1 — gate-bound attestation

- **What changed:** `vouch attest` requires `.vouch/gate.json` to be a pass for
  the same `bundle_id`; notes carry both bundle and gate.
- **Symptom:** `Legacy 0.11.0 note without a gate result` from `vouch verify
--notes-ref`.
- **Action:** run `vouch gate` after `vouch run`, then `vouch attest`, and push
  `refs/notes/vouch`. Re-attest old commits that need deploy verification.

## 0.11.2 — trust base excluded from the budget

- **What changed:** `.vouch/**` no longer counts toward the diff budget, but
  still counts for scope.
- **Symptom:** bootstrap PR no longer fails `BUDGET_EXCEEDED`, only
  `SCOPE_VIOLATION`.
- **Action:** no CI change. Keep bootstrapping with explicit human approval
  ([`bootstrap.md`](bootstrap.md)).

## 0.12.0 — strict config, `--expect-base`, `TRIVIAL_BASE`, Node 22.5+

This is the upgrade that broke local `--record` flows on `main`.

- **What changed:**
  - Unknown keys in `claims.yaml`, `change.yaml`, `policy.yaml`, and
    `waivers.yaml` are errors.
  - `severity`, `owner`, `always_run`, and declared source hashes are required.
  - `vouch gate` blocks `base == commit` with `TRIVIAL_BASE` unless
    `--allow-trivial-base` is passed (local self-validation only).
  - `vouch attest` refuses a trivial base.
  - `require_label` is rejected explicitly.
  - Node.js `>=22.5.0` is required (`path.matchesGlob`).
- **Symptoms:** `TRIVIAL_BASE`, `unknown key`, `Refusing to attest a bundle
whose base equals its commit`, or a `path.matchesGlob` runtime error.
- **Action in `tools/ci.sh` / `scripts/ci.sh`:**

  ```sh
  # Before (0.11.x on main): self-check with an empty/trivial base.
  vouch run
  vouch gate
  vouch attest

  # From 0.12.0: on main, use the first parent as base.
  vouch run --post-merge
  vouch gate --post-merge
  vouch attest --post-merge
  ```

  For a PR branch, resolve the merge-base explicitly and pass
  `--base "$BASE"` to `run` and `--expect-base "$BASE"` to `gate`/`attest`.
  Never put `--allow-trivial-base` in a merge or deploy pipeline.

## 0.12.1 — `--post-merge` uses `HEAD^1`

- **What changed:** `--post-merge` on `run`, `gate`, and `attest` resolves
  `HEAD^1` as the base.
- **Action:** replace ad-hoc `BASE=$(git rev-parse HEAD^1)` calls with
  `--post-merge`, or pass an explicit base for rebase/fast-forward integrations.

## 0.12.2 — Actions v7 and fail-closed base resolution

- **What changed:** checkout/setup-node/upload-artifact v7 pinned by SHA;
  `git merge-base` failure no longer silently disables `--expect-base`;
  single-parent `--post-merge` warns.
- **Symptom:** `cannot resolve merge-base` or `STALE_BASE` when `ref: head.sha`
  is behind the base tip.
- **Action:** resolve `git merge-base HEAD "$BASE_REF"` and pass that SHA to
  both `run --base` and `gate --expect-base`.

## 0.13.0 / 0.13.1 — signed bundles, gate coverage, claim inputs

- **What changed:**
  - Ed25519 signatures are opt-in (`vouch sign`, `--trust-key`,
    `--require-signature`, `vouch attest --signature`).
  - Signatures must cover the gate result (`gate_sha256`); `vouch sign --gate
.vouch/gate.json`.
  - `CLAIM_INPUT_CHANGED_AT_BASE` blocks a PR that edits a required claim's
    check, fixture, or declared source.
  - The composite action no longer accepts `sign-key` or `trust-key` (it runs PR
    code). Sign in a separate trusted job or on the owner's machine.
- **Symptoms:** `signature does not cover the gate`, `CLAIM_INPUT_CHANGED_AT_BASE`,
  `CLAIM_INPUT_ANALYSIS_INCOMPLETE`.
- **Action:** move the claim/check/fixture change into a separate human-approved
  commit on `main`; sign after `vouch gate`, never in the untrusted job. See
  [`signing.md`](signing.md).

## 0.13.2–0.13.7 — stricter check-input analysis

- **What changed:** unresolved check commands (extensionless scripts, nested
  `sh -c`, dynamic `$VAR`, globs, brace expansion, shell separators, Windows
  `%VAR%`/`!VAR!`) fail closed on required claims with
  `CLAIM_INPUT_ANALYSIS_INCOMPLETE` unless the claim declares `sources[]`.
- **Action:** replace the dynamic command with an explicit script path or
  declare `sources[]` for the check implementation.

## 0.14.0 — explicit post-merge base, full history, integration branches

- **What changed:**
  - `--post-merge` on `run`, `gate`, and `attest` no longer guesses `HEAD^1` for
    a single-parent `HEAD` (squash, rebase, or fast-forward). Merge commits are
    unaffected.
  - Shallow clones are rejected, even when the base commit is present.
  - `gate` and `attest` require the base to be integrated history (default
    branch, `main`/`master`, or `policy.integration_branches`) or an attested
    parent commit. See [`stacked-prs.md`](stacked-prs.md).
  - New optional fields: `kind: scope|budget` waivers, `limits.docs`,
    `protected_paths`, `integration_branches`, `task_limits`, and
    `requires_services`. Versions before 0.14.0 reject them as unknown keys, so
    upgrade every runner and deploy host before using them.
  - Attestations may carry `decision: "human_override"`. Versions before 0.14.0
    reject those notes; upgrade the deploy host first.
- **Symptoms:** `--post-merge: HEAD has one parent`, `Shallow clone detected`,
  `UNATTESTED_STACK_BASE`, or `unknown key` on a runner that was not upgraded.
- **Action in `tools/ci.sh` / `scripts/ci.sh`:**

  ```sh
  # Squash, rebase, or fast-forward integration on main:
  # PRE_MERGE is the tip of main before the integration.
  vouch run --post-merge --base "$PRE_MERGE"
  vouch gate --post-merge --expect-base "$PRE_MERGE"
  vouch attest --post-merge --expect-base "$PRE_MERGE"
  ```

  Fetch full history (`fetch-depth: 0` or `git fetch --unshallow`). If pull
  requests target a branch such as `develop`, add
  `integration_branches: ["develop"]` to `policy.yaml` in a separate
  human-approved commit. Run `vouch doctor` and declare the reported scripts in
  `protected_paths`.

  `vouch verify --since` is optional. It fails a range that contains any claim
  catalog change; see [`git-notes.md`](git-notes.md).

## Quick upgrade checklist for a local CI (`tools/ci.sh`)

```sh
# PR branch
BASE=$(git merge-base HEAD origin/main)
vouch validate
vouch run --base "$BASE"
vouch gate --expect-base "$BASE"
vouch review --out .vouch/REVIEW.md
vouch attest --expect-base "$BASE"

# main after a two-parent merge commit
vouch run --post-merge
vouch gate --post-merge
vouch attest --post-merge
git push origin refs/notes/vouch

# deploy host (before pulling .vouch/)
vouch verify --notes-ref refs/notes/vouch
```

For a squash commit, fast-forward, or multi-commit rebase, `--post-merge` needs
an explicit pre-merge base: `vouch run --post-merge --base <pre-merge-main>` and
`vouch gate/attest --post-merge --expect-base <pre-merge-main>`. A single-parent
`HEAD` without an explicit base fails closed instead of silently guessing
`HEAD^1`.

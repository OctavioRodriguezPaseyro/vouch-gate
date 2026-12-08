# Trust-base approval procedure — bootstrap

**Status:** approved and used for the 0.3.1 bootstrap promotion. No standing exception; each future trust-base change needs a new record.

## Purpose

This procedure defines the only allowed bootstrap path for merging a trust-base change when the ordinary feature gate is red **by design**. It applies only while Vouch lacks a real approver-metadata check (`NO-SELF-APPROVAL`). It must not become a general merge bypass.

The gate must never be reported as passed when it did not pass. The exception is an explicit, auditable, commit-scoped human approval outside the gate, not a simulated gate result.

## Principles

1. The owner is the approver. The agent prepares evidence but cannot approve its own change.
2. The exception is one-time and bound to one exact commit.
3. Global branch protection and required checks are not weakened.
4. The red gate is recorded as red, with its exact codes and reason.
5. The ordinary checks that do pass are recorded with their exact results and bundle hashes.
6. The CLI identity is recorded: declared version, source commit, tag, and SHA-256.
7. Any new commit invalidates the approval; checks and approval must be repeated.
8. After merge, protection is restored and the exception is closed.

## Scope

This procedure covers:

- a trust-base PR that changes `.vouch/**` and is therefore blocked by `SCOPE_VIOLATION` and/or `CHANGE_FILE_CHANGED`;
- a prerequisite policy fix that must change `.vouch/**` to keep the active configuration valid.

It does not cover feature PRs, releases, auto-merge, or a standing bypass.

## Preconditions

Before requesting approval:

- The candidate is committed and the worktree is clean.
- The candidate is based on the current approved `main` or on an approved prerequisite.
- The candidate diff is recorded with `git diff --name-status` and `git diff --stat`.
- The ordinary checks pass on the candidate:
  - `vouch validate`
  - `vouch claims check --selected`
  - `vouch run --base HEAD`
  - `vouch gate --allow-trivial-base`
  - `vouch review`
  - `vouch verify`
- The candidate against its review base produces the expected red gate; the codes and counts are recorded.
- The CLI identity is recorded: version, source commit, tag, CLI SHA-256, and `release.json` SHA-256.
- Manifests are verified: `sha256sum -c` for the claims and self-hosting manifests.
- The approval record in `docs/approvals/` is filled except for the approver-only fields.

### Local-only repositories

If the repository has no remote or branch protection, the exception is a local fast-forward merge after the approval record is complete. Record `local-only; no remote branch protection` as the bypass mechanism. There is no global protection to weaken. Do not push.

## Procedure

### 1. Freeze the candidate

Record:

- branch name;
- base commit and tag;
- head commit;
- PR number or local branch reference;
- `git diff --name-status <base>..<head>`;
- `git diff --stat <base>..<head>`.

If the head changes, stop and restart at step 1.

### 2. Record ordinary checks

Run the commands in the Preconditions section on the frozen head. Record exit codes, summaries, bundle hash, and CLI identity. Do not edit the results.

### 3. Record the expected red gate

Run the gate against the real review base, not `HEAD`:

```sh
REVIEW_BASE=$(git merge-base HEAD <base-ref>)
vouch run --base "$REVIEW_BASE"
vouch gate --expect-base "$REVIEW_BASE"
```

Record the exact findings. A trust-base candidate is expected to show `SCOPE_VIOLATION` for each changed protected path and `CHANGE_FILE_CHANGED` when `change.yaml` changes. Do not describe this as a pass.

### 4. Owner review

The owner reviews:

- the full diff, not only the summary;
- every claim statement, check, fixture, and policy change;
- the manifests;
- the red-gate output and why it is expected;
- the CLI identity and release identity;
- the approval record.

The owner may reject, request changes, or approve. Approval is explicit; silence is not approval.

### 5. Record the approval

Fill the approver-only fields in the approval record:

- approver name and identity;
- date and time in UTC;
- PR or branch reference;
- exact base and head commits;
- decision;
- reason for the exception;
- bypass mechanism;
- scope (one-time, exact commit);
- conditions;
- expiry.

Commit the completed record. That commit is the audit entry. The record must state that the gate was red and why.

### 6. Configure a one-time bypass

Use the repository's existing admin-bypass path or a ruleset exception scoped to the owner and the exact PR/commit. Do not:

- disable required checks globally;
- lower branch protection for other PRs;
- merge a different commit;
- force-push after approval;
- edit `gate.json` or claim a green gate;
- publish npm, push tags, or update Marketplace as part of the bypass.

If the repository has no scoped bypass, stop. Do not disable protection globally.

### 7. Merge

Merge only the approved commit. Prefer a merge commit whose first parent is the approved base; a squash commit is also acceptable. A fast-forward or multi-commit rebase does not create a first-parent integration boundary, so post-merge verification must use the explicit pre-merge base. Record the resulting merge commit.

### 8. Post-merge verification

On the merged commit, run:

```sh
vouch validate
vouch run --post-merge
vouch gate --post-merge
vouch review
vouch verify
```

Record:

- merge commit;
- CLI version, source commit, and SHA-256;
- bundle hash;
- validate/run/gate/review/verify results;
- confirmation that the trust base now has the expected claim count;
- confirmation that `vouch validate` passes.

The gate on `--post-merge` should be green when the integration is a merge or squash commit, because the first parent is the pre-merge main tip. A fast-forward or multi-commit rebase must use the explicit pre-merge base instead; Vouch warns on a single-parent `--post-merge`. This is a self-check, not a substitute for the approved red-gate record.

### 9. Close the exception

Restore any temporary bypass setting. Record:

- bypass removed or expired;
- date and time;
- who restored it;
- confirmation that branch protection and required checks are unchanged;
- link to the merged commit and post-merge evidence.

No standing exception remains. The next trust-base change requires a new record.

## Invalidations

The approval is invalid if:

- the head commit changes;
- the candidate is rebased onto a different base without re-running checks;
- a manifest or check result changes;
- the approval record is edited after the merge to hide the red gate;
- the bypass scope is wider than the exact commit;
- the merge includes files outside the reviewed diff.

## Rollback

If the merge is wrong:

1. Revert the merge commit on `main`.
2. Restore the previous `.vouch` state.
3. Run `vouch validate`, `vouch run --post-merge`, `vouch gate --post-merge`, `vouch review`, and `vouch verify`.
4. Record the revert and the evidence in the same approval record.
5. Do not reuse the approval for a new attempt.

## Prohibited

- Self-approval by the agent.
- A green gate on a change that the gate did not evaluate.
- Global branch-protection disablement.
- A standing `--admin` or bypass policy.
- Auto-merge of trust-base changes.
- Publishing or tagging as part of the bypass.
- Hiding the expected red gate from the review.

## Replacement

This procedure is temporary. Approval metadata is now available through signed
`vouch-approval/*` tags and `require.claim_approval` (or a custom
`approvals.verify_command`). Once the active `NO-SELF-APPROVAL` check is added and
the policy enables claim approval, the gate should verify the approval instead of
relying on this external exception.

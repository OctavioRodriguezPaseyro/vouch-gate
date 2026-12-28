# Bootstrap Vouch in an existing repository

The first PR that adds `.vouch/**` is special: it introduces the authority that will judge future changes. The new trust base cannot fully judge its own introduction.

## What to expect

A bootstrap PR usually fails its own gate with `SCOPE_VIOLATION` on `.vouch/claims.yaml`, `.vouch/change.yaml`, `.vouch/policy.yaml`, `.vouch/waivers.yaml`, `.vouch/checks/**`, or `.vouch/fixtures/**`. That is expected. Do **not** add `.vouch/**` to `scope.allow` or weaken the policy to get a green gate.

The gate message now marks this case as `trust-base bootstrap`.

## Three stages

### 1. Self-validation

The new configuration is valid and its checks work:

```bash
vouch validate
vouch run --base HEAD
vouch gate --allow-trivial-base
```

At this stage there is no trust-base diff against `main`; the goal is to catch invalid YAML, missing fixtures, broken checks, and calibration errors.

### 2. Evaluation against main

Evaluate the bootstrap branch as a change:

```bash
BASE=$(git merge-base HEAD main)
vouch run --base "$BASE"
vouch gate --expect-base "$BASE"
```

Expect a `SCOPE_VIOLATION` for `.vouch/**`. Record it as the bootstrap result. It is not a reason to widen the scope.

### 3. Bootstrap approval

A human owner approves the new trust base through the repository's normal review/CODEOWNERS procedure. Vouch cannot self-authorize its own authority.

If `require.claim_approval` is enabled, create the approval tags from the clean
bootstrap commit after the human review, then push them:

```bash
vouch claims approve --claim <id>
git push origin refs/tags/vouch-approval/<subject-hash>
```

The approval binds the committed claim, policy, and check files. Do not create it
from the agent's feature branch or with a key the agent controls.

After the merge, run the first normal evidence on `main`:

```bash
git switch main
git pull
vouch run --post-merge
vouch gate --post-merge
vouch review --out .vouch/REVIEW.md
vouch attest --post-merge
```

`--post-merge` uses the first parent (`HEAD^1`) as the base. This is correct for
a merge commit or a squash integration. For a fast-forward or a multi-commit
rebase, `HEAD^1` is the previous feature commit; pass the pre-merge main tip
explicitly instead (`vouch run --base <pre-merge-main> --expect-base
<pre-merge-main>` and gate/attest with the same expected base). Vouch warns when
`--post-merge` sees a single-parent commit. `--allow-trivial-base` is only for
the single-commit self-validation; do not use it for post-merge evidence. If the bootstrap commit must be deployable, the owner can certify it with a
signed human override (`vouch override --kind trust_base_approval`, then
`vouch attest --override ... --trust-key ...`). The gate result stays red and
the deploy verifier requires `--allow-override`. See [`overrides.md`](overrides.md).
`--post-merge` uses the first parent (`HEAD^1`) as the base for a merge commit.
For a fast-forward or a multi-commit rebase, `HEAD^1` is the previous feature
commit; pass the pre-merge main tip explicitly instead (`vouch run --post-merge
--base <pre-merge-main>` and gate/attest with `--post-merge --expect-base
<pre-merge-main>`). A single-parent `HEAD` without an explicit base fails
closed. `--allow-trivial-base` is only for the single-commit self-validation;
do not use it for post-merge evidence. If a deploy gate requires a note, bootstrap that note manually with
the owner's approval.

## Rules

- `.vouch/claims.yaml`, `.vouch/change.yaml`, `.vouch/policy.yaml`, and `.vouch/waivers.yaml` are human-owned.
- `.vouch/checks/**` and `.vouch/fixtures/**` are code; review them like code.
- Do not weaken scope, policy, calibration, or ownership to make the bootstrap PR pass.
- Record the bootstrap exception outside the gate; do not hide it in a waiver.
- Keep the first claim small and important. One deterministic guarantee is enough.

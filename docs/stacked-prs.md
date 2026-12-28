# Stacked pull requests

When a child PR is based on an unmerged parent branch, `git merge-base HEAD
origin/main` points to the tip of `main`, so the child's diff includes the
parent's files. The child then fails `BUDGET_EXCEEDED` or `SCOPE_VIOLATION` for
changes it did not make.

## Rule

A stacked PR may use the parent commit `P` as its base **only if `P` has a valid
Vouch attestation** in `refs/notes/vouch`. The evidence chain is explicit:

```
main (M) → parent PR (P, attested) → child PR (C, base=P, attested)
```

If `P` has no attestation note, `gate` fails with `UNATTESTED_STACK_BASE` and
`attest` refuses to write the child's note. A base on `main` needs no extra
note; this does not change the ordinary PR flow.

A base also counts as integrated when it is an ancestor of the remote default
branch (`origin/HEAD`), `main`/`master`, or a branch the owner lists in
`policy.yaml`. `actions/checkout` does not set `origin/HEAD`, so a repository
that integrates into another branch, such as `develop` or `release/1.x`, must
declare it:

```yaml
integration_branches: ["develop"]
```

## Workflow

```sh
# Parent PR is committed at P and its evidence was attested and pushed.
git checkout -b child P

# Work on the child, then evaluate only P..HEAD.
vouch run --base P
vouch gate --expect-base P
vouch review
vouch attest --expect-base P
git push origin refs/notes/vouch
```

`--expect-base P` keeps the exact-base guarantee of `--expect-base` and adds
the note check when `P` is not an ancestor of `main`. If `P` was certified with
a signed human override, pass `--allow-override` to `gate` and `attest` to
accept that parent note explicitly. When the parent merges, rebase the child on
`main`, rerun with the new `main` base, and re-attest; `--post-merge` on `main`
uses `HEAD^1` and needs no special flag.

## Limits

- The notes ref is a git ref: protecting it from unauthorized writes remains
  part of the deployment trust model (`docs/signing.md`). Use
  `--trust-key` (and `--require-signature` where available) to verify signed
  parent notes.
- Stack bases do not waive scope or budget: the child's own diff still has to
  pass every policy check.

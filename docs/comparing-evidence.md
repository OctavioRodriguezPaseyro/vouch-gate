# Comparing evidence bundles

`vouch compare` compares two evidence bundles and classifies each claim as unchanged, fixed, new failure, changed failure, or pre-existing failure. It is a reporting command: it does not run checks, rewrite evidence, or change the gate.

## Why

A blocking claim can fail on a pull request for a reason that already exists on the base branch. Running the gate on the base and the head separately shows whether the failure is new.

`vouch compare` does not replace the gate. The gate still evaluates the head bundle. The comparison tells a reviewer whether a red claim is a regression or a pre-existing condition.

## Generate two bundles

Run the same claims on the base and the head in clean worktrees:

```bash
git worktree add ../vouch-base <base-commit>
cd ../vouch-base
npm ci
vouch run --base <base-commit> --json > /tmp/base-evidence.json

cd ../vouch-head
vouch run --base <base-commit> --json > /tmp/head-evidence.json
```

`vouch run --json` prints the bundle to stdout. It also writes `.vouch/evidence.json`; use the redirect to keep the two bundles separate.

## Compare

```bash
vouch compare --base /tmp/base-evidence.json --head /tmp/head-evidence.json
```

| Classification         | Meaning                                                         |
| ---------------------- | --------------------------------------------------------------- |
| `unchanged`            | Both bundles are non-failing.                                   |
| `fixed`                | The claim fails on the base and passes on the head.             |
| `new failure`          | The claim passes on the base and fails on the head.             |
| `changed failure`      | Both fail, but with a different `code`; treat it as unresolved. |
| `pre-existing failure` | Both fail with the same `code`.                                 |
| `new claim`            | The claim exists only in the head bundle.                       |
| `removed claim`        | The claim exists only in the base bundle.                       |

Use `--strict` to exit `1` when there is a new or changed failure. Without `--strict`, the command exits `0` after a successful comparison.

## JSON

```bash
vouch compare --base base.json --head head.json --json
```

The JSON output contains both bundle identities, every claim comparison, and the summary counts.

## Limitations

- The command verifies bundle integrity hashes. It does not verify artifact files; run `vouch verify` in each worktree for that.
- A flaky claim can move between runs. The gate does not retry or quarantine; treat flakiness as a check defect, compare multiple runs, or use a check with bounded non-determinism.
- A changed failure `code` is not automatically a regression, but it is not safe to call pre-existing either.

# Developer Certificate of Origin (DCO)

Every commit on a pull request branch must carry a `Signed-off-by:` trailer.

The CI job checks out `github.event.pull_request.head.sha`, so the range
`base..HEAD` contains the commits authored on the PR branch. It does **not**
contain the synthetic merge commit that GitHub creates for some pull-request
workflows.

Manual merge commits are part of the branch history and are checked like any
other commit. A merge with conflict resolution needs its own `Signed-off-by:`;
do not hide it behind `--no-merges`.

## Check

```bash
node scripts/check-dco.mjs --base origin/main
```

The script prints the missing commit SHA and exits `1` when a commit lacks the
trailer. It exits `2` for an invalid git range or usage error.

## Tests

[`tests/dco.test.ts`](../tests/dco.test.ts) covers:

- a normal commit with `Signed-off-by`;
- a normal commit without it;
- a synthetic merge that is not part of the branch history;
- a manual merge commit with and without the trailer;
- a series where one commit is missing the trailer.

The workflow change is a protected CI/trust-base change. It is reviewed and
merged separately from product changes.

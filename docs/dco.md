# Developer Certificate of Origin (DCO)

Every commit on a pull request branch must carry a `Signed-off-by:` trailer in
the final trailer block, with the commit author's email. Additional co-signers
are allowed. Dependabot commits are accepted with their standard
`dependabot[bot] <support@github.com>` sign-off, including the metadata block
that `git interpret-trailers` does not parse; other bots need an explicit
allowlist entry.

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

The script prints the commit SHA and exits `1` when a commit lacks the trailer,
or when the sign-off email does not match the author email. It exits `2` for an
invalid git range, usage error, or unparseable trailers.

## Tests

[`tests/dco.test.ts`](../tests/dco.test.ts) covers:

- a normal commit with `Signed-off-by`;
- a normal commit without it;
- a synthetic merge that is not part of the branch history;
- a manual merge commit with and without the trailer;
- a series where one commit is missing the trailer;
- a sign-off outside the final trailer block;
- a sign-off whose email does not match the author;
- a co-signed trailer block that includes the author.

The workflow change is a protected CI/trust-base change. It is reviewed and
merged separately from product changes.

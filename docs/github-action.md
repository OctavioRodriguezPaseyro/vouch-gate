# GitHub Action

The composite action installs Vouch, runs the selected claims, gates the evidence, writes `REVIEW.md`, posts it as a sticky PR comment, and uploads the bundle.

## Workflow

```yaml
name: vouch

on:
  pull_request:
  merge_group:

permissions:
  contents: read
  pull-requests: write

jobs:
  gate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
        with:
          ref: ${{ github.event.pull_request.head.sha || github.sha }}
          fetch-depth: 0
      - uses: actions/setup-node@v7
        with:
          node-version: 22
      - run: npm ci
      - uses: OctavioRodriguezPaseyro/vouch-gate@v0.13.0
        with:
          version: "0.13.0"
          base: ${{ github.event.pull_request.base.sha || github.event.merge_group.base_sha }}
          install-command: ""
          comment: "true"
          upload-artifact: "true"
          task: "" # only for repositories with .vouch/changes/<task>.yaml
```

The example uses the `v0.13.0` tag for readability. In production, pin the action by commit SHA and pin `version` to a published `vouch-gate` release. The Vouch repository pins its own workflow actions by SHA and uses Dependabot to update them.

`fetch-depth: 0` is required: Vouch computes the base commit and the diff. `ref` checks out the PR head rather than the merge commit, so the evidence binds to the commit you are reviewing.

The action resolves the merge-base between `HEAD` and `base`, then passes that exact commit to `vouch run --base` and `vouch gate --expect-base`. This keeps `ref: head.sha` safe when the PR branch is behind the base branch: a base tip that is not an ancestor produces `STALE_BASE`, while their merge-base is always an ancestor. The base ref or commit must be present in the checkout; `fetch-depth: 0` covers the event base SHA. If `base` is non-empty and cannot be resolved, the step fails instead of continuing with an empty SHA. If `base` is empty, Vouch auto-detects it and the expected-base check is not enforced.

## Multiple task files

If the repository uses `.vouch/changes/<task>.yaml` instead of
`.vouch/change.yaml`, set `task` to the task name. The action passes `--task` to
`vouch claims check --selected`, `vouch run`, and `vouch gate`; the bundle keeps
the selected change file, so `review` still reads the right task.

## Signed evidence

The action can sign the bundle and verify it before the gate. Store the Ed25519
private key in a secret and commit the public key:

```yaml
- uses: OctavioRodriguezPaseyro/vouch-gate@v0.13.0
  with:
    version: "0.13.0"
    base: ${{ github.event.pull_request.base.sha || github.event.merge_group.base_sha }}
    sign-key: ${{ secrets.VOUCH_SIGNING_KEY }}
    trust-key: .vouch/vouch-signing.pub
    require-signature: "true"
```

`sign-key` is the PEM content, not a path. The action writes it to a `umask 077`
temporary file for the signing step only, deletes it with a trap, and then runs
`vouch gate --signature .vouch/evidence.sig.json --trust-key <path>`. Setting
`sign-key` without `trust-key` fails before signing; `require-signature: "true"`
also rejects an unsigned bundle. Without either option, the action keeps the
hash-only behavior.

## Claims check

If you compile claims from a catalog and tests, add a separate step before the action:

```yaml
- run: vouch claims check --catalog docs/checks.md --tests tests --runner jest
```

This fails if the lock is stale or a source file changed. The action itself runs `vouch claims check --selected` for the PR selection; the full check above is stricter. Keep it in the same job or a dedicated `claims` job; branch protection can require both.

## Branch protection

Require the `gate` job. Also protect the trust base with CODEOWNERS:

```
/.vouch/claims.yaml   @your-team
/.vouch/change.yaml   @your-team
/.vouch/policy.yaml   @your-team
/.vouch/checks/**     @your-team
/.vouch/fixtures/**   @your-team
```

A feature PR should not be able to widen its own scope or rewrite a check. The gate also blocks those changes (`PROTECTED_SCOPE`, `CHANGE_FILE_CHANGED`), but CODEOWNERS is the human backstop.

## Security

- Use `pull_request`, never `pull_request_target`, for PR code.
- Do not expose production secrets to check environments.
- Treat `.vouch/checks/**` and `.vouch/fixtures/**` as code.
- Pin third-party actions by SHA.
- Treat hash-only bundles as tamper-evident, not tamper-proof. Sign with `vouch sign` and run the gate with `--require-signature --trust-key` when you need provenance.

## Merge queue

The workflow includes `merge_group`. Vouch re-runs the gate on the merge group commit, so a PR cannot merge with evidence from an older base. If your repository uses a merge queue, require the same check there.

## Artifacts

The action uploads `.vouch/evidence.json`, `.vouch/evidence.sig.json` (when signed), `.vouch/gate.json`, `.vouch/REVIEW.md`, and `.vouch/artifacts` with a default retention period, even when the gate fails. The bundle and its artifact hashes are in `.vouch/evidence.json`; `vouch verify` checks them. For longer retention, upload to your own object store and record the URI in the bundle’s trusted base.

# Git-notes attestation without GitHub Actions

For stacked PRs whose base is an unmerged parent commit, see [`stacked-prs.md`](stacked-prs.md).

Vouch can record a passing evidence bundle in git notes and verify it from a
deploy script. This path needs only git and the `vouch` CLI; no GitHub Actions
or hosted service is required.

## Attest

Run the normal loop first, on a clean commit:

```bash
BASE=$(git merge-base HEAD origin/main)
vouch run --base "$BASE"
vouch gate --expect-base "$BASE"
vouch sign --key "$VOUCH_SIGNING_KEY" \
  --gate .vouch/gate.json \
  --out .vouch/evidence.sig.json
vouch attest --expect-base "$BASE" \
  --signature .vouch/evidence.sig.json \
  --trust-key .vouch/trust.pub
```

The signing step is optional and must run only in a trusted environment that
did not execute PR code. Without a key, `attest` keeps the hash-only behavior.
Use a base that is an ancestor of `HEAD`. If the branch is behind `origin/main`,
passing the branch tip gives `STALE_BASE`; the merge-base is the review base.
Record `$BASE` for deploy verification.

`vouch attest` reads `.vouch/evidence.json`, verifies the bundle hash and
artifacts, requires `verdict: pass` and a clean worktree, then requires
`.vouch/gate.json` to be a **pass for the same `bundle_id`**. It writes both the
bundle and the gate result as a note at the bundle commit under
`refs/notes/vouch`. If `--signature` and `--trust-key` are provided, it also
verifies the detached signature and its gate hash, then embeds both in the note.

```bash
vouch attest --notes-ref refs/notes/vouch --bundle .vouch/evidence.json
```

The bundle and gate files stay ignored. The note is the durable record. A pass
bundle with a failed, missing, or different gate result is refused. A bundle
whose base equals its commit is also refused: it has no diff, scope, or claim
diff. Pass `--expect-base <ref>` to require the PR/deploy base explicitly.

## Post-merge attestation

On the integration branch after a merge, `HEAD` is its own merge-base with
`origin/main`. Use the first parent as the base instead of weakening the gate:

```bash
vouch run --post-merge
vouch gate --post-merge
vouch attest --post-merge
```

`--post-merge` resolves `HEAD^1` for a merge commit. For a fast-forward or a
rebase, pass the pre-merge base explicitly:

```bash
vouch run --post-merge --base <pre-merge-main>
vouch gate --post-merge --expect-base <pre-merge-main>
vouch attest --post-merge --expect-base <pre-merge-main>
```

A single-parent `HEAD` without an explicit base fails closed; Vouch does not
guess a base from the previous feature commit.

## Verify from deploy

```bash
BASE=<base-sha-recorded-at-attest>
vouch verify --notes-ref refs/notes/vouch --expect-base "$BASE" \
  --trust-key .vouch/trust.pub
```

`--trust-key` is optional. With it, `verify` checks the embedded signature and
reports `provenance: signed note by <key id>`. Without it, a signed note is
reported as signed but untrusted; an unsigned note remains hash-only.

With no `--commit`, it verifies the note at `HEAD`. To verify a specific deploy
commit:

```bash
vouch verify --notes-ref refs/notes/vouch --expect-base "$BASE" --commit "$DEPLOY_COMMIT"
```

Use the same base SHA recorded when the evidence was attested, and make sure the
deploy checkout has that commit. `origin/main` works only while it still points
to the recorded base; a moved branch fails verification. `--expect-base` is
optional; without it, `verify` checks the note's hash, commit, gate result, and
artifacts, but does not know which base the deploy expected.

Verification checks:

- the note exists at the target commit;
- the note is valid attestation JSON containing both `bundle` and `gate`;
- `bundle_id` matches the recomputed canonical hash;
- the bundle commit equals the target commit;
- the bundle verdict is `pass` and was not produced from a dirty worktree;
- the gate result is a `pass`, has no blocker findings, and has the same
  `bundle_id`;
- if the note embeds a signature, its bundle, commit, and gate hash match the note;
- if `--trust-key` is provided, the embedded signature verifies against it;
- if `--require-signature` is provided, the note must embed a signature and gate hash.

Any missing, malformed, stale, mismatched, or tampered note exits `5`.

`vouch verify --notes-ref` does **not** load `.vouch/claims.yaml`,
`.vouch/policy.yaml`, or any other local configuration. It only needs a git
checkout and the notes ref, so a deploy host can verify the target commit before
pulling it.

Notes created by `0.11.0` contain only the bundle. They are rejected as legacy;
reattest with `0.11.1` or later so the gate result is covered.

## Push and fetch notes

Git notes are not fetched by default:

```bash
git push origin refs/notes/vouch
git fetch origin refs/notes/vouch:refs/notes/vouch
```

Protect the notes ref like a release branch. Without an embedded signature, the
note is a git object, not a signature: a deploy that trusts a mutable notes ref
must protect who can write to it. With a signature and a trust key, a rewritten note, bundle, or gate result is
rejected. The trust key still needs an independent channel;
otherwise an attacker who can replace both the note and the key wins. Treat the
note as provenance only when a trusted CI produced it.

## Artifacts

Note verification is self-contained for the bundle metadata and artifact
hashes. It does not require artifact bytes on the deploy host; those bytes were
verified when `vouch attest` ran. If a local evidence bundle is present, Vouch
compares its `bundle_id` to the note. Use `vouch verify` without `--notes-ref`
when artifact bytes are available and must be re-hashed.

## Portable attestations for cloud agent sessions

Cloud agent sessions often cannot push `refs/notes/vouch`. Produce the same
attestation as a portable file on the agent, then publish it from the laptop:

```sh
# Cloud agent session: NEVER expose --key or VOUCH_SIGNING_KEY here.
vouch run --base "$BASE"
vouch gate --expect-base "$BASE"
vouch attest --expect-base "$BASE" --out vouch-attestation.json
```

```sh
# Trusted laptop/CI (no PR code executed): verify, sign, and publish.
vouch verify --attestation vouch-attestation.json \
  --expect-base "$BASE" --commit HEAD
vouch attest --from-file vouch-attestation.json \
  --key /secure/vouch-signing.pem --out vouch-signed.json
vouch verify --attestation vouch-signed.json \
  --trust-key /secure/vouch-signing.pub --require-signature \
  --expect-base "$BASE" --commit HEAD
vouch attest --from-file vouch-signed.json \
  --trust-key /secure/vouch-signing.pub --expect-base "$BASE"
git push origin refs/notes/vouch
```

`vouch verify --attestation` and `vouch attest --from-file` use the same
validation as git notes: commit/base binding (to `--commit` or `HEAD`),
bundle/gate hashes, signature, stacked-PR parent note, human override (with
`--allow-override`), and worktree cleanliness. The deploy host can also verify
a portable file directly with `vouch verify --attestation <file> --commit
<deployed-sha> --trust-key <pub.pem> --require-signature` without notes or
`.vouch/` on disk.

## Local CI example

```bash
#!/usr/bin/env bash
set -euo pipefail

vouch run --base origin/main
vouch gate
vouch attest
git push origin refs/notes/vouch
```

```bash
#!/usr/bin/env bash
set -euo pipefail

git fetch origin refs/notes/vouch:refs/notes/vouch
vouch verify --notes-ref refs/notes/vouch --commit "$DEPLOY_COMMIT"
```

## Range verification and claim continuity

`vouch verify --since <last-deploy-ref> --notes-ref refs/notes/vouch` verifies
every attested commit after the ref through HEAD. In addition to note validity,
it requires the claim catalog hash to remain constant across the whole range
(`CLAIM_CATALOG_CHANGED_IN_RANGE`), so a claim removed in one commit and
restored in the next cannot pass on the net diff of a rebase merge. On a deploy
host, pass `--trust-key <pub.pem> --require-signature`: catalog hashes are read
from the notes themselves, so signature verification is what binds the range to
a trusted signer rather than whoever can write `refs/notes/vouch`.

The check does not distinguish an approved catalog change from an unapproved
one: a range that contains any commit where `claims.yaml` changed fails, even
when a claim was only added. To continue after an approved change, verify the
range up to the commit before it (with that commit checked out), review and
verify the catalog commit on its own with
`vouch verify --notes-ref refs/notes/vouch --commit <catalog-commit>`, and use
`--since <catalog-commit>` for the commits after it.

A signed human override expires after at most 7 days. After that, its commit no
longer verifies, alone or inside a range, so a later redeploy or rollback to it
needs a new override and attestation.

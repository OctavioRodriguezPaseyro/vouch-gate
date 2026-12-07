# Git-notes attestation without GitHub Actions

Vouch can record a passing evidence bundle in git notes and verify it from a
deploy script. This path needs only git and the `vouch` CLI; no GitHub Actions
or hosted service is required.

## Attest

Run the normal loop first, on a clean commit:

```bash
vouch run --base origin/main
vouch gate
vouch attest
```

`vouch attest` reads `.vouch/evidence.json`, verifies the bundle hash and
artifacts, requires `verdict: pass` and a clean worktree, and writes the full
bundle as a note at the bundle commit under `refs/notes/vouch`.

```bash
vouch attest --notes-ref refs/notes/vouch --bundle .vouch/evidence.json
```

The bundle file itself stays ignored. The note is the durable record.

## Verify from deploy

```bash
vouch verify --notes-ref refs/notes/vouch
```

With no `--commit`, it verifies the note at `HEAD`. To verify a specific deploy
commit:

```bash
vouch verify --notes-ref refs/notes/vouch --commit "$DEPLOY_COMMIT"
```

Verification checks:

- the note exists at the target commit;
- the note is valid evidence-schema JSON;
- `bundle_id` matches the recomputed canonical hash;
- the bundle commit equals the target commit;
- the attested verdict is `pass`;
- the attested bundle was not produced from a dirty worktree;
- if a local evidence bundle exists, its `bundle_id` matches the note.

Any missing, malformed, stale, mismatched, or tampered note exits `5`.

## Push and fetch notes

Git notes are not fetched by default:

```bash
git push origin refs/notes/vouch
git fetch origin refs/notes/vouch:refs/notes/vouch
```

Protect the notes ref like a release branch. The note is a git object, not a
signature: a deploy that trusts a mutable notes ref must protect who can write
to it. Vouch verifies the note content, not the identity of its author.

## Artifacts

Note verification is self-contained for the bundle metadata and artifact
hashes. It does not require artifact bytes on the deploy host; those bytes were
verified when `vouch attest` ran. If a local evidence bundle is present, Vouch
compares its `bundle_id` to the note. Use `vouch verify` without `--notes-ref`
when artifact bytes are available and must be re-hashed.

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

# Claim approvals

**Status:** opt-in. `require.claim_approval` defaults to `off`, so existing
repositories keep their current behavior until they enable it.

A claim has two different notions of authority:

- `owner` records who is responsible for the claim. It is authored in
  `claims.yaml` and does **not** prove that a human approved it.
- An **approval tag** is external evidence that a human approved the exact claim,
  policy, and check files. Vouch derives `approved`, `proposed`, or `stale` from
  git tags, not from a field that the claim author can edit.

## States

| State      | Meaning                                                                                |
| ---------- | -------------------------------------------------------------------------------------- |
| `proposed` | No valid approval tag exists for this claim.                                           |
| `approved` | A valid approval tag matches the current claim, policy, and check files.               |
| `stale`    | An approval exists, but the claim, policy, or a check/fixture/source changed after it. |

`stale` is not the same as “the claim is false.” It means the approval no longer
covers the current subject and must be renewed after review.

## What the approval covers

Each approval binds a subject hash:

- a stable repository identity (`approvals.repository_id`, the normalized
  `origin` remote, or the root commit as a fallback);
- the canonical claim object (`hashObject(claim)`);
- the approval-relevant policy (`require`, `claim_changes`, `waivers`, and
  `approvals`);
- the bytes of declared sources, calibration fixtures, mutant patches, and file
  paths referenced by the check command;
- `approvals.subject_paths`, for lockfiles or configuration that affect the
  check even though it is not part of the claim.

This catches a changed statement, severity, check command, fixture, source,
repository, or approval policy. Limits and other operational policy settings are
intentionally not part of the subject.

The check-command scan is conservative: it hashes existing file paths that
appear as arguments (for example `node .vouch/checks/auth.mjs`). An **opaque**
runner such as `npm test`, `pytest`, `jest`, or `vitest` is incomplete unless the
claim declares `sources[]` or the command includes a file path. Missing declared
artifacts, fixtures, or sources also make the subject incomplete. `vouch claims
approve` refuses an incomplete subject; without that rule a partial hash would be
presented as a complete approval.

## Creating an approval

The worktree must be clean, because the approval is for a committed subject.

```bash
vouch claims approve --claim AUTH-001
git push origin refs/tags/vouch-approval/<subject-hash>
```

By default the command creates a **git-signed tag** and verifies it with
`git verify-tag` plus `approvals.allowed_signers`. Configure git signing first
(GPG or SSH). Local signing **requires an interactive terminal** and an explicit
confirmation, so an agent cannot silently turn its own proposal into an approval
with an unlocked key. If the policy sets `approvals.verify_command`, the command
creates an annotated tag and lets that external verifier authenticate it; use
`--sign` to force a git signature anyway.

The tag message is a JSON manifest:

```json
{
  "schema_version": 1,
  "claim_id": "AUTH-001",
  "repository_id": "github.com/org/repo",
  "subject_hash": "sha256:…",
  "claim_hash": "sha256:…",
  "policy_hash": "sha256:…",
  "artifacts_hash": "sha256:…",
  "approved_commit": "…",
  "approver": "Name <email>",
  "approved_at": "2026-12-07T00:00:00.000Z"
}
```

The manifest is covered by the tag signature. A modified claim file, a changed
check, or a policy change makes the tag stale without requiring any field in
`claims.yaml` to be trusted.

`approver` is a readable identity label; the signature or external verifier is
what authenticates the signer. Map keys to people with your git trust policy
(GPG keyring, SSH allowed signers, or the external verifier). Do not treat the
label alone as proof of identity.

## Enabling enforcement

```yaml
require:
  claim_approval: blockers # off | blockers | all
approvals:
  allowed_signers:
    - "F309075C7324796FFE412BB0E837A3092AC6A219" # GPG fingerprint or SSH SHA256:...
  repository_id: "github.com/org/repo" # optional; stable identity
  subject_paths:
    - package-lock.json # optional; lockfiles/config that affect the check
  verify_command: "..." # optional external verifier
```

- `off`: no approval gate (default).
- `blockers`: every blocker claim in the current catalog needs an approved
  subject.
- `all`: every claim needs an approved subject.

With the default git verifier, a valid signature is not enough: the signer
fingerprint must appear in `approvals.allowed_signers`. If neither
`allowed_signers` nor `verify_command` is configured, Vouch **denies** the
approval rather than trusting any valid key. The `approver` text in the manifest
is not used for authorization.

`repository_id` should be stable across clones and CI. If it is omitted, Vouch
uses the normalized `origin` URL or the root commit. An approval from one
repository cannot be reused in another repository with identical files.

`subject_paths` adds files that are not referenced by the claim but affect its
check, such as lockfiles or tool configuration. They are hashed exactly. A
directory is not expanded and makes the subject incomplete; list the relevant files.

When enforcement is on, the gate reports:

- `CLAIM_NOT_APPROVED`: no valid approval tag;
- `CLAIM_APPROVAL_STALE`: an approval exists but no longer matches the subject.

CI must fetch the approval tags (`git fetch --tags`) before running the gate; a
shallow checkout that omits tags will treat every claim as `proposed`.

`vouch claims doctor` always shows the derived approval state, including when
enforcement is off. `vouch review` includes the approval table for a gate run.

## External verifier

For GitHub protected procedures, Sigstore, an internal approval service, or
another attestation mechanism, set `approvals.verify_command`. Vouch runs it with:

| Variable                       | Value                             |
| ------------------------------ | --------------------------------- |
| `VOUCH_REPO_ROOT`              | repository root                   |
| `VOUCH_APPROVAL_TAG`           | approval tag name                 |
| `VOUCH_APPROVAL_TARGET`        | commit the tag points to          |
| `VOUCH_APPROVAL_MANIFEST`      | manifest JSON                     |
| `VOUCH_APPROVAL_MANIFEST_FILE` | manifest JSON in a temporary file |

Exit `0` means the approval is authentic. Any other exit marks the tag invalid.
The verifier should decide who is authorized; it may print JSON with
`{"signer":"<identity>"}` to show the authenticated signer in the review. The
command is part of the protected policy/trust base; an agent that can edit it can
bypass approval, so protect `.vouch/policy.yaml` and the verifier itself.

## Reproducible security smoke

With `gpg` available:

```bash
npm run build
node scripts/approval-security-smoke.mjs
```

It generates an ephemeral signing key and checks: authorized signer → approved;
unauthorized signer → stale; changed check/claim/policy/repository → stale;
unrelated commit → still approved. The smoke is separate from the unit suite so
CI does not depend on a local GPG installation.

## What this does not solve

- It does not make the signing key trustworthy. Protect the key and the tag ref.
  Local signing requires an interactive terminal, but an agent with a live TTY
  and an unlocked key is still inside the trust boundary. Keep approval keys out
  of agent environments; an actor with direct key access can create a tag
  outside Vouch.
- It does not prove the claim is complete or that the check is adequate.
- It does not discover unclaimed invariants.
- An opaque check is not approvable until it declares `sources[]` or a file
  path; this is deliberate fail-closed behavior, not automatic dependency
  resolution.
- It does not prevent an agent from changing check files; it makes the change
  visible as a stale approval.
- `vouch attest` records the gate result, and `vouch verify --notes-ref` verifies
  that recorded result; it does not re-read approval tags after attestation.
  Protect the approval tags and the notes ref.
- A custom verifier that always returns success is not an approval mechanism.

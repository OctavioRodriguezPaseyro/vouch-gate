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

- the canonical claim object (`hashObject(claim)`);
- the approval-relevant policy (`require`, `claim_changes`, `waivers`, and
  `approvals`);
- the bytes of declared sources, calibration fixtures, mutant patches, and file
  paths referenced by the check command.

This catches a changed statement, severity, check command, fixture, source, or
approval policy. Limits and other operational policy settings are intentionally
not part of the subject.

The check-command scan is conservative: it hashes existing file paths that
appear as arguments (for example `node .vouch/checks/auth.mjs`). A check hidden
behind an opaque runner cannot be hashed generically; declare its implementation
in `sources[]` or pin it in the protected trust base.

## Creating an approval

The worktree must be clean, because the approval is for a committed subject.

```bash
vouch claims approve --claim AUTH-001
git push origin refs/tags/vouch-approval/<subject-hash>
```

By default the command creates a **git-signed tag** and verifies it with
`git verify-tag`. Configure git signing first (GPG or SSH). If the policy sets
`approvals.verify_command`, the command creates an annotated tag and lets that
external verifier authenticate it; use `--sign` to force a git signature anyway.

The tag message is a JSON manifest:

```json
{
  "schema_version": 1,
  "claim_id": "AUTH-001",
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
  verify_command: "..." # optional external verifier
```

- `off`: no approval gate (default).
- `blockers`: every blocker claim in the current catalog needs an approved
  subject.
- `all`: every claim needs an approved subject.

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
The command is part of the protected policy/trust base; an agent that can edit it
can bypass approval, so protect `.vouch/policy.yaml` and the verifier itself.

## What this does not solve

- It does not make the signing key trustworthy. Protect the key and the tag ref.
- It does not prove the claim is complete or that the check is adequate.
- It does not discover unclaimed invariants.
- It does not prevent an agent from changing check files; it makes the change
  visible as a stale approval.
- `vouch attest` records the gate result, and `vouch verify --notes-ref` verifies
  that recorded result; it does not re-read approval tags after attestation.
  Protect the approval tags and the notes ref.
- A custom verifier that always returns success is not an approval mechanism.

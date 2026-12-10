# Trust boundary

Vouch is a gate, not a sandbox.

The core rule is simple: **the actor being verified must not be able to change the verifier without an independent approval.**

Vouch can enforce that rule only inside the repository it can see. The rest is branch protection, CODEOWNERS, workflow permissions, and CI isolation.

## What Vouch enforces

- Claims, checks, fixtures, policy, and the task declaration are human-owned paths.
- A feature PR cannot widen its own scope: `PROTECTED_SCOPE` and `CHANGE_FILE_CHANGED`.
- A failing claim cannot be deleted or downgraded in the same PR: `CLAIM_REMOVED`, `CLAIM_DOWNGRADED`, `CLAIM_CHANGED`, `CHECK_CHANGED`.
- A test, catalog, or ADR that backs a claim is hashed; editing it makes the claim stale: `STALE_CLAIM_SOURCE`.
- Evidence is bound to a commit and a base; stale or dirty evidence fails: `STALE_EVIDENCE`, `DIRTY_WORKTREE`.
- Artifacts are hashed; `vouch verify` detects drift.
- Claim approval tags are bound to the claim, the approval-relevant policy, and check/fixture bytes; a changed subject becomes `stale`: `CLAIM_NOT_APPROVED`, `CLAIM_APPROVAL_STALE`.
- The gate fails closed on a missing result, a check error, an uncalibrated blocker, or a missing artifact.

## What Vouch does not enforce

| Risk                                                     | Why Vouch cannot stop it                                                                                                 | Required control                                                                                                                           |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Agent edits `.github/workflows/**` and disables the gate | Vouch does not run if the workflow is changed                                                                            | CODEOWNERS, branch protection, protected workflows                                                                                         |
| Agent edits the gate command in CI                       | CI configuration is outside the evidence bundle                                                                          | Protected workflow files, required checks, environment protection                                                                          |
| Compromised CI runner or token                           | It can rewrite both evidence and source                                                                                  | Least privilege, isolated runners, OIDC, signed releases                                                                                   |
| Bundle rewritten and rehashed by an untrusted actor      | `bundle_id` is an unkeyed hash; without a signature the gate cannot distinguish a rewrite from the original              | Produce evidence in trusted CI; sign with `vouch sign` and verify with `--signature --trust-key`; use `--require-signature` in CI          |
| Malicious check code                                     | Checks run with the CI job’s permissions                                                                                 | Review checks as code, least privilege, sandboxed checks (future)                                                                          |
| PR lifecycle scripts poison the self-gate runner         | `npm ci` and `npm run build` run PR code before the gate in the same job; `GITHUB_ENV`/`BASH_ENV` can change later steps | Run the gate in a separate job that does not execute PR code; see [#103](https://github.com/OctavioRodriguezPaseyro/vouch-gate/issues/103) |
| Check always passes                                      | Calibration catches known-bad fixtures, not all defects                                                                  | Calibration + mutation testing + red team                                                                                                  |
| Agent edits an approval tag or manifest                  | Tag content is not a signature; only a valid signature/verifier proves approval                                          | Protect approval tags, signing keys, and `approvals.verify_command`                                                                        |
| Approval tag is valid but the signer is not trusted      | Vouch delegates trust to git/Sigstore/the external verifier                                                              | Key trust policy, allowed signers, protected tag refs                                                                                      |
| Source document is wrong                                 | A hash proves integrity, not truth                                                                                       | Source authority review, trusted base                                                                                                      |
| Human rubber-stamps the review                           | The gate is not a substitute for judgment                                                                                | Sampled post-merge audits, review SLAs                                                                                                     |
| Compromised dependency or package                        | It can run at install or check time                                                                                      | Lockfiles, provenance, SBOM, pinned actions                                                                                                |

## Trusted self-gate

The repository's own PR gate does not run the PR `dist` as the verifier. It
resolves the latest stable release tag reachable from the PR base commit, reads
`release.json` at that tag, downloads the published npm tarball, and verifies
the tarball, the installed `dist/cli.js`, and the `dist/` tree SHA-256 before
running `vouch validate`, `run`, `gate`, and `review`.

A new release does not require editing the workflow: the next PR run resolves
the new tag. The PR cannot choose the tag because it is resolved from the base
commit. The remaining trust anchor is release authority: protect tag creation
and npm publishing, because a new tag is a new verifier. The workflow file
itself remains a trust-base path and changes require explicit approval.

The same job first runs `npm ci` and `npm run build`, which execute PR code. A
malicious lifecycle script can write `BASH_ENV` to `GITHUB_ENV` and make later
`run:` steps exit 0 before their commands. This was reproduced end-to-end in
[#103](https://github.com/OctavioRodriguezPaseyro/vouch-gate/issues/103).
Until the trusted controller and isolated worker are implemented, the self-gate
verifies the artifact but is not an independent trust root. Artifact hashes do
not protect the shell that invokes the artifact. The accepted architecture
decision (D3 controller + D2 worker), including the evidence-authenticity
boundary, is in
[`self-gate-evidence-authenticity.md`](self-gate-evidence-authenticity.md).

## The minimum production setup

1. Branch protection: require the Vouch check and at least one human review.
2. CODEOWNERS for:
   - `.vouch/claims.yaml`
   - `.vouch/change.yaml`
   - `.vouch/policy.yaml`
   - `.vouch/checks/**`
   - `.vouch/fixtures/**`
3. Protect `.github/workflows/**` with CODEOWNERS and branch protection.
4. Use `pull_request`, never `pull_request_target`, for PR code.
5. Do not expose production secrets to check environments.
6. Pin GitHub Actions by commit SHA. Protect release tags and npm publishing;
   the self-gate resolves the latest stable tag reachable from the PR base and
   verifies `release.json` hashes. Consumers may pin the `vouch-gate` version.
7. Treat check code as production code: review it, test it, and keep it small.
8. Run `vouch claims check` in CI so a stale source fails before the gate.
9. If `require.claim_approval` is enabled, protect `refs/tags/vouch-approval/*`,
   the signing key, and the custom verifier. Push approvals from a protected
   procedure, not from the agent's feature branch.
10. Keep `.vouch/policy.yaml` and the verifier in CODEOWNERS; an agent that can
    edit the verifier can approve itself.

## What the hash means

A SHA-256 hash proves that the file has not changed since the lock was generated. It does not prove:

- that the file was correct when it was written,
- that the rule is still current,
- that the check covers the rule,
- that the source is authoritative.

Those are human and organizational responsibilities. Vouch makes them explicit; it does not automate them away.

## Red-team rule

Before claiming the gate is secure, try to evade it:

- delete or weaken a claim,
- edit a check or fixture,
- widen the scope,
- edit the test or ADR that backs a claim,
- replay stale evidence,
- forge an artifact,
- run from a dirty worktree.

The [`bench/red-team`](../bench/red-team/) suite automates these. It does not replace an external red team.

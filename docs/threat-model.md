# Threat model

Vouch is a verification tool, so its own trust boundaries matter. This document describes what v0.1 protects, what it does not, and where the trusted base sits.

## Assets

- Source code and data in the repository.
- Production credentials and deployment access.
- The integrity of the evidence bundle and its artifacts.
- Reviewer attention and project reputation.
- The claim catalog, checks, fixtures, and policy.

## Adversaries

| Adversary                | Capability                                                                 |
| ------------------------ | -------------------------------------------------------------------------- |
| Careless agent           | Writes plausible code, tests that fit the code, and an optimistic summary. |
| Prompt-injected agent    | Follows instructions hidden in a diff, issue, web page, or fixture.        |
| Malicious contributor    | Can open a PR and change files the review process allows.                  |
| Compromised dependency   | Can execute during install or build.                                       |
| Rubber-stamping reviewer | Approves because the gate is green.                                        |
| Compromised CI runner    | Can read secrets and forge artifacts.                                      |

## Threats and mitigations

| Threat                                  | Impact                       | Mitigation                                                                                                                           | v0.1?         |
| --------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------- |
| Agent deletes a failing claim           | False pass                   | Catalog is human-owned; claim diff blocks removals and downgrades                                                                    | Yes           |
| Agent weakens a check                   | False pass                   | CODEOWNERS on checks; check command changes blocked for blockers                                                                     | Yes           |
| Agent writes a vacuous test             | False pass                   | Good/bad calibration fixtures                                                                                                        | Yes           |
| Agent edits a fixture to match the code | False pass                   | Fixtures are CODEOWNED; declared/calibration fixtures are hashed in `claim_inputs`; opaque checks need sources                       | Partial       |
| Agent forges an artifact                | False audit trail            | Artifacts generated in CI; SHA-256; commit binding                                                                                   | Yes           |
| Agent replays an old bundle             | False pass                   | Commit/base binding; max age                                                                                                         | Yes           |
| Prompt injection in PR text             | Agent obeys malicious text   | Checks never interpret PR text; no LLM in the merge path                                                                             | Yes           |
| Gate check crashes or times out         | False fail or hidden failure | Timeout is an error; gate fails closed                                                                                               | Yes           |
| Flaky check                             | Noise, ignored gate          | Calibration detects nondeterminism; explicit N-of-M retry records attempts, mixed results fail closed                                | Partial       |
| Check code exfiltrates secrets          | Credential loss              | Least-privilege CI; no secrets in PR workflows; review checks                                                                        | Yes (process) |
| Dependency compromise                   | Supply-chain attack          | Lockfile, npm provenance, Dependabot, pinned Actions                                                                                 | Partial       |
| Reviewer ignores the report             | Escaped defect               | One-page review; residual decisions; sampled post-merge audit                                                                        | Process       |
| Compromised runner                      | Forged evidence              | Ed25519 bundle signatures available; isolated runners and key custody are organizational; a compromised signer still forges evidence | Partial       |

## Trust boundaries

The detailed production boundary is in [`trust-boundary.md`](trust-boundary.md). The key rule: the actor being verified must not be able to change the verifier without an independent approval.

```
human-owned spec          agent-owned change              CI                    reviewer
claims / checks /   →     code                      →     run + gate      →     merge / reject
fixtures / policy /       (reads change.yaml)
change.yaml
```

- The **claim catalog** is the theorem. It must be reviewed by a human.
- The **check** is the proof. It must be reviewed and calibrated.
- The **bundle** is the proof term. It must be bound to the commit and hashed.
- The **gate** is the kernel. It must fail closed.
- The **reviewer** is the final trust decision. The tool does not replace judgment.

## Trusted base

Vouch can prove that a change is consistent with declared claims and sources. It cannot prove that the claims are the right ones, that the sources are authoritative, or that the metric definition is correct.

Every bundle should list its trusted base:

- source documents and hashes,
- metric definitions and versions,
- human approvers,
- assumptions and known gaps.

This is not a weakness to hide. It is the same situation as a proof assistant: the kernel and axioms are trusted. The goal is to make the trusted base small and explicit.

## Non-goals for v0.1

- Sandboxing untrusted check code.
- Protecting against a compromised GitHub account or CI runner.
- Proving the correctness of the check implementation.
- Preventing a human with merge rights from overriding the gate.
- Detecting collusion between the author and the reviewer.

## Operational rules

- Use `pull_request`, never `pull_request_target`, for PR code.
- Do not expose production secrets to check environments.
- Pin third-party Actions by SHA.
- Require CODEOWNERS review for `.vouch/claims.yaml`, `.vouch/checks/**`, `.vouch/fixtures/**`, and `.vouch/policy.yaml`.
- Upload bundles as CI artifacts with a retention period.
- Sign bundles with `vouch sign` and verify with `--trust-key` before claiming provenance beyond hash-only. Sigstore keyless remains future.
- Sample merged PRs after the fact and measure escaped defects. A green gate is not evidence that the process is sound.

## Reporting

Report vulnerabilities through GitHub’s private security advisory. See [`SECURITY.md`](../SECURITY.md).

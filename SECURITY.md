# Security policy

## Supported versions

Vouch is pre-release. Security fixes land on `main` and in the latest published version. There are no long-term support branches yet.

## Reporting a vulnerability

Use GitHub’s private security advisory:

<https://github.com/OctavioRodriguezPaseyro/vouch-gate/security/advisories/new>

Please include:

- the affected version or commit,
- a minimal reproduction,
- the impact (for example: gate bypass, artifact tampering, secret exposure),
- any suggested fix.

Do not open a public issue for a vulnerability. We will acknowledge within 5 business days and aim to publish a fix within 90 days, sooner for critical issues.

## Scope

In scope:

- Gate bypasses: a change that should fail but passes.
- Claim or check weakening that the gate does not detect.
- Artifact or bundle tampering that `vouch verify` does not detect.
- Path traversal or arbitrary file writes from YAML or artifact paths.
- Command injection in check execution that is not inherent to the check itself.
- Secret exposure caused by Vouch’s environment handling.

Out of scope for v0.1:

- A compromised CI runner or GitHub account.
- Malicious check code that the repository explicitly runs.
- Vulnerabilities in third-party check engines.
- Denial of service through extremely large repositories or artifacts (report anyway; we will triage).

## Trust boundary

Vouch is a gate, not a sandbox. Read [`docs/trust-boundary.md`](docs/trust-boundary.md) for what the tool can and cannot enforce, and for the branch-protection/CODEOWNERS setup required around it.

## Operational guidance

- Use `pull_request`, never `pull_request_target`, for PR workflows.
- Do not expose production secrets to check environments.
- Pin GitHub Actions by SHA.
- Protect `.vouch/claims.yaml`, `.vouch/checks/**`, `.vouch/fixtures/**`, and `.vouch/policy.yaml` with CODEOWNERS.
- Treat hash-only bundles as tamper-evident, not tamper-proof. Sigstore signing is planned for v0.2.

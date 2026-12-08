# ADR 0004 — Hash-only bundles in v1

**Status:** accepted  
**Date:** 2026-12-01

## Context

Sigstore and in-toto provide strong provenance and signing. They also add key management, OIDC configuration, and a dependency on external infrastructure. Vouch v0.1 needs to be adoptable in an afternoon.

## Decision

v0.1 bundles are canonical JSON with SHA-256 hashes, commit/base binding, and artifact hashes. They are not signed. `vouch verify` detects accidental tampering, stale replay, and artifact drift. Sigstore signing and in-toto export are v0.2 features.

## Consequences

- Hash-only bundles do not protect against a compromised CI runner that can rewrite both the bundle and its artifacts.
- The documentation must say this explicitly; do not call hash-only bundles “audit-grade provenance.”
- The v1 bundle schema does not define a signature field. A future version must
  add one and define its canonicalization; until then, provenance depends on
  trusted CI.

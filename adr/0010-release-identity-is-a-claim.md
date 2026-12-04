# ADR 0010 — Release identity is a gate claim

**Status:** accepted  
**Date:** 2026-12-04

## Context

Vouch currently has material identity drift:

- npm `vouch-gate@0.2.3`, tag `75e437d`, and CLI hash `c91f1ff4…` are not the same build as the frozen pilot at `35c0d43` / CLI `ddc6a404…`.
- `main` is 21 commits after `v0.2.3` (`v0.2.3-21-g55817bf`).
- `action.yml` defaults to `0.2.0`, while docs and `init` reference `0.2.3`.
- npm `0.2.3` lacks `code`/`expect.code` behavior used by the newer calibration path.

Self-hosting makes this a correctness problem, not just a release-hygiene problem. If “Vouch building Vouch” does not say which Vouch is the gate, the evidence is ambiguous. A result cannot be attributed to a version, a commit, a CLI hash, and an Action default that disagree.

## Decision

1. **Release identity is a blocker product claim** in the self-hosting catalog: one canonical version, source commit, CLI SHA-256, Action version, npm tarball, and bundle identity.
2. Every self-hosting bundle and every conformance/holdout result records:
   - declared version,
   - source commit,
   - CLI SHA-256,
   - package/tarball identity or provenance,
   - Action version/default,
   - bundle ID.
3. Recording only `0.2.3` is insufficient.
4. Do not publish a new npm version or Marketplace listing until the identities align.
5. During bootstrap, self-hosting uses a **pinned build**; the pin is part of the gate record.
6. A release identity mismatch fails the self-hosting gate. No waiver by default.

## Consequences

- Release work becomes part of the self-hosting bootstrap, not a later cleanup.
- Marketplace remains deferred until the identity claim passes.
- `action.yml`, docs, npm, tags, and the CLI hash must be reconciled.
- Every evidence bundle can be traced to the exact verifier.
- The frozen SQLite pilot remains an independent historical artifact; it does not become the self-hosting gate by accident.

## Recorded decisions (2026-12-04)

- Bootstrap gate: `55817bf` (`main`), CLI SHA-256 `c88292b3…`; shadow only.
- Fix release identity **before** enforcement.
- npm/Action/Marketplace remain deferred until the identity claim passes.

## Remaining decision

- First aligned release identity: patch `0.2.4`, minor `0.3.0`, or a new tag from current `main`?
- Is npm provenance required before enforcement, or is a pinned commit enough during shadow?

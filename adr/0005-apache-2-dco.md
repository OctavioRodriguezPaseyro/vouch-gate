# ADR 0005 — Apache-2.0 and DCO

**Status:** accepted  
**Date:** 2026-12-01

## Context

Vouch is intended as neutral infrastructure for many organizations, including companies that cannot accept copyleft or a contributor license agreement. The project also needs a patent grant.

## Decision

- Code and spec are licensed under Apache-2.0.
- Contributions use the Developer Certificate of Origin (`git commit -s`), not a CLA.
- Contributors keep their copyright.

## Consequences

- Commercial adoption is straightforward.
- The project cannot unilaterally relicense contributed code.
- Every commit must carry a sign-off; CI checks it.

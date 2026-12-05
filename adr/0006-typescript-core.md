# ADR 0006 — TypeScript core

**Status:** accepted  
**Date:** 2026-12-01

## Context

The core is an orchestrator: YAML parsing, JSON Schema validation, git commands, subprocess execution, SHA-256, and Markdown generation. Go or Rust would produce a single static binary. TypeScript matches the existing team stack, runs on GitHub runners without an extra runtime, and is easy to contribute to.

## Decision

Use TypeScript on Node 22+, ESM, strict mode. Package as `vouch-gate` with a `vouch` binary. Build with the TypeScript compiler; `tsup` was removed because it is deprecated. See ADR 0012. Checks remain language-agnostic subprocesses.

## Consequences

- Faster v1 development and lower contribution friction for the current team.
- Users need Node 22+ or `npx`.
- A single binary can be produced later with Bun or Node SEA if distribution demands it. The CLI is designed to make that swap mechanical.
- Go/Rust remain reasonable choices for a future rewrite; the protocol and schemas are the stable interface.

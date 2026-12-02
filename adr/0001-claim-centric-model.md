# ADR 0001 — Claim-centric model

**Status:** accepted  
**Date:** 2026-12-01

## Context

Testing tools organize work around commands: run this, check the exit code. That is necessary but not sufficient for agent-written changes, where the bottleneck is knowing what was supposed to be true and what evidence supports it.

## Decision

Vouch organizes verification around **claims**, not tests. A claim is a falsifiable statement with a severity, an owner, a check command, and optional calibration fixtures. Checks are evidence for claims. The gate evaluates claims and the bundle, not the test log.

## Consequences

- The reviewer sees the argument, not just the exit codes.
- A claim can be implemented by any check engine.
- Claims must be written by humans; otherwise the agent writes both the theorem and the proof.
- The catalog becomes a durable asset and a source of truth for “done.”

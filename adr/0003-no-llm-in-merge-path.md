# ADR 0003 — No LLM in the merge path

**Status:** accepted  
**Date:** 2026-12-01

## Context

LLMs are good at reading diffs, proposing edge cases, and explaining failures. They are nondeterministic, correlated with the author, and vulnerable to prompt injection. A gate that depends on an LLM is not reproducible and can be talked into a pass.

## Decision

Vouch does not use an LLM to decide mergeability. LLMs may propose claims, generate fixtures, or summarize failures in advisory tools. The gate consumes deterministic check results and policy.

## Consequences

- The same bundle and policy produce the same verdict.
- Prompt injection in a diff cannot directly flip the gate.
- Some “does this make sense?” review remains human work. That is intentional: it is the residual decision the review surfaces.

# ADR 0002 — Subprocess checks

**Status:** accepted  
**Date:** 2026-12-01

## Context

Vouch could define a plugin API in TypeScript, or a protocol that any executable can implement. A plugin API would tie every check to Node and require packaging inside Vouch. Most real checks already exist as test runners, SQL scripts, Python data audits, and shell commands.

## Decision

A check is a subprocess. Vouch sets `VOUCH_*` environment variables and reads a JSON result from `VOUCH_RESULT_FILE` or stdout, with an exit-code fallback. There is no plugin API in v1.

## Consequences

- Any language can implement a check.
- Checks are debuggable with the same commands a developer already runs.
- Vouch does not need to sandbox or bundle a runtime.
- Rich integrations (Jest, dbt, Playwright) are adapters that translate output, not privileged plugins.

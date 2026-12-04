# RFC 0002 — Claim graph and maintenance

- **Status:** accepted for P0 implementation; code not started
- **Author:** Vouch
- **Date:** 2026-12-04
- **Schema impact:** additive, backward compatible

## Problem

Vouch can create and gate claims, but maintaining the relationship between a decision, its implementation, and its evidence is still manual.

Today:

- `source` and `statement_source` allow at most one test link and one catalog/ADR link per claim.
- `vouch claims import` is annotation-driven: it needs an explicit catalog/ADR row and `@vouch` test annotations. It does not discover tests, infer ADR decisions, or propose relations.
- `vouch claims check` detects missing sources, changed hashes, and lock drift. It does not report orphan claims, superseded decisions, renamed tests, ambiguous matches, or coverage gaps.
- A changed file marks a claim stale even when the claim may still be true. The reviewer needs to distinguish “the source changed” from “the guarantee is broken.”
- There is no durable, queryable view of claim → decision → test → check → fixture → implementation.

The result is that claims are expensive to maintain, and maintenance work is invisible until something breaks.

## Proposal

Build a **derived claim graph** and a **read-only doctor** on top of the existing claim catalog.

The declarative source of truth remains the claim files. The graph is an index reconstructed from a clean checkout; it is not a second source of truth and has no external database.

### 1. Typed sources

Add an optional `sources[]` array to each claim. Each entry declares an artifact and the role it plays:

```yaml
- id: AUTH-SESSION-EXPIRY
  statement: "Expired sessions are rejected before any protected action."
  severity: blocker
  owner: human
  check: "npx jest src/auth/session.test.js --runInBand"
  sources:
    - kind: adr
      relation: derived_from
      path: docs/adr/0012-session-lifecycle.md
      locator: Decision
      hash: sha256:...
    - kind: test
      relation: verified_by
      path: src/auth/session.test.js
      locator: rejects expired tokens
      hash: sha256:...
    - kind: code
      relation: implemented_in
      path: src/auth/session.ts
      hash: sha256:...
  supersedes: [AUTH-SESSION-OLD]
```

Relations:

| Relation         | Meaning                                               | Declared or derived        |
| ---------------- | ----------------------------------------------------- | -------------------------- |
| `derived_from`   | Decision or requirement that justifies the claim      | Declared                   |
| `verified_by`    | Test or artifact that checks the property             | Declared                   |
| `implemented_in` | Code, schema, migration, or contract that realizes it | Declared                   |
| `executed_by`    | Command that runs the check                           | Derived from `check`       |
| `calibrated_by`  | Good/bad fixtures and scenarios                       | Derived from `calibration` |
| `supersedes`     | Claim-level replacement                               | Declared at claim level    |

`executed_by` and `calibrated_by` are deliberately **not** duplicated in `sources[]`. Duplicating them would create the maintenance problem the graph is meant to remove.

`supersedes` is claim-level metadata, not a file source.

### 2. Compatibility

The new fields are optional. Existing claims continue to parse without being rewritten.

Normalization rules:

- legacy `statement_source` → `{ kind: adr|catalog, relation: derived_from }`
- legacy `source` → `{ kind: test, relation: verified_by }`
- explicit `sources[]` entries are added after legacy entries, deduplicated by kind, relation, path, and locator
- `executed_by` and `calibrated_by` are graph edges only

No automatic migration of `.vouch/claims.yaml` is part of P0.

### 3. Claim graph

New module: `src/core/claim-graph.ts`.

Input: parsed claims.

Output:

```ts
interface ClaimGraph {
  nodes: ClaimGraphNode[];
  edges: ClaimGraphEdge[];
}
```

Nodes:

- claim
- source artifact
- check command
- calibration fixture

Edges:

- declared `derived_from`, `verified_by`, `implemented_in`, `supersedes`
- derived `executed_by`, `calibrated_by`

The graph must be deterministic: stable node/edge ordering, no timestamps, no environment-dependent paths. It must be reconstructible from a clean checkout.

### 4. Doctor

New command: `vouch claims doctor [--json] [--strict]`.

Doctor is read-only. It does not edit claims, sources, fixtures, or `.vouch/**`.

Report four independent dimensions per claim:

| Dimension   | States                                                        |
| ----------- | ------------------------------------------------------------- |
| Source      | `resolved`, `changed`, `missing`, `ambiguous`, `not_declared` |
| Calibration | `current`, `uncalibrated`, `stale`, `error`                   |
| Lifecycle   | `active`, `superseded`                                        |
| Approval    | `approved`, `pending`                                         |

Definitions:

- **Source resolved:** file exists and hash matches.
- **Source changed:** file exists but hash differs.
- **Source missing:** file does not exist.
- **Source ambiguous:** declared source has no hash, or a rename/match needs human confirmation.
- **Source not_declared:** the claim has no source artifacts; this is a visible gap, not a failure.
- **Calibration current:** calibration exists, fixtures exist, and no source is changed/ambiguous.
- **Calibration uncalibrated:** no calibration block.
- **Calibration stale:** calibration exists but a source changed/ambiguous; rerun or re-review is needed.
- **Calibration error:** a declared fixture is missing.
- **Lifecycle superseded:** another claim's `supersedes` includes this claim.
- **Approval approved:** active claim with a human owner. Draft approval metadata is future work.
- **Approval pending:** non-human owner or draft claim.

Derived summaries may be `fresh`, `needs-review`, `unsupported`, `superseded`, or `pending`, but they do not replace the four dimensions.

A changed file is **not** proof that the claim is false. Doctor reports the relationship change and asks for review.

### 5. Discovery

Future command: `vouch claims discover`.

Discovery outputs candidates with an explicit strength:

| Discovery                       | Strength       |
| ------------------------------- | -------------- |
| ADR with `vouch:claim` block    | `declared`     |
| ADR decision without annotation | `candidate`    |
| Test with `@vouch` annotation   | `declared`     |
| Test related by name/path only  | `suggested`    |
| Test without a claim            | `gap`          |
| Decision without a claim        | `coverage-gap` |

Discovery never creates active claims. Drafts go to a separate file or branch and require human approval.

`claims coverage` may only report on artifacts it actually scanned. Unknown coverage stays visible.

### 6. CLI surface

P0:

- `vouch claims doctor`
- `vouch claims graph`

P1:

- `vouch claims discover`
- `vouch claim create`

P2:

- maintenance assistance for drift, renames, and superseded decisions.

### 7. Security

- The graph is derived from committed claim files; an agent cannot edit the graph to hide a gap.
- Doctor is read-only and cannot approve, mutate, or delete a claim.
- Legacy and explicit sources are hashed; a changed source is visible.
- Discovery drafts are separate from the active trust base.
- Suggested relations are marked as suggestions; name/path matches are not evidence.
- Coverage only reports scanned categories; `not_covered` and unknown remain visible.
- No `.vouch/**` migration is included in P0.

## Alternatives

- **A manually maintained graph database.** Rejected: it becomes a second source of truth and drifts.
- **Auto-rewriting claims when a source changes.** Rejected: semantic changes need human approval.
- **Treating tests as claims.** Rejected: tests are evidence, not necessarily the system property that matters.
- **Auto-generating negative fixtures as oracles.** Rejected: a failing test is not automatically a real defect.
- **An LLM judge in the merge path.** Out of scope; deterministic extraction and human decisions come first.

## Migration

P0 is additive:

- existing seven claims parse unchanged;
- legacy `source`/`statement_source` are normalized in memory;
- no claim files are rewritten;
- no trust-base change;
- no main merge until the implementation is reviewed.

## P0 implementation plan

| Step | Deliverable                                | Acceptance                                               |
| ---- | ------------------------------------------ | -------------------------------------------------------- |
| P0.1 | Typed `sources[]` schema and normalization | Existing claims parse unchanged; legacy fields normalize |
| P0.2 | `claim-graph.ts`                           | Deterministic graph from a clean checkout; no DB         |
| P0.3 | `claims doctor`                            | Four dimensions; read-only; JSON and human output        |
| P0.4 | `claims graph`                             | JSON/DOT/Markdown inspection                             |

Tests:

- schema compatibility and normalization;
- graph determinism and edge derivation;
- doctor states for resolved, changed, missing, ambiguous, superseded;
- no file mutation;
- existing test suite and smoke.

## Metrics

- **Claim maintenance cost:** human minutes per claim per month.
- **Relation recovery rate:** changed/renamed sources whose relation is recovered correctly.
- **Unreviewed inference rate:** suggested relations corrected by the owner.
- **Time to first useful claim.**
- **Stale claims detected and resolved.**
- **False positives and review time.**

## Unresolved questions

- Should the public field be `kind` (current schema) or `type`, with `kind` as a compatibility alias?
- Should `implemented_in` be required for blocker claims, or optional?
- How should a test rename be confirmed without a human? Current proposal: never auto-confirm; mark ambiguous.
- What is the approval source for draft claims before approver metadata exists?
- Should doctor exit non-zero by default, or only with `--strict`?
- How should ADR supersession be detected: explicit metadata, ADR status, or both?
- Should coverage be per-directory or per-artifact category?

## Decision record

The design is accepted for P0 implementation: derived graph, typed sources, read-only doctor, backward compatibility, and no automatic mutation. Implementation must happen on a separate branch and must not modify `main` or `.vouch/**` until reviewed.

# Independent human audit — selected cases

Do not read `../ai-review/report.md` or any response file until you have completed and hashed your audit.

The cases were selected as all A/B/C disagreements plus a deterministic agreement sample. The selection is not a label.

`runner_outcome` is frozen. Answer `behavior_change`, `contract_scope`, and optionally `detection_relevance`.

`equivalent` means no relevant difference within the analyzed contract and domain, not a mathematical proof over all inputs.

## Contract investigation

For each case, distinguish observable behavior from contractual behavior:

- Is the behavior documented, schema-defined, or explicitly guaranteed by the CLI/interface?
- Are there consumers or tests that legitimately depend on it?
- Is it a deliberate decision or an incidental consequence of the implementation?
- What would be allowed to change without being a regression?
- If the contract is unclear, use `contract_scope: indeterminate` rather than adding a guarantee retroactively.

Ordering is a useful test of this boundary: an observable array order is not automatically a contractual guarantee.

## Cases

### 1. claim-doctor — src/core/claim-doctor.ts:332:22

- Decision key: `11e8fd1741c6bf20@332`
- Mutator: StringLiteral
- Replacement: `""`
- Runner outcome (frozen): **survived**
- Contract question: Does the doctor contract require diagnostic severity, counts, approval states, cycle detection, and source diagnostics beyond the code assertions in the test suite?
- References: `src/core/claim-doctor.ts`, `tests/claim-doctor.test.ts`, `docs/claims.md`

Source context:

```ts
   328 |       fresh: count("fresh"),
   329 |       needs_review: count("needs-review"),
   330 |       unsupported: count("unsupported"),
   331 |       superseded: count("superseded"),
>  332 |       pending: count("pending"),
   333 |       diagnostics: allDiagnostics.length,
   334 |     },
   335 |   };
   336 | }
```

Covered by tests:

- `tests/claim-doctor.test.ts` — diagnoseClaims > reports a fresh claim
- `tests/claim-doctor.test.ts` — diagnoseClaims > reports a changed source without claiming the guarantee is false
- `tests/claim-doctor.test.ts` — diagnoseClaims > reports a missing source as unsupported
- `tests/claim-doctor.test.ts` — diagnoseClaims > distinguishes an ambiguous source from a missing one
- `tests/claim-doctor.test.ts` — diagnoseClaims > reports an undeclared source without pretending it is resolved
- `tests/claim-doctor.test.ts` — diagnoseClaims > reports a missing calibration fixture as an error
- `tests/claim-doctor.test.ts` — diagnoseClaims > reports an uncalibrated claim as needing review
- `tests/claim-doctor.test.ts` — diagnoseClaims > reports lifecycle and supersedes cycles separately
- `tests/claim-doctor.test.ts` — diagnoseClaims > reports a missing supersedes target

Response fields: `behavior_change`, `contract_scope`, `detection_relevance` (optional), `justification`, `reproduction`.

### 2. claim-sources — src/core/claim-sources.ts:96:18

- Decision key: `7d998894d8fa9fa9@96`
- Mutator: StringLiteral
- Replacement: ````
- Runner outcome (frozen): **survived**
- Contract question: Does the source-normalization contract require deduplication keys, relation filtering, conflict ordering, and diagnostic messages beyond the assertions in the test suite?
- References: `src/core/claim-sources.ts`, `tests/claim-sources.test.ts`, `docs/claims.md`

Source context:

```ts
    92 |     );
    93 |     if (derived.length > 0 && !byKey.has(sourceKey(legacy))) {
    94 |       conflicts.push({
    95 |         code: "LEGACY_STATEMENT_CONFLICT",
>   96 |         message: `${claim.id}: legacy statement_source conflicts with explicit derived_from sources`,
    97 |         path: legacy.path,
    98 |         locator: legacy.locator,
    99 |       });
   100 |     }
```

Covered by tests:

- `tests/claim-sources.test.ts` — normalizeClaimSources > reports a legacy statement conflict instead of silently choosing

Response fields: `behavior_change`, `contract_scope`, `detection_relevance` (optional), `justification`, `reproduction`.

### 3. claim-sources — src/core/claim-sources.ts:90:21

- Decision key: `a622a47c03d9e151@90`
- Mutator: MethodExpression
- Replacement: `[...byKey.values()]`
- Runner outcome (frozen): **survived**
- Contract question: Does the source-normalization contract require deduplication keys, relation filtering, conflict ordering, and diagnostic messages beyond the assertions in the test suite?
- References: `src/core/claim-sources.ts`, `tests/claim-sources.test.ts`, `docs/claims.md`

Source context:

```ts
    86 |   }
    87 |
    88 |   if (claim.statement_source) {
    89 |     const legacy = asEvidenceSource(claim.statement_source, "derived_from");
>   90 |     const derived = [...byKey.values()].filter(
    91 |       (source) => source.relation === "derived_from",
    92 |     );
    93 |     if (derived.length > 0 && !byKey.has(sourceKey(legacy))) {
    94 |       conflicts.push({
```

Covered by tests:

- `tests/claim-sources.test.ts` — normalizeClaimSources > normalizes legacy source and statement_source
- `tests/claim-sources.test.ts` — normalizeClaimSources > reports a legacy statement conflict instead of silently choosing

Response fields: `behavior_change`, `contract_scope`, `detection_relevance` (optional), `justification`, `reproduction`.

### 4. claim-graph — src/core/claim-graph.ts:86:31

- Decision key: `b78413578c1a1daa@86`
- Mutator: BlockStatement
- Replacement: `{}`
- Runner outcome (frozen): **survived**
- Contract question: Does the graph contract require node type, label, and source-node presence in the JSON/Markdown/DOT output beyond the edges asserted by the tests?
- References: `src/core/claim-graph.ts`, `tests/claim-graph.test.ts`, `docs/claims.md`

Source context:

```ts
    82 | export function buildClaimGraph(claims: Claim[]): ClaimGraph {
    83 |   const nodes = new Map<string, ClaimGraphNode>();
    84 |   const edges = new Map<string, ClaimGraphEdge>();
    85 |
>   86 |   for (const claim of claims) {
    87 |     addNode(nodes, {
    88 |       id: `claim:${claim.id}`,
    89 |       type: "claim",
    90 |       label: claim.id,
```

Covered by tests:

- `tests/claim-graph.test.ts` — buildClaimGraph > builds declared and derived relations
- `tests/claim-graph.test.ts` — buildClaimGraph > normalizes legacy sources into graph edges
- `tests/claim-graph.test.ts` — buildClaimGraph > marks a missing supersedes target as a node
- `tests/claim-graph.test.ts` — buildClaimGraph > is deterministic and sorted

Response fields: `behavior_change`, `contract_scope`, `detection_relevance` (optional), `justification`, `reproduction`.

### 5. claim-doctor — src/core/claim-doctor.ts:314:10

- Decision key: `be5a1a4056ede0bd@314`
- Mutator: ArrowFunction
- Replacement: `() => undefined`
- Runner outcome (frozen): **survived**
- Contract question: Does the doctor contract require diagnostic severity, counts, approval states, cycle detection, and source diagnostics beyond the code assertions in the test suite?
- References: `src/core/claim-doctor.ts`, `tests/claim-doctor.test.ts`, `docs/claims.md`

Source context:

```ts
   310 |
   311 |   const allDiagnostics = [
   312 |     ...diagnostics,
   313 |     ...reports.flatMap((report) => report.diagnostics),
>  314 |   ].sort((a, b) =>
   315 |     `${a.claim_id ?? ""}\u0000${a.code}\u0000${a.message}`.localeCompare(
   316 |       `${b.claim_id ?? ""}\u0000${b.code}\u0000${b.message}`,
   317 |     ),
   318 |   );
```

Covered by tests:

- `tests/claim-doctor.test.ts` — diagnoseClaims > reports a fresh claim
- `tests/claim-doctor.test.ts` — diagnoseClaims > reports a changed source without claiming the guarantee is false
- `tests/claim-doctor.test.ts` — diagnoseClaims > reports a missing source as unsupported
- `tests/claim-doctor.test.ts` — diagnoseClaims > distinguishes an ambiguous source from a missing one
- `tests/claim-doctor.test.ts` — diagnoseClaims > reports an undeclared source without pretending it is resolved
- `tests/claim-doctor.test.ts` — diagnoseClaims > reports a missing calibration fixture as an error
- `tests/claim-doctor.test.ts` — diagnoseClaims > reports an uncalibrated claim as needing review
- `tests/claim-doctor.test.ts` — diagnoseClaims > reports lifecycle and supersedes cycles separately
- `tests/claim-doctor.test.ts` — diagnoseClaims > reports a missing supersedes target

Response fields: `behavior_change`, `contract_scope`, `detection_relevance` (optional), `justification`, `reproduction`.

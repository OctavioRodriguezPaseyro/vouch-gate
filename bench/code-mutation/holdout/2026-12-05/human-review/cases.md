# Blind human review packet — mutation holdout

Do **not** read `../adjudication/review-summary-v2.md`, `../adjudication/independent-review-v2.json`, or any label file until you have completed, signed, and hashed `responses.json`.

All 24 cases are surviving mutants from the corrected evidence. Line numbers are 1-based.

## What is experimental and what is adjudicated

| Field                 | Determined by            | Mutable?                |
| --------------------- | ------------------------ | ----------------------- |
| `runner_outcome`      | Stryker execution        | **No**                  |
| `behavior_change`     | Human reviewer           | Yes                     |
| `contract_scope`      | Human reviewer           | Yes                     |
| `detection_relevance` | Human reviewer, optional | Only for killed mutants |

`runner_outcome` is already `survived` for every case. Do not edit it.

`equivalent` means equivalent within the relevant behavior and domain examined, not a mathematical proof for all possible inputs.

## Questions

1. `behavior_change`: does the mutation change observable behavior? `equivalent`, `non_equivalent`, or `indeterminate`.
2. `contract_scope`: is that behavior part of the contract this suite is meant to protect? `in_scope`, `out_of_scope`, or `indeterminate`.
3. `detection_relevance`: optional; for killed mutants only. `relevant`, `incidental`, `indeterminate`, or `not_applicable`.

A `non_equivalent` mutation is not automatically a missing test or a defect. Explain the observable difference and the contract boundary.

## Contract questions

- **claim-graph:** Does the graph contract require node type, label, and source-node presence in the JSON/Markdown/DOT output beyond the edges asserted by the tests?
- **claim-sources:** Does the source-normalization contract require deduplication keys, relation filtering, conflict ordering, and diagnostic messages beyond the assertions in the test suite?
- **sources:** Does the source-check contract require issue paths, deduplication keys, and one issue per distinct source beyond the code assertions in the test suite?
- **claim-doctor:** Does the doctor contract require diagnostic severity, counts, approval states, cycle detection, and source diagnostics beyond the code assertions in the test suite?

## Cases

### 1. claim-graph — src/core/claim-graph.ts:46:7

- Decision key: `9da330d54c4ba4bb@46`
- Mutator: ConditionalExpression
- Replacement: `false`
- Runner outcome (frozen): **survived**
- Contract question: Does the graph contract require node type, label, and source-node presence in the JSON/Markdown/DOT output beyond the edges asserted by the tests?
- References: `src/core/claim-graph.ts`, `tests/claim-graph.test.ts`, `docs/claims.md`

Source context:

```ts
    42 |   if (!existing) {
    43 |     nodes.set(node.id, node);
    44 |     return;
    45 |   }
>   46 |   if (existing.missing && !node.missing) {
    47 |     nodes.set(node.id, node);
    48 |   }
    49 | }
    50 |
```

Covered by tests:

- `tests/claim-graph.test.ts` — buildClaimGraph > builds declared and derived relations
- `tests/claim-graph.test.ts` — buildClaimGraph > is deterministic and sorted

Human response fields: `behavior_change`, `contract_scope`, `detection_relevance` (optional), `justification`, `reproduction`.

### 2. claim-graph — src/core/claim-graph.ts:89:13

- Decision key: `599b49f0a88457a8@89`
- Mutator: StringLiteral
- Replacement: `""`
- Runner outcome (frozen): **survived**
- Contract question: Does the graph contract require node type, label, and source-node presence in the JSON/Markdown/DOT output beyond the edges asserted by the tests?
- References: `src/core/claim-graph.ts`, `tests/claim-graph.test.ts`, `docs/claims.md`

Source context:

```ts
    85 |
    86 |   for (const claim of claims) {
    87 |     addNode(nodes, {
    88 |       id: `claim:${claim.id}`,
>   89 |       type: "claim",
    90 |       label: claim.id,
    91 |       claim_id: claim.id,
    92 |     });
    93 |   }
```

Covered by tests:

- `tests/claim-graph.test.ts` — buildClaimGraph > builds declared and derived relations
- `tests/claim-graph.test.ts` — buildClaimGraph > normalizes legacy sources into graph edges
- `tests/claim-graph.test.ts` — buildClaimGraph > marks a missing supersedes target as a node
- `tests/claim-graph.test.ts` — buildClaimGraph > is deterministic and sorted

Human response fields: `behavior_change`, `contract_scope`, `detection_relevance` (optional), `justification`, `reproduction`.

### 3. claim-graph — src/core/claim-graph.ts:101:7

- Decision key: `77f550f3278ca7a8@101`
- Mutator: CallExpression
- Replacement: `;`
- Runner outcome (frozen): **survived**
- Contract question: Does the graph contract require node type, label, and source-node presence in the JSON/Markdown/DOT output beyond the edges asserted by the tests?
- References: `src/core/claim-graph.ts`, `tests/claim-graph.test.ts`, `docs/claims.md`

Source context:

```ts
    97 |     const { sources } = normalizeClaimSources(claim);
    98 |
    99 |     for (const source of sources) {
   100 |       const node = sourceNode(source);
>  101 |       addNode(nodes, node);
   102 |       addEdge(edges, {
   103 |         from: claimNode,
   104 |         to: node.id,
   105 |         relation: source.relation,
```

Covered by tests:

- `tests/claim-graph.test.ts` — buildClaimGraph > builds declared and derived relations
- `tests/claim-graph.test.ts` — buildClaimGraph > normalizes legacy sources into graph edges
- `tests/claim-graph.test.ts` — buildClaimGraph > is deterministic and sorted

Human response fields: `behavior_change`, `contract_scope`, `detection_relevance` (optional), `justification`, `reproduction`.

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

Human response fields: `behavior_change`, `contract_scope`, `detection_relevance` (optional), `justification`, `reproduction`.

### 5. claim-graph — src/core/claim-graph.ts:153:41

- Decision key: `760aa9d840feab4b@153`
- Mutator: ConditionalExpression
- Replacement: `false`
- Runner outcome (frozen): **survived**
- Contract question: Does the graph contract require node type, label, and source-node presence in the JSON/Markdown/DOT output beyond the edges asserted by the tests?
- References: `src/core/claim-graph.ts`, `tests/claim-graph.test.ts`, `docs/claims.md`

Source context:

```ts
   149 |         id: targetNode,
   150 |         type: "claim",
   151 |         label: target,
   152 |         claim_id: target,
>  153 |         missing: !claims.some((item) => item.id === target),
   154 |       });
   155 |       addEdge(edges, {
   156 |         from: claimNode,
   157 |         to: targetNode,
```

Covered by tests:

- `tests/claim-graph.test.ts` — buildClaimGraph > builds declared and derived relations
- `tests/claim-graph.test.ts` — buildClaimGraph > marks a missing supersedes target as a node
- `tests/claim-graph.test.ts` — buildClaimGraph > is deterministic and sorted

Human response fields: `behavior_change`, `contract_scope`, `detection_relevance` (optional), `justification`, `reproduction`.

### 6. claim-graph — src/core/claim-graph.ts:66:11

- Decision key: `814d1133411f8ce1@66`
- Mutator: StringLiteral
- Replacement: `""`
- Runner outcome (frozen): **survived**
- Contract question: Does the graph contract require node type, label, and source-node presence in the JSON/Markdown/DOT output beyond the edges asserted by the tests?
- References: `src/core/claim-graph.ts`, `tests/claim-graph.test.ts`, `docs/claims.md`

Source context:

```ts
    62 | function sourceNode(source: ClaimEvidenceSource): ClaimGraphNode {
    63 |   const suffix = source.locator ? `#${source.locator}` : "";
    64 |   return {
    65 |     id: `source:${source.kind}:${source.path}${suffix}`,
>   66 |     type: "source",
    67 |     label: `${source.kind}:${source.path}${suffix}`,
    68 |     kind: source.kind,
    69 |     path: source.path,
    70 |   };
```

Covered by tests:

- `tests/claim-graph.test.ts` — buildClaimGraph > builds declared and derived relations
- `tests/claim-graph.test.ts` — buildClaimGraph > normalizes legacy sources into graph edges
- `tests/claim-graph.test.ts` — buildClaimGraph > is deterministic and sorted

Human response fields: `behavior_change`, `contract_scope`, `detection_relevance` (optional), `justification`, `reproduction`.

### 7. claim-sources — src/core/claim-sources.ts:90:21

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

Human response fields: `behavior_change`, `contract_scope`, `detection_relevance` (optional), `justification`, `reproduction`.

### 8. claim-sources — src/core/claim-sources.ts:28:72

- Decision key: `d56f510845e4815a@28`
- Mutator: StringLiteral
- Replacement: `"Stryker was here!"`
- Runner outcome (frozen): **survived**
- Contract question: Does the source-normalization contract require deduplication keys, relation filtering, conflict ordering, and diagnostic messages beyond the assertions in the test suite?
- References: `src/core/claim-sources.ts`, `tests/claim-sources.test.ts`, `docs/claims.md`

Source context:

```ts
    24 |   return path.replace(/\\/g, "/");
    25 | }
    26 |
    27 | function sourceKey(source: ClaimEvidenceSource): string {
>   28 |   return [source.relation, source.kind, source.path, source.locator ?? ""].join(
    29 |     "\u0000",
    30 |   );
    31 | }
    32 |
```

Covered by tests:

- `tests/claim-sources.test.ts` — normalizeClaimSources > reports a legacy statement conflict instead of silently choosing
- `tests/claim-sources.test.ts` — normalizeClaimSources > reports duplicate explicit sources with conflicting hashes

Human response fields: `behavior_change`, `contract_scope`, `detection_relevance` (optional), `justification`, `reproduction`.

### 9. claim-sources — src/core/claim-sources.ts:91:19

- Decision key: `e8db11cd104b6544@91`
- Mutator: ConditionalExpression
- Replacement: `true`
- Runner outcome (frozen): **survived**
- Contract question: Does the source-normalization contract require deduplication keys, relation filtering, conflict ordering, and diagnostic messages beyond the assertions in the test suite?
- References: `src/core/claim-sources.ts`, `tests/claim-sources.test.ts`, `docs/claims.md`

Source context:

```ts
    87 |
    88 |   if (claim.statement_source) {
    89 |     const legacy = asEvidenceSource(claim.statement_source, "derived_from");
    90 |     const derived = [...byKey.values()].filter(
>   91 |       (source) => source.relation === "derived_from",
    92 |     );
    93 |     if (derived.length > 0 && !byKey.has(sourceKey(legacy))) {
    94 |       conflicts.push({
    95 |         code: "LEGACY_STATEMENT_CONFLICT",
```

Covered by tests:

- `tests/claim-sources.test.ts` — normalizeClaimSources > reports a legacy statement conflict instead of silently choosing

Human response fields: `behavior_change`, `contract_scope`, `detection_relevance` (optional), `justification`, `reproduction`.

### 10. claim-sources — src/core/claim-sources.ts:112:3

- Decision key: `6eb2201345eb7341@112`
- Mutator: MethodExpression
- Replacement: `conflicts`
- Runner outcome (frozen): **survived**
- Contract question: Does the source-normalization contract require deduplication keys, relation filtering, conflict ordering, and diagnostic messages beyond the assertions in the test suite?
- References: `src/core/claim-sources.ts`, `tests/claim-sources.test.ts`, `docs/claims.md`

Source context:

```ts
   108 |
   109 |   const sources = [...byKey.values()].sort((a, b) =>
   110 |     sourceKey(a).localeCompare(sourceKey(b)),
   111 |   );
>  112 |   conflicts.sort((a, b) => a.message.localeCompare(b.message));
   113 |
   114 |   return { sources, conflicts };
   115 | }
   116 |
```

Covered by tests:

- `tests/claim-sources.test.ts` — normalizeClaimSources > normalizes legacy source and statement_source
- `tests/claim-sources.test.ts` — normalizeClaimSources > deduplicates an explicit source that matches the legacy source
- `tests/claim-sources.test.ts` — normalizeClaimSources > reports a legacy statement conflict instead of silently choosing
- `tests/claim-sources.test.ts` — normalizeClaimSources > keeps a legacy source with a different locator as an additional relation
- `tests/claim-sources.test.ts` — normalizeClaimSources > reports duplicate explicit sources with conflicting hashes

Human response fields: `behavior_change`, `contract_scope`, `detection_relevance` (optional), `justification`, `reproduction`.

### 11. claim-sources — src/core/claim-sources.ts:96:18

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

Human response fields: `behavior_change`, `contract_scope`, `detection_relevance` (optional), `justification`, `reproduction`.

### 12. sources — src/core/sources.ts:30:15

- Decision key: `802705c4e8d31745@30`
- Mutator: LogicalOperator
- Replacement: `conflict.path && ""`
- Runner outcome (frozen): **survived**
- Contract question: Does the source-check contract require issue paths, deduplication keys, and one issue per distinct source beyond the code assertions in the test suite?
- References: `src/core/sources.ts`, `tests/sources.test.ts`, `docs/claims.md`

Source context:

```ts
    26 |       seen.add(key);
    27 |       issues.push({
    28 |         code: "CLAIM_SOURCE_CONFLICT",
    29 |         claim_id: claim.id,
>   30 |         path: conflict.path ?? "",
    31 |         message: conflict.message,
    32 |       });
    33 |     }
    34 |
```

Covered by tests:

- `tests/sources.test.ts` — claim sources > checks explicit sources[] and reports legacy conflicts

Human response fields: `behavior_change`, `contract_scope`, `detection_relevance` (optional), `justification`, `reproduction`.

### 13. sources — src/core/sources.ts:24:19

- Decision key: `5d329d1de5eae141@24`
- Mutator: StringLiteral
- Replacement: ````
- Runner outcome (frozen): **survived**
- Contract question: Does the source-check contract require issue paths, deduplication keys, and one issue per distinct source beyond the code assertions in the test suite?
- References: `src/core/sources.ts`, `tests/sources.test.ts`, `docs/claims.md`

Source context:

```ts
    20 |
    21 |   for (const claim of claims) {
    22 |     const { sources, conflicts } = normalizeClaimSources(claim);
    23 |     for (const conflict of conflicts) {
>   24 |       const key = `${conflict.code}:${claim.id}:${conflict.path ?? ""}`;
    25 |       if (seen.has(key)) continue;
    26 |       seen.add(key);
    27 |       issues.push({
    28 |         code: "CLAIM_SOURCE_CONFLICT",
```

Covered by tests:

- `tests/sources.test.ts` — claim sources > checks explicit sources[] and reports legacy conflicts

Human response fields: `behavior_change`, `contract_scope`, `detection_relevance` (optional), `justification`, `reproduction`.

### 14. sources — src/core/sources.ts:41:7

- Decision key: `de4f2b767ccc9f4e@41`
- Mutator: CallExpression
- Replacement: `;`
- Runner outcome (frozen): **survived**
- Contract question: Does the source-check contract require issue paths, deduplication keys, and one issue per distinct source beyond the code assertions in the test suite?
- References: `src/core/sources.ts`, `tests/sources.test.ts`, `docs/claims.md`

Source context:

```ts
    37 |       const issue = checkSource(claim.id, source, repoRoot);
    38 |       if (!issue) continue;
    39 |       const key = `${issue.code}:${issue.claim_id}:${issue.path}`;
    40 |       if (seen.has(key)) continue;
>   41 |       seen.add(key);
    42 |       issues.push(issue);
    43 |     }
    44 |   }
    45 |
```

Covered by tests:

- `tests/sources.test.ts` — claim sources > flags a changed source and a missing source
- `tests/sources.test.ts` — claim sources > checks explicit sources[] and reports legacy conflicts

Human response fields: `behavior_change`, `contract_scope`, `detection_relevance` (optional), `justification`, `reproduction`.

### 15. sources — src/core/sources.ts:25:11

- Decision key: `c778b1f2df5d5262@25`
- Mutator: ConditionalExpression
- Replacement: `false`
- Runner outcome (frozen): **survived**
- Contract question: Does the source-check contract require issue paths, deduplication keys, and one issue per distinct source beyond the code assertions in the test suite?
- References: `src/core/sources.ts`, `tests/sources.test.ts`, `docs/claims.md`

Source context:

```ts
    21 |   for (const claim of claims) {
    22 |     const { sources, conflicts } = normalizeClaimSources(claim);
    23 |     for (const conflict of conflicts) {
    24 |       const key = `${conflict.code}:${claim.id}:${conflict.path ?? ""}`;
>   25 |       if (seen.has(key)) continue;
    26 |       seen.add(key);
    27 |       issues.push({
    28 |         code: "CLAIM_SOURCE_CONFLICT",
    29 |         claim_id: claim.id,
```

Covered by tests:

- `tests/sources.test.ts` — claim sources > checks explicit sources[] and reports legacy conflicts

Human response fields: `behavior_change`, `contract_scope`, `detection_relevance` (optional), `justification`, `reproduction`.

### 16. sources — src/core/sources.ts:39:19

- Decision key: `a218668d37e985be@39`
- Mutator: StringLiteral
- Replacement: ````
- Runner outcome (frozen): **survived**
- Contract question: Does the source-check contract require issue paths, deduplication keys, and one issue per distinct source beyond the code assertions in the test suite?
- References: `src/core/sources.ts`, `tests/sources.test.ts`, `docs/claims.md`

Source context:

```ts
    35 |     for (const source of sources) {
    36 |       if (!source.hash) continue;
    37 |       const issue = checkSource(claim.id, source, repoRoot);
    38 |       if (!issue) continue;
>   39 |       const key = `${issue.code}:${issue.claim_id}:${issue.path}`;
    40 |       if (seen.has(key)) continue;
    41 |       seen.add(key);
    42 |       issues.push(issue);
    43 |     }
```

Covered by tests:

- `tests/sources.test.ts` — claim sources > flags a changed source and a missing source
- `tests/sources.test.ts` — claim sources > checks explicit sources[] and reports legacy conflicts

Human response fields: `behavior_change`, `contract_scope`, `detection_relevance` (optional), `justification`, `reproduction`.

### 17. claim-doctor — src/core/claim-doctor.ts:181:21

- Decision key: `81370d890733c05f@181`
- Mutator: StringLiteral
- Replacement: `""`
- Runner outcome (frozen): **survived**
- Contract question: Does the doctor contract require diagnostic severity, counts, approval states, cycle detection, and source diagnostics beyond the code assertions in the test suite?
- References: `src/core/claim-doctor.ts`, `tests/claim-doctor.test.ts`, `docs/claims.md`

Source context:

```ts
   177 |     for (const target of claim.supersedes ?? []) {
   178 |       if (!claims.some((item) => item.id === target)) {
   179 |         diagnostics.push({
   180 |           code: "SUPERSEDES_TARGET_MISSING",
>  181 |           severity: "warning",
   182 |           message: `${claim.id}: supersedes unknown claim ${target}`,
   183 |           claim_id: claim.id,
   184 |         });
   185 |         continue;
```

Covered by tests:

- `tests/claim-doctor.test.ts` — diagnoseClaims > reports a missing supersedes target

Human response fields: `behavior_change`, `contract_scope`, `detection_relevance` (optional), `justification`, `reproduction`.

### 18. claim-doctor — src/core/claim-doctor.ts:267:7

- Decision key: `410e578a4cced311@267`
- Mutator: ConditionalExpression
- Replacement: `true`
- Runner outcome (frozen): **survived**
- Contract question: Does the doctor contract require diagnostic severity, counts, approval states, cycle detection, and source diagnostics beyond the code assertions in the test suite?
- References: `src/core/claim-doctor.ts`, `tests/claim-doctor.test.ts`, `docs/claims.md`

Source context:

```ts
   263 |     const lifecycle: LifecycleHealth = supersededBy.has(claim.id)
   264 |       ? "superseded"
   265 |       : "active";
   266 |     const approval: ApprovalHealth =
>  267 |       claim.owner === "human" ? "approved" : "pending";
   268 |     if (approval === "pending") {
   269 |       claimDiagnostics.push({
   270 |         code: "APPROVAL_PENDING",
   271 |         severity: "warning",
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

Human response fields: `behavior_change`, `contract_scope`, `detection_relevance` (optional), `justification`, `reproduction`.

### 19. claim-doctor — src/core/claim-doctor.ts:177:46

- Decision key: `6ea88d9266f7d652@177`
- Mutator: ArrayDeclaration
- Replacement: `["Stryker was here"]`
- Runner outcome (frozen): **survived**
- Contract question: Does the doctor contract require diagnostic severity, counts, approval states, cycle detection, and source diagnostics beyond the code assertions in the test suite?
- References: `src/core/claim-doctor.ts`, `tests/claim-doctor.test.ts`, `docs/claims.md`

Source context:

```ts
   173 |   const supersededBy = new Map<string, string>();
   174 |   const diagnostics: DoctorDiagnostic[] = [];
   175 |
   176 |   for (const claim of sortedClaims) {
>  177 |     for (const target of claim.supersedes ?? []) {
   178 |       if (!claims.some((item) => item.id === target)) {
   179 |         diagnostics.push({
   180 |           code: "SUPERSEDES_TARGET_MISSING",
   181 |           severity: "warning",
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

Human response fields: `behavior_change`, `contract_scope`, `detection_relevance` (optional), `justification`, `reproduction`.

### 20. claim-doctor — src/core/claim-doctor.ts:158:5

- Decision key: `e39c76da9ab16414@158`
- Mutator: CallExpression
- Replacement: `;`
- Runner outcome (frozen): **survived**
- Contract question: Does the doctor contract require diagnostic severity, counts, approval states, cycle detection, and source diagnostics beyond the code assertions in the test suite?
- References: `src/core/claim-doctor.ts`, `tests/claim-doctor.test.ts`, `docs/claims.md`

Source context:

```ts
   154 |       } else if ((state.get(target) ?? 0) === 0) {
   155 |         visit(target);
   156 |       }
   157 |     }
>  158 |     stack.pop();
   159 |     state.set(id, 2);
   160 |   };
   161 |
   162 |   for (const claim of claims) {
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

Human response fields: `behavior_change`, `contract_scope`, `detection_relevance` (optional), `justification`, `reproduction`.

### 21. claim-doctor — src/core/claim-doctor.ts:332:22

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

Human response fields: `behavior_change`, `contract_scope`, `detection_relevance` (optional), `justification`, `reproduction`.

### 22. claim-doctor — src/core/claim-doctor.ts:151:11

- Decision key: `c153ee14b659b7a4@151`
- Mutator: ConditionalExpression
- Replacement: `true`
- Runner outcome (frozen): **survived**
- Contract question: Does the doctor contract require diagnostic severity, counts, approval states, cycle detection, and source diagnostics beyond the code assertions in the test suite?
- References: `src/core/claim-doctor.ts`, `tests/claim-doctor.test.ts`, `docs/claims.md`

Source context:

```ts
   147 |     stack.push(id);
   148 |     const claim = byId.get(id);
   149 |     for (const target of claim?.supersedes ?? []) {
   150 |       if (!byId.has(target)) continue;
>  151 |       if (state.get(target) === 1) {
   152 |         const start = stack.indexOf(target);
   153 |         for (const member of stack.slice(start)) cycles.add(member);
   154 |       } else if ((state.get(target) ?? 0) === 0) {
   155 |         visit(target);
```

Covered by tests:

- `tests/claim-doctor.test.ts` — diagnoseClaims > reports lifecycle and supersedes cycles separately

Human response fields: `behavior_change`, `contract_scope`, `detection_relevance` (optional), `justification`, `reproduction`.

### 23. claim-doctor — src/core/claim-doctor.ts:248:49

- Decision key: `6d09c6c29f3031a2@248`
- Mutator: BlockStatement
- Replacement: `{}`
- Runner outcome (frozen): **survived**
- Contract question: Does the doctor contract require diagnostic severity, counts, approval states, cycle detection, and source diagnostics beyond the code assertions in the test suite?
- References: `src/core/claim-doctor.ts`, `tests/claim-doctor.test.ts`, `docs/claims.md`

Source context:

```ts
   244 |           message: `${claim.id}: source changed since the lock: ${source.path}`,
   245 |           claim_id: claim.id,
   246 |           path: source.path,
   247 |         });
>  248 |       } else if (source.status === "ambiguous") {
   249 |         claimDiagnostics.push({
   250 |           code: "SOURCE_AMBIGUOUS",
   251 |           severity: "warning",
   252 |           message: `${claim.id}: source has no hash and cannot be verified: ${source.path}`,
```

Covered by tests:

- `tests/claim-doctor.test.ts` — diagnoseClaims > distinguishes an ambiguous source from a missing one

Human response fields: `behavior_change`, `contract_scope`, `detection_relevance` (optional), `justification`, `reproduction`.

### 24. claim-doctor — src/core/claim-doctor.ts:314:10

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

Human response fields: `behavior_change`, `contract_scope`, `detection_relevance` (optional), `justification`, `reproduction`.

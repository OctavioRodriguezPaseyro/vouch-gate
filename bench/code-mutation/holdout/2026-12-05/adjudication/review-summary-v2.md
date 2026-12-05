# Holdout adjudication summary v2

Sample: 24 of 122 survivors. Original sample freeze `2cc3adf`; corrected spans use adapter `befbccd` and the same 24 mutant IDs.
Independent reviewer: independent-agent-v2.
Validation: second-pass-validation.

| Count          | Independent | Final |
| -------------- | ----------: | ----: |
| equivalent     |           2 |     2 |
| non_equivalent |          21 |    21 |
| out_of_scope   |           1 |     0 |
| indeterminate  |           0 |     1 |
| reviewed       |          24 |    24 |

| Target        | Reviewed | Equivalent | Non-equivalent | Out of scope | Indeterminate |
| ------------- | -------: | ---------: | -------------: | -----------: | ------------: |
| claim-graph   |        6 |          2 |              4 |            0 |             0 |
| claim-sources |        5 |          0 |              5 |            0 |             0 |
| sources       |        5 |          0 |              5 |            0 |             0 |
| claim-doctor  |        8 |          0 |              7 |            0 |             1 |

Not extrapolated to the 122 total survivors. This is a 24-case exploratory sample.

## claim-graph src/core/claim-graph.ts:46 — ConditionalExpression

- Key: `9da330d54c4ba4bb@46`
- Classification: **equivalent**
- Justification: Exact-span check: the mutant is line 46 `if (existing.missing && !node.missing)` -> `if (false)`, not the sample line 47 body. The guarded replacement is unreachable in buildClaimGraph: all non-missing claim nodes are inserted in the first loop before any supersedes node, source/check/fixture ids have distinct prefixes, and only absent supersedes targets are created with missing:true. Disabling the branch therefore cannot change nodes, edges, DOT, Markdown, or JSON output. This was already based on the true span in v1; the sample metadata points one line past it.
- Reproduction: Compared buildClaimGraph for claimA+claimB, a missing supersedes target, reversed input order, multiple supersedes targets, self-supersedes, and duplicate ids: output JSON was identical between baseline and mutant.

## claim-graph src/core/claim-graph.ts:89 — StringLiteral

- Key: `599b49f0a88457a8@89`
- Classification: **non_equivalent**
- Justification: Exact-span check: line 89 `type: "claim"` -> `type: ""`, not sample line 90 `label: claim.id` (which has no string literal). Every claim node built from a real claim gets type "", visible in graph JSON, the Markdown Type column, and renderClaimGraphDot (box becomes the fallback folder). Tests assert edges and the separately built missing-supersedes target node, so they miss this.
- Reproduction: buildClaimGraph([claimA,claimB]): node claim:A type is 'claim' baseline and '' mutant; DOT baseline contains [label="A", shape=box], mutant emits shape=folder.

## claim-graph src/core/claim-graph.ts:101 — CallExpression

- Key: `77f550f3278ca7a8@101`
- Classification: **non_equivalent**
- Justification: Exact-span check: line 101 `addNode(nodes, node);` -> `;`, not sample line 102 `addEdge(edges, {`. Deleting source-node insertion removes every source:* node while leaving source edges, so graph JSON/Markdown/DOT node lists shrink and edges point at undeclared node ids. Tests assert edges and one supersedes target node, not source-node presence.
- Reproduction: buildClaimGraph([claimA]): baseline has 8 nodes including source:adr:docs/adr/0012.md#Decision, source:test:src/auth.test.ts#rejects expired tokens, source:code:src/auth.ts; mutant has 5 nodes, no source:* nodes, and still 7 edges.

## claim-graph src/core/claim-graph.ts:86 — BlockStatement

- Key: `b78413578c1a1daa@86`
- Classification: **non_equivalent**
- Justification: Exact-span check: line 86 `for (const claim of claims) { ... }` body -> `{}`, not sample line 87 `addNode(nodes, {`. A claim not referenced as somebody's supersedes target loses its claim:<id> node even though its edges remain. Tests inspect edges and the explicitly constructed missing target node, not general claim-node presence.
- Reproduction: buildClaimGraph([claimA,claimB]): baseline nodes include claim:A and claim:B; mutant lacks claim:A (claim:B survives only because claimA supersedes B), with the same edge set.

## claim-graph src/core/claim-graph.ts:153 — ConditionalExpression

- Key: `760aa9d840feab4b@153`
- Classification: **equivalent**
- Justification: Exact-span check: line 153 predicate `item.id === target` -> `false`, not sample line 154 `});`. For an existing target the mutation computes missing:true, but addNode only replaces an existing node when existing.missing is true and the incoming node is non-missing; the existing claim node is non-missing and wins. For an absent target both versions compute missing:true. The changed flag is therefore never observable.
- Reproduction: Compared buildClaimGraph([claimA,claimB]) and a missing-target input: JSON was identical; claim:B has no missing flag in both versions.

## claim-graph src/core/claim-graph.ts:66 — StringLiteral

- Key: `814d1133411f8ce1@66`
- Classification: **non_equivalent**
- Justification: Exact-span check: line 66 `type: "source"` -> `type: ""`, not sample line 67 `label: \`...\``. Source nodes get an empty type, visible in graph JSON and as an empty Markdown Type cell; DOT falls back to folder for both values, but node.type is a public field. Tests assert edges only, so they miss it.
- Reproduction: buildClaimGraph([claimA]): the first source:* node has type 'source' baseline and '' mutant; its Markdown row has an empty Type column.

## claim-sources src/core/claim-sources.ts:90 — MethodExpression

- Key: `a622a47c03d9e151@90`
- Classification: **non_equivalent**
- Justification: Exact-span check: the replaced span starts line 90 at `[...byKey.values()].filter(...)` and becomes `[...byKey.values()]`; sample line 91 is the predicate inside the span. `derived` becomes all normalized sources, so a claim with an explicit non-derived source plus statement_source gets a spurious LEGACY_STATEMENT_CONFLICT whenever the legacy key is absent. Tests never combine a non-derived explicit source with statement_source.
- Reproduction: Claim with sources:[{kind:'test',relation:'verified_by',path:'src/auth.test.ts'}] and statement_source:{kind:'adr',path:'docs/adr/old.md'}: baseline conflicts [], mutant conflicts [LEGACY_STATEMENT_CONFLICT].

## claim-sources src/core/claim-sources.ts:28 — StringLiteral

- Key: `d56f510845e4815a@28`
- Classification: **non_equivalent**
- Justification: Exact-span check: line 28 `source.locator ?? ""` -> `source.locator ?? "Stryker was here!"`; sample line 29 is the NUL separator, but the mutated span is the empty-string fallback on line 28. Missing locator no longer equals explicit locator:"", breaking deduplication of a legacy source without locator against an explicit source with locator:"". It also changes sourceKey sort order for same-path sources with different locators. Tests give the duplicate pair non-empty locators, so they miss it.
- Reproduction: Claim with sources:[{kind:'test',relation:'verified_by',path:'src/auth.test.ts',locator:'',hash:A}] and source:{kind:'test',path:'src/auth.test.ts',hash:A}: baseline returns 1 source; mutant returns 2. Two same-path sources with locators undefined and 'A' reverse order: baseline [undefined,'A'], mutant ['A',undefined].

## claim-sources src/core/claim-sources.ts:91 — ConditionalExpression

- Key: `e8db11cd104b6544@91`
- Classification: **non_equivalent**
- Justification: Exact-span check: line 91 predicate `source.relation === "derived_from"` -> `true`, not sample line 92 `);`. The predicate always matches, so derived contains every explicit source and a legacy statement_source is falsely reported against non-derived explicit sources. Tests never combine a non-derived explicit source with statement_source.
- Reproduction: Same claim as @91: baseline conflicts [], mutant conflicts [LEGACY_STATEMENT_CONFLICT] with path docs/adr/old.md.

## claim-sources src/core/claim-sources.ts:112 — MethodExpression

- Key: `6eb2201345eb7341@112`
- Classification: **non_equivalent**
- Justification: Exact-span check: line 112 `conflicts.sort(...)` -> `conflicts`, not sample line 113 (blank). Removing the sort returns conflicts in insertion order. This is observable directly and changes content downstream: checkClaimSources deduplicates conflicts by code:claim_id:path, so two same-path duplicate-hash conflicts with different relations report a different message depending on which comes first. Tests use .some()/length and never assert order or message.
- Reproduction: Claim with verified_by path x hashA/hashB followed by implemented_in path x hashA/hashB: baseline checkClaimSources reports 'duplicate implemented_in source x...', mutant (with mutated claim-sources) reports 'duplicate verified_by source x...'.

## claim-sources src/core/claim-sources.ts:96 — StringLiteral

- Key: `7d998894d8fa9fa9@96`
- Classification: **non_equivalent**
- Justification: Exact-span check: line 96 message template -> empty template; sample line 97 is `path: legacy.path`. The conflict message becomes "", so the normalized conflict and downstream CLAIM_SOURCE_CONFLICT issue lose the claim id and explanation, and message-sorted output changes. Tests assert only the conflict code and source count.
- Reproduction: Claim with explicit derived_from docs/adr/new.md and statement_source docs/adr/old.md: baseline message 'A: legacy statement_source conflicts with explicit derived_from sources'; mutant message ''.

## sources src/core/sources.ts:30 — LogicalOperator

- Key: `802705c4e8d31745@30`
- Classification: **non_equivalent**
- Justification: Exact-span check: line 30 `conflict.path ?? ""` -> `conflict.path && ""`, not sample line 31 `message: conflict.message`. For a conflict with a path, SourceIssue.path becomes '' instead of the conflicting path (and undefined if absent). The returned issue object is wrong even though its message still embeds the path. Tests check only issue.code.
- Reproduction: checkClaimSources for a claim with explicit derived_from other.md plus statement_source old.md: baseline CLAIM_SOURCE_CONFLICT.path 'docs/adr/old.md'; mutant path ''.

## sources src/core/sources.ts:24 — StringLiteral

- Key: `5d329d1de5eae141@24`
- Classification: **non_equivalent**
- Justification: Exact-span check: line 24 conflict-key template -> empty template, not sample line 25 `if (seen.has(key))`. All conflict issues share the empty key, so after the first conflict is recorded every later conflict is skipped. Distinct conflicts from different claims disappear. Tests exercise only one conflict.
- Reproduction: Two claims C1/C2 each with a legacy statement conflict: baseline reports both CLAIM_SOURCE_CONFLICT issues; mutant reports only C1's.

## sources src/core/sources.ts:41 — CallExpression

- Key: `de4f2b767ccc9f4e@41`
- Classification: **non_equivalent**
- Justification: Corrected exact span: the mutant is line 41 `seen.add(key);` -> `;`, not the sample line 42 `issues.push(issue);`. The raw location is 1-based and the sample/evidence pipeline adds another +1. Without recording the source-issue key, duplicate source issues are never deduplicated; repeated claim entries produce duplicate reports. Tests call checkClaimSources with a single claim only.
- Reproduction: checkClaimSources([missingSource, missingSource], dir) with the same claim object listed twice: baseline 1 CLAIM_SOURCE_MISSING issue; mutant 2 identical issues.

## sources src/core/sources.ts:25 — ConditionalExpression

- Key: `c778b1f2df5d5262@25`
- Classification: **non_equivalent**
- Justification: Exact-span check: line 25 condition `seen.has(key)` -> `false`, leaving `if (false) continue;`; sample line 26 is `seen.add(key);`. The conflict dedup check is disabled, so repeated conflicts are emitted instead of skipped. Tests contain no duplicate-key conflict case.
- Reproduction: Two identical claim entries with the same legacy conflict: baseline 1 conflict issue (plus source issues); mutant 2 conflict issues.

## sources src/core/sources.ts:39 — StringLiteral

- Key: `a218668d37e985be@39`
- Classification: **non_equivalent**
- Justification: Exact-span check: line 39 source-issue key template -> empty template, not sample line 40 `if (seen.has(key))`. All source issues share the empty key after the first one is recorded, so only the first source issue is reported and later missing/stale issues are silently dropped. Tests only ever produce one issue at a time.
- Reproduction: checkClaimSources([C1 missing missing1.js, C2 missing missing2.js]): baseline reports 2 CLAIM_SOURCE_MISSING issues; mutant reports only C1's.

## claim-doctor src/core/claim-doctor.ts:181 — StringLiteral

- Key: `81370d890733c05f@181`
- Classification: **non_equivalent**
- Justification: Corrected exact span: the mutant is line 181 `severity: "warning"` -> `severity: ""`, not the sample line 182 message template. The diagnostic severity becomes an empty string, outside DoctorDiagnosticSeverity; JSON changes and the CLI prints INFO instead of WARN. The code and message remain, and tests assert only the diagnostic code.
- Reproduction: Claim A supersedes MISSING: baseline diagnostic severity 'warning'; mutant severity ''.

## claim-doctor src/core/claim-doctor.ts:267 — ConditionalExpression

- Key: `410e578a4cced311@267`
- Classification: **non_equivalent**
- Justification: Exact-span check: line 267 condition `claim.owner === "human"` -> `true` in the approval ternary, not sample line 268 `if (approval === "pending")`. Every claim, including owner:'agent', is classified approved instead of pending; APPROVAL_PENDING disappears and summary becomes fresh. Tests use only owner:'human', where baseline is already approved.
- Reproduction: Fresh claim with owner 'agent': baseline approval 'pending', summary 'pending', diagnostics [APPROVAL_PENDING]; mutant approval 'approved', summary 'fresh', diagnostics [].

## claim-doctor src/core/claim-doctor.ts:177 — ArrayDeclaration

- Key: `6ea88d9266f7d652@177`
- Classification: **non_equivalent**
- Justification: Exact-span check: line 177 `claim.supersedes ?? []` -> `claim.supersedes ?? ["Stryker was here"]`, not sample line 178 `if (!claims.some(...))`. Every claim without supersedes now emits SUPERSEDES_TARGET_MISSING for 'Stryker was here'. This appears in report.diagnostics and can make --strict fail on a fresh repository. The fresh-claim test asserts summary/counts but not the absence of diagnostics.
- Reproduction: Single fresh claim with no supersedes: baseline diagnostics []; mutant diagnostics [SUPERSEDES_TARGET_MISSING for A -> 'Stryker was here']; counts.fresh stays 1 in both.

## claim-doctor src/core/claim-doctor.ts:158 — CallExpression

- Key: `e39c76da9ab16414@158`
- Classification: **non_equivalent**
- Justification: Corrected exact span: the mutant is line 158 `stack.pop();` -> `;`, not the sample line 159 `state.set(id, 2);`. The DFS stack is never unwound, so completed sibling branches remain and are included in stack.slice(start) when a later back-edge is found. Acyclic nodes are reported as SUPERSEDES_CYCLE members and their summaries become needs-review. The two-node cycle test has no completed sibling branch.
- Reproduction: Claims A supersedes B and C, C supersedes A (B is acyclic): baseline cycle claims [A,C]; mutant [A,B,C].

## claim-doctor src/core/claim-doctor.ts:332 — StringLiteral

- Key: `11e8fd1741c6bf20@332`
- Classification: **non_equivalent**
- Justification: Corrected exact span: the mutant is line 332 `count("pending")` -> `count("")`, not the sample line 333 `diagnostics: allDiagnostics.length`. No report has summary '', so counts.pending is always 0 even when claims have summary 'pending'; the CLI counts table is wrong. Tests assert counts.fresh only.
- Reproduction: Fresh claim with owner:'agent': baseline counts.pending 1; mutant 0 (claim summary remains 'pending').

## claim-doctor src/core/claim-doctor.ts:151 — ConditionalExpression

- Key: `c153ee14b659b7a4@151`
- Classification: **non_equivalent**
- Justification: Corrected exact span: the mutant is line 151 condition `state.get(target) === 1` -> `true`, not the sample line 152 `const start = stack.indexOf(target);` (which contains no conditional expression). Any target present in byId is treated as a back-edge: recursion is skipped for unvisited targets and edges to already-finished nodes are reported as cycles. This creates false SUPERSEDES_CYCLE diagnostics on a simple acyclic chain and can miss real cycle members. Tests only assert that some cycle diagnostic exists for A<->B.
- Reproduction: Acyclic claims A and B, with B supersedes A: baseline has no SUPERSEDES_CYCLE; mutant reports B as a cycle and B's summary becomes needs-review.

## claim-doctor src/core/claim-doctor.ts:248 — BlockStatement

- Key: `6d09c6c29f3031a2@248`
- Classification: **non_equivalent**
- Justification: Exact-span check: line 248 block after `else if (source.status === "ambiguous")` -> `{}`; sample line 249 is the first push statement inside the emptied block. Ambiguous sources no longer produce a SOURCE_AMBIGUOUS warning. The claim-level source state and summary still say ambiguous/needs-review, but the diagnostic list loses the explanation. The ambiguous-source test asserts only source and summary.
- Reproduction: Claim whose source exists but has no hash: baseline diagnostics include CALIBRATION_STALE and SOURCE_AMBIGUOUS; mutant has only CALIBRATION_STALE. With calibration removed, the mutant has no diagnostic at all while the source remains ambiguous.

## claim-doctor src/core/claim-doctor.ts:314 — ArrowFunction

- Key: `be5a1a4056ede0bd@314`
- Classification: **indeterminate**
- Justification: Exact-span check: the replaced span starts line 314 at the sort callback `(a, b) => ...` and becomes `() => undefined`; sample line 315 is the template line inside that callback. The only change is ordering of report.diagnostics: the comparator always returns undefined (treated as 0 by Array.sort), so diagnostics stay in insertion order instead of claim_id/code/message order. Counts and contents are unchanged. The doctor suite asserts claim state and diagnostic presence with .some() and never asserts order; diagnostic ordering is CLI presentation, not a property this unit suite is meant to guarantee.
- Reproduction: Claims A (owner agent, APPROVAL_PENDING) and B (supersedes MISSING): baseline order [A:APPROVAL_PENDING, B:SUPERSEDES_TARGET_MISSING]; mutant order [B:SUPERSEDES_TARGET_MISSING, A:APPROVAL_PENDING].
- Validation note: Disabling the diagnostic sort changes CLI presentation order. The unit suite does not assert order, and the product contract does not state whether deterministic ordering is guaranteed. Treat as indeterminate, not out of scope.

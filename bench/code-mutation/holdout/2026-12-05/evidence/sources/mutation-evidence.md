# Mutation evidence — changed lines

- Base: `4b825dc642cb6eb9a060e54bf8d69288fbee4904`
- Head: `befbccd5808ec28e487a06a51bc79efad1172585`
- Source: `src/core/sources.ts`
- Tests: `tests/sources.test.ts`
- Selection: manual; executed 1 file(s), covering 1; 0/3 tests did not cover a mutant
- Changed ranges: `1-78`
- Runner: Vitest, per-test coverage
- Tool: StrykerJS 10.1.1
- Execution: **incomplete**
- Adjudication: **unresolved**
- Verdict: **fail** (MUTATION_SURVIVED)

Totals: 42 mutants, 29 killed, 11 survived, 2 no coverage, 0 timeout, 0 error.

## Survivors

- line 24:19 — StringLiteral → ```` — **unresolved** — fingerprint `5d329d1de5eae141`
- line 24:51 — LogicalOperator → `conflict.path && ""` — **unresolved** — fingerprint `2a6d7f355ea7b481`
- line 25:11 — ConditionalExpression → `false` — **unresolved** — fingerprint `c778b1f2df5d5262`
- line 26:7 — CallExpression → `;` — **unresolved** — fingerprint `de4f2b767ccc9f4e`
- line 30:15 — LogicalOperator → `conflict.path && ""` — **unresolved** — fingerprint `802705c4e8d31745`
- line 36:11 — ConditionalExpression → `false` — **unresolved** — fingerprint `e33f04dd2b2e5a7a`
- line 39:19 — StringLiteral → ```` — **unresolved** — fingerprint `a218668d37e985be`
- line 40:11 — ConditionalExpression → `false` — **unresolved** — fingerprint `c778b1f2df5d5262`
- line 41:7 — CallExpression → `;` — **unresolved** — fingerprint `de4f2b767ccc9f4e`
- line 63:16 — StringLiteral → ```` — **unresolved** — fingerprint `dd940fb63706b7b8`
- line 73:16 — StringLiteral → ```` — **unresolved** — fingerprint `57014d2dcada9a29`

## No coverage

- line 24:68 — StringLiteral — **unresolved** — fingerprint `3d23839d84e5b548`
- line 30:32 — StringLiteral — **unresolved** — fingerprint `1a89a6a971f35d43`

## Adjudication

Use `equivalent` only when a reviewer determines the mutation does not change relevant behavior. Use `waived` only when an owner explicitly accepts the risk; include `owner` and preferably `expires`. `accepted` is intentionally unsupported. Survivors remain in this report even after adjudication.


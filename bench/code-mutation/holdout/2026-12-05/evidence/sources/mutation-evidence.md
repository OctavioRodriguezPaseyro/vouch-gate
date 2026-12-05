# Mutation evidence — changed lines

- Base: `4b825dc642cb6eb9a060e54bf8d69288fbee4904`
- Head: `f2a0c8571a01d3d223f8d9ebbef09eba4045d8e8`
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

- line 25:20 — StringLiteral → ```` — **unresolved** — fingerprint `3bdfffaef40e9378`
- line 25:52 — LogicalOperator → `conflict.path && ""` — **unresolved** — fingerprint `a65b1d3f83637f8a`
- line 26:12 — ConditionalExpression → `false` — **unresolved** — fingerprint `1da9e95b44a38e4d`
- line 27:8 — CallExpression → `;` — **unresolved** — fingerprint `b11f07bb6ee0f53b`
- line 31:16 — LogicalOperator → `conflict.path && ""` — **unresolved** — fingerprint `1310c3b39bf2b04e`
- line 37:12 — ConditionalExpression → `false` — **unresolved** — fingerprint `30a6b445a3fb75f0`
- line 40:20 — StringLiteral → ```` — **unresolved** — fingerprint `3bdfffaef40e9378`
- line 41:12 — ConditionalExpression → `false` — **unresolved** — fingerprint `1da9e95b44a38e4d`
- line 42:8 — CallExpression → `;` — **unresolved** — fingerprint `8269ccf193e85e67`
- line 64:17 — StringLiteral → ```` — **unresolved** — fingerprint `71a58de89b34a603`
- line 74:17 — StringLiteral → ```` — **unresolved** — fingerprint `71a58de89b34a603`

## No coverage

- line 25:69 — StringLiteral — **unresolved** — fingerprint `99c79c8a8b9b3e96`
- line 31:33 — StringLiteral — **unresolved** — fingerprint `a0a0e1a36e2afb59`

## Adjudication

Use `equivalent` only when a reviewer determines the mutation does not change relevant behavior. Use `waived` only when an owner explicitly accepts the risk; include `owner` and preferably `expires`. `accepted` is intentionally unsupported. Survivors remain in this report even after adjudication.


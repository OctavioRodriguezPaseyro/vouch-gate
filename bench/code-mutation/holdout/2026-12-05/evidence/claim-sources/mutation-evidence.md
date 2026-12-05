# Mutation evidence — changed lines

- Base: `4b825dc642cb6eb9a060e54bf8d69288fbee4904`
- Head: `befbccd5808ec28e487a06a51bc79efad1172585`
- Source: `src/core/claim-sources.ts`
- Tests: `tests/claim-sources.test.ts`
- Selection: manual; executed 1 file(s), covering 1; 0/5 tests did not cover a mutant
- Changed ranges: `1-115`
- Runner: Vitest, per-test coverage
- Tool: StrykerJS 10.1.1
- Execution: **complete**
- Adjudication: **unresolved**
- Verdict: **fail** (MUTATION_SURVIVED)

Totals: 62 mutants, 52 killed, 10 survived, 0 no coverage, 0 timeout, 0 error.

## Survivors

- line 28:72 — StringLiteral → `"Stryker was here!"` — **unresolved** — fingerprint `d56f510845e4815a`
- line 29:5 — StringLiteral → `""` — **unresolved** — fingerprint `6550a5e50e2dfddb`
- line 60:16 — StringLiteral → ```` — **unresolved** — fingerprint `586a67467aa8f270`
- line 90:21 — MethodExpression → `[...byKey.values()]` — **unresolved** — fingerprint `a622a47c03d9e151`
- line 91:19 — ConditionalExpression → `true` — **unresolved** — fingerprint `e8db11cd104b6544`
- line 96:18 — StringLiteral → ```` — **unresolved** — fingerprint `7d998894d8fa9fa9`
- line 109:19 — MethodExpression → `[...byKey.values()]` — **unresolved** — fingerprint `d82ad58be68afb1e`
- line 109:44 — ArrowFunction → `() => undefined` — **unresolved** — fingerprint `b72ae9967d7c8254`
- line 112:3 — MethodExpression → `conflicts` — **unresolved** — fingerprint `6eb2201345eb7341`
- line 112:18 — ArrowFunction → `() => undefined` — **unresolved** — fingerprint `8a38a179f1f697b5`

## Adjudication

Use `equivalent` only when a reviewer determines the mutation does not change relevant behavior. Use `waived` only when an owner explicitly accepts the risk; include `owner` and preferably `expires`. `accepted` is intentionally unsupported. Survivors remain in this report even after adjudication.


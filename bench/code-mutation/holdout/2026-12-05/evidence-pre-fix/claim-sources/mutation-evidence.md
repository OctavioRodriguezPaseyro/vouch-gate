# Mutation evidence — changed lines

- Base: `4b825dc642cb6eb9a060e54bf8d69288fbee4904`
- Head: `f2a0c8571a01d3d223f8d9ebbef09eba4045d8e8`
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

- line 30:6 — StringLiteral → `""` — **unresolved** — fingerprint `f329db1d77de98f3`
- line 29:73 — StringLiteral → `"Stryker was here!"` — **unresolved** — fingerprint `4401150696d80297`
- line 61:17 — StringLiteral → ```` — **unresolved** — fingerprint `bb5fb5d607c78a84`
- line 91:22 — MethodExpression → `[...byKey.values()]` — **unresolved** — fingerprint `1146671a0c4bfe28`
- line 92:20 — ConditionalExpression → `true` — **unresolved** — fingerprint `00a07c8bd84dea87`
- line 97:19 — StringLiteral → ```` — **unresolved** — fingerprint `51f63df84dbadffe`
- line 110:20 — MethodExpression → `[...byKey.values()]` — **unresolved** — fingerprint `fed4420c32198c84`
- line 113:19 — ArrowFunction → `() => undefined` — **unresolved** — fingerprint `757ccb6197adafb6`
- line 110:45 — ArrowFunction → `() => undefined` — **unresolved** — fingerprint `7093441a7a773219`
- line 113:4 — MethodExpression → `conflicts` — **unresolved** — fingerprint `44f850a534390775`

## Adjudication

Use `equivalent` only when a reviewer determines the mutation does not change relevant behavior. Use `waived` only when an owner explicitly accepts the risk; include `owner` and preferably `expires`. `accepted` is intentionally unsupported. Survivors remain in this report even after adjudication.


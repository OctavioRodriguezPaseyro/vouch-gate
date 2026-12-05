# Mutation evidence — changed lines

- Base: `5736be9`
- Head: `79f13167a33277d944e1aa776df2b9b5f1e21315`
- Source: `src/core/glob.ts`
- Tests: `tests/glob.test.ts`
- Selection: manual; executed 1 file(s), covering 1; 0/8 tests did not cover a mutant
- Changed ranges: `1-30`
- Runner: Vitest, per-test coverage
- Tool: StrykerJS 10.1.1
- Execution: **complete**
- Adjudication: **resolved**
- Verdict: **pass** (OK)

Totals: 16 mutants, 12 killed, 4 survived, 0 no coverage, 0 timeout, 0 error.

## Survivors

- line 10:49 — MethodExpression → `segment` — adjudicated: waived (prototype risk acceptance demo; not a real owner decision) — fingerprint `5b3080584d5c1d23`
- line 28:56 — BlockStatement → `{}` — adjudicated: waived (prototype risk acceptance demo; not a real owner decision) — fingerprint `9c9a8d89dd803d88`
- line 29:15 — StringLiteral → `""` — adjudicated: waived (prototype risk acceptance demo; not a real owner decision) — fingerprint `2a8333b8e8eb17a7`
- line 3:20 — StringLiteral → `""` — adjudicated: waived (prototype risk acceptance demo; not a real owner decision) — fingerprint `9e57227d4a296e05`

## Adjudication

Use `equivalent` only when a reviewer determines the mutation does not change relevant behavior. Use `waived` only when an owner explicitly accepts the risk; include `owner` and preferably `expires`. `accepted` is intentionally unsupported. Survivors remain in this report even after adjudication.


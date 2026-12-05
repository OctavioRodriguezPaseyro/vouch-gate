# Mutation evidence — changed lines

- Base: `5736be9`
- Head: `def04f0d646770c5f47a2081e9c5825f7c65c5c1`
- Source: `src/core/glob.ts`
- Tests: `tests/glob.test.ts`
- Changed ranges: `1-30`
- Runner: Vitest, per-test coverage
- Tool: StrykerJS 10.1.1
- Execution: **complete**
- Adjudication: **resolved**
- Verdict: **pass** (OK)

Totals: 16 mutants, 12 killed, 4 survived, 0 no coverage, 0 timeout, 0 error.

## Survivors

- line 11:50 — MethodExpression → `segment` — adjudicated: waived (prototype risk acceptance demo; not a real owner decision) — fingerprint `3a85731a506ce045`
- line 29:57 — BlockStatement → `{}` — adjudicated: waived (prototype risk acceptance demo; not a real owner decision) — fingerprint `10bdce0e44baffe0`
- line 30:16 — StringLiteral → `""` — adjudicated: waived (prototype risk acceptance demo; not a real owner decision) — fingerprint `33f7705a05f6d856`
- line 4:21 — StringLiteral → `""` — adjudicated: waived (prototype risk acceptance demo; not a real owner decision) — fingerprint `93416b34216df6b4`

## Adjudication

Use `equivalent` only when a reviewer determines the mutation does not change relevant behavior. Use `waived` only when an owner explicitly accepts the risk; include `owner` and preferably `expires`. `accepted` is intentionally unsupported. Survivors remain in this report even after adjudication.


# Mutation evidence — changed lines

- Base: `a7b94e6`
- Head: `5ec83b29c455431edecc1a524be54905ac79181b`
- Source: `src/utils.ts`
- Tests: `test/base.test.ts`
- Changed ranges: `331-334`
- Runner: Vitest, per-test coverage
- Tool: StrykerJS 10.1.1
- Execution: **complete**
- Adjudication: **unresolved**
- Verdict: **fail** (MUTATION_SURVIVED)

Totals: 5 mutants, 4 killed, 1 survived, 0 no coverage, 0 timeout, 0 error.

## Survivors

- line 334:54 — Regex → `/\/+/` — **unresolved** — fingerprint `4855474010d5335e`

## Adjudication

Use `equivalent` only when a reviewer determines the mutation does not change relevant behavior. Use `waived` only when an owner explicitly accepts the risk; include `owner` and preferably `expires`. `accepted` is intentionally unsupported. Survivors remain in this report even after adjudication.


# Mutation evidence — changed lines

- Base: `4b825dc642cb6eb9a060e54bf8d69288fbee4904`
- Head: `8a8c0ef9ac6b2bde1791b7356d06cb7e7d95dd70`
- Source: `src/core/bundle.ts`
- Tests: `tests/bundle.test.ts`
- Selection: manual; executed 1 file(s), covering 1; 0/15 tests did not cover a mutant
- Changed ranges: `1-157`
- Runner: Vitest, per-test coverage
- Tool: StrykerJS 10.1.1
- Execution: **complete**
- Adjudication: **unresolved**
- Verdict: **fail** (MUTATION_SURVIVED)

Totals: 78 mutants, 76 killed, 2 survived, 0 no coverage, 0 timeout, 0 error.

## Survivors

- line 46:16 — StringLiteral → `"Stryker was here!"` — **unresolved** — fingerprint `47544fd921f9b5ba`
- line 98:41 — StringLiteral → `""` — **unresolved** — fingerprint `5ac64d8dcba56957`

## Adjudication

Use `equivalent` only when a reviewer determines the mutation does not change relevant behavior. Use `waived` only when an owner explicitly accepts the risk; include `owner` and preferably `expires`. `accepted` is intentionally unsupported. Survivors remain in this report even after adjudication.


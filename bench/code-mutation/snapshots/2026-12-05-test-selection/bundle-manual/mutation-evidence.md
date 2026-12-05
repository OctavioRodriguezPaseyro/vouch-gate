# Mutation evidence — changed lines

- Base: `4b825dc642cb6eb9a060e54bf8d69288fbee4904`
- Head: `ca19c34a306877d44a6b5540e37b3691a0dfdee3`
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

- line 47:17 — StringLiteral → `"Stryker was here!"` — **unresolved** — fingerprint `199562303527c40f`
- line 99:42 — StringLiteral → `""` — **unresolved** — fingerprint `eab54bf120257bb0`

## Adjudication

Use `equivalent` only when a reviewer determines the mutation does not change relevant behavior. Use `waived` only when an owner explicitly accepts the risk; include `owner` and preferably `expires`. `accepted` is intentionally unsupported. Survivors remain in this report even after adjudication.


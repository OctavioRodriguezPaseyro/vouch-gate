# Mutation evidence — changed lines

- Base: `91f8cf73bebddae8f7ebcac82e47c9bcba9805e2`
- Head: `dbeb1ea0004c977c30d29b531088d60f91dfbec0`
- Source: `src/array.ts`
- Tests: `auto`
- Selection: auto; executed 3 file(s), covering 1; 11/14 tests did not cover a mutant
- Changed ranges: `151-161`
- Runner: Vitest, per-test coverage
- Tool: StrykerJS 10.1.1
- Execution: **incomplete**
- Adjudication: **unresolved**
- Verdict: **fail** (MUTATION_SURVIVED)

Totals: 18 mutants, 13 killed, 1 survived, 0 no coverage, 4 timeout, 0 error.

## Survivors

- id 5 — line 155:7 — EqualityOperator → `step >= 0` — **unresolved** — fingerprint `6a50b850af13ab53d5ce41b44843da966812b1b58836ab0391b547f794590364`

## Timeouts

- id 11 — line 156:47 — AssignmentOperator — **unresolved** — fingerprint `b08cc76c0acac6254b9182e77efc74d11995b17ce47d181f52965f2e0f47dcd0`
- id 10 — line 156:31 — EqualityOperator — **unresolved** — fingerprint `78c4440c9d1686949c30d8a1e31f2f12738b399bca5b5d7deeb3159519030f6e`
- id 15 — line 160:31 — EqualityOperator — **unresolved** — fingerprint `be8e4368ac6d461c15e48a442a9cae2999631a4a79b65371e02f73e85be8330a`
- id 16 — line 160:47 — AssignmentOperator — **unresolved** — fingerprint `50302af049db5284922093c3b76157b5422e1e4bc67932c7f68ef2b420339c3c`

## Adjudication

Use `equivalent` only when a reviewer determines the mutation does not change relevant behavior. Use `waived` only when an owner explicitly accepts the risk; include `owner` and preferably `expires`. `accepted` is intentionally unsupported. Survivors remain in this report even after adjudication.


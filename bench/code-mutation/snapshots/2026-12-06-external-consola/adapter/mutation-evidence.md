# Mutation evidence — changed lines

- Base: `c47faac1738b7383971c6c20b5a34ffa15e7cc3b`
- Head: `f41af52c40b95634e1b84ffa013b1f57fc385ab2`
- Source: `src/utils/error.ts`
- Tests: `auto`
- Selection: auto; executed 1 file(s), covering 1; 3/5 tests did not cover a mutant
- Changed ranges: `3-4`, `12-26`, `28-29`
- Runner: Vitest, per-test coverage
- Tool: StrykerJS 10.1.1
- Execution: **incomplete**
- Adjudication: **unresolved**
- Verdict: **fail** (MUTATION_SURVIVED)

Totals: 37 mutants, 15 killed, 18 survived, 2 no coverage, 2 timeout, 0 error.

## Survivors

- line 16:7 — ConditionalExpression → `true` — **unresolved** — fingerprint `986b47c2c7f4abe3`
- line 16:7 — ConditionalExpression → `false` — **unresolved** — fingerprint `6289f544e3cb4014`
- line 16:7 — ConditionalExpression → `true` — **unresolved** — fingerprint `986b47c2c7f4abe3`
- line 16:7 — EqualityOperator → `rawLines.length <= 0` — **unresolved** — fingerprint `6f9851eaf490d2ec`
- line 16:7 — EqualityOperator → `rawLines.length >= 0` — **unresolved** — fingerprint `8057776067fc6872`
- line 16:7 — LogicalOperator → `rawLines.length > 0 || !STACK_FRAME_RE.test(rawLines[0] ?? "")` — **unresolved** — fingerprint `6985e99fb07ca843`
- line 16:30 — BooleanLiteral → `STACK_FRAME_RE.test(rawLines[0] ?? "")` — **unresolved** — fingerprint `eafceb229a412f98`
- line 16:51 — LogicalOperator → `rawLines[0] && ""` — **unresolved** — fingerprint `8fc3225ff9f85a87`
- line 16:71 — BlockStatement → `{}` — **unresolved** — fingerprint `0247c6c0f7691fe6`
- line 19:7 — ConditionalExpression → `true` — **unresolved** — fingerprint `814674d6c00a153b`
- line 19:7 — LogicalOperator → `headerLines < messageLines.length || headerLines < rawLines.length` — **unresolved** — fingerprint `8c91b37c5d13481d`
- line 19:7 — ConditionalExpression → `true` — **unresolved** — fingerprint `814674d6c00a153b`
- line 19:7 — EqualityOperator → `headerLines <= messageLines.length` — **unresolved** — fingerprint `6217af13c39605b1`
- line 20:7 — ConditionalExpression → `true` — **unresolved** — fingerprint `ab7151466ec5854f`
- line 20:7 — EqualityOperator → `headerLines <= rawLines.length` — **unresolved** — fingerprint `3176e4e972f62267`
- line 28:17 — MethodExpression → `rawLines` — **unresolved** — fingerprint `325b292eb481a68a`
- line 3:24 — Regex → `/\s*at\s+/` — **unresolved** — fingerprint `89175f22f22cdebe`
- line 3:24 — Regex → `/^\s*at\s/` — **unresolved** — fingerprint `1e6f894dfce10d8b`

## No coverage

- line 16:66 — StringLiteral — **unresolved** — fingerprint `37bafdd1e6c1757c`
- line 22:55 — StringLiteral — **unresolved** — fingerprint `69796971e8184b93`

## Timeouts

- line 23:7 — BlockStatement — **unresolved** — fingerprint `e14cc9365a662e82`
- line 24:7 — UpdateOperator — **unresolved** — fingerprint `6ef74faa7c4624bf`

## Adjudication

Use `equivalent` only when a reviewer determines the mutation does not change relevant behavior. Use `waived` only when an owner explicitly accepts the risk; include `owner` and preferably `expires`. `accepted` is intentionally unsupported. Survivors remain in this report even after adjudication.


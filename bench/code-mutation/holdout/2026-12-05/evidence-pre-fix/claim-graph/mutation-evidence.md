# Mutation evidence — changed lines

- Base: `4b825dc642cb6eb9a060e54bf8d69288fbee4904`
- Head: `f2a0c8571a01d3d223f8d9ebbef09eba4045d8e8`
- Source: `src/core/claim-graph.ts`
- Tests: `tests/claim-graph.test.ts`
- Selection: manual; executed 1 file(s), covering 1; 0/4 tests did not cover a mutant
- Changed ranges: `1-205`
- Runner: Vitest, per-test coverage
- Tool: StrykerJS 10.1.1
- Execution: **incomplete**
- Adjudication: **unresolved**
- Verdict: **fail** (MUTATION_SURVIVED)

Totals: 118 mutants, 62 killed, 19 survived, 37 no coverage, 0 timeout, 0 error.

## Survivors

- line 43:8 — ConditionalExpression → `true` — **unresolved** — fingerprint `c717733f137e6f4f`
- line 47:8 — ConditionalExpression → `true` — **unresolved** — fingerprint `c717733f137e6f4f`
- line 47:8 — ConditionalExpression → `false` — **unresolved** — fingerprint `5fac740a199f44f6`
- line 47:8 — LogicalOperator → `existing.missing || !node.missing` — **unresolved** — fingerprint `9eef0509eef36560`
- line 58:8 — ConditionalExpression → `true` — **unresolved** — fingerprint `fdf5e906f3110bed`
- line 67:12 — StringLiteral → `""` — **unresolved** — fingerprint `156f4e6f5c8eefa8`
- line 68:13 — StringLiteral → ```` — **unresolved** — fingerprint `6440eb46cf738d6d`
- line 77:12 — StringLiteral → `""` — **unresolved** — fingerprint `9d2f771391364857`
- line 87:32 — BlockStatement → `{}` — **unresolved** — fingerprint `28857c089dbb5ef4`
- line 88:21 — ObjectLiteral → `{}` — **unresolved** — fingerprint `569b67f7cd8240c0`
- line 90:14 — StringLiteral → `""` — **unresolved** — fingerprint `05d0f117b5380247`
- line 102:8 — CallExpression → `;` — **unresolved** — fingerprint `9697a7e6005cb87e`
- line 114:14 — StringLiteral → `""` — **unresolved** — fingerprint `d42148a27381175d`
- line 127:8 — CallExpression → `;` — **unresolved** — fingerprint `9697a7e6005cb87e`
- line 137:10 — CallExpression → `;` — **unresolved** — fingerprint `9697a7e6005cb87e`
- line 147:47 — ArrayDeclaration → `["Stryker was here"]` — **unresolved** — fingerprint `8254b56cc4aa4ab3`
- line 154:20 — MethodExpression → `claims.every(item => item.id === target)` — **unresolved** — fingerprint `f54aea65a20a46fa`
- line 154:32 — ArrowFunction → `() => undefined` — **unresolved** — fingerprint `e04759f918663384`
- line 154:42 — ConditionalExpression → `false` — **unresolved** — fingerprint `8df293adba035c19`

## No coverage

- line 47:28 — BooleanLiteral — **unresolved** — fingerprint `94a43ff03454806f`
- line 47:43 — BlockStatement — **unresolved** — fingerprint `a27e9d288b979d1e`
- line 48:6 — CallExpression — **unresolved** — fingerprint `66dad15b170c83ab`
- line 58:22 — ConditionalExpression — **unresolved** — fingerprint `8e91a6608d1153e0`
- line 58:22 — LogicalOperator — **unresolved** — fingerprint `27fa7f7da3bbd946`
- line 58:22 — BooleanLiteral — **unresolved** — fingerprint `d2ddff4e507483d3`
- line 177:65 — BlockStatement — **unresolved** — fingerprint `ddb34af0b2950557`
- line 178:18 — ArrayDeclaration — **unresolved** — fingerprint `160775b053079f04`
- line 178:19 — StringLiteral — **unresolved** — fingerprint `084f1cbddabc0274`
- line 178:39 — StringLiteral — **unresolved** — fingerprint `084f1cbddabc0274`
- line 179:36 — BlockStatement — **unresolved** — fingerprint `0be5c2d83f78cc7b`
- line 181:8 — ConditionalExpression — **unresolved** — fingerprint `b1d3fbb33174ccb4`
- line 181:8 — ConditionalExpression — **unresolved** — fingerprint `1085538eabffc141`
- line 181:8 — EqualityOperator — **unresolved** — fingerprint `9c6f84c171201c35`
- line 181:22 — StringLiteral — **unresolved** — fingerprint `0c42c6ed78e15e06`
- line 182:12 — StringLiteral — **unresolved** — fingerprint `42fd49867caa8ff3`
- line 183:12 — ConditionalExpression — **unresolved** — fingerprint `2e50713a4999be8d`
- line 183:12 — ConditionalExpression — **unresolved** — fingerprint `f30ae04729f28cba`
- line 183:12 — EqualityOperator — **unresolved** — fingerprint `5550a817ca72295f`
- line 183:26 — StringLiteral — **unresolved** — fingerprint `25964362121a6aec`
- line 184:14 — StringLiteral — **unresolved** — fingerprint `fa4d0b3aeccd99eb`
- line 185:14 — ConditionalExpression — **unresolved** — fingerprint `33d544635f98bda9`
- line 185:14 — ConditionalExpression — **unresolved** — fingerprint `deb07850de45012f`
- line 185:14 — EqualityOperator — **unresolved** — fingerprint `38c62ae2845fde9d`
- line 185:28 — StringLiteral — **unresolved** — fingerprint `c48b211a9cd965ab`
- line 186:16 — StringLiteral — **unresolved** — fingerprint `02097626a7053c5f`
- line 187:16 — StringLiteral — **unresolved** — fingerprint `8eb45d23eb6c5243`
- line 189:8 — StringLiteral — **unresolved** — fingerprint `99fc8fff58641565`
- line 192:36 — BlockStatement — **unresolved** — fingerprint `002d7c6e602fc12f`
- line 194:8 — StringLiteral — **unresolved** — fingerprint `99fc8fff58641565`
- line 197:15 — StringLiteral — **unresolved** — fingerprint `3cf6daf5987d0230`
- line 198:11 — StringLiteral — **unresolved** — fingerprint `0779b1ec8e2fad34`
- line 198:25 — StringLiteral — **unresolved** — fingerprint `4d1983ed302ac1b4`
- line 201:44 — BlockStatement — **unresolved** — fingerprint `f4d15e5c8f6df724`
- line 203:22 — StringLiteral — **unresolved** — fingerprint `9c6da5e21391f9da`
- line 204:21 — StringLiteral — **unresolved** — fingerprint `f67467f8e083b8ea`
- line 205:22 — StringLiteral — **unresolved** — fingerprint `4d1983ed302ac1b4`

## Adjudication

Use `equivalent` only when a reviewer determines the mutation does not change relevant behavior. Use `waived` only when an owner explicitly accepts the risk; include `owner` and preferably `expires`. `accepted` is intentionally unsupported. Survivors remain in this report even after adjudication.


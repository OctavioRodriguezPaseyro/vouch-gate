# Mutation evidence — changed lines

- Base: `4b825dc642cb6eb9a060e54bf8d69288fbee4904`
- Head: `befbccd5808ec28e487a06a51bc79efad1172585`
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

- line 42:7 — ConditionalExpression → `true` — **unresolved** — fingerprint `b32ed68f36544090`
- line 46:7 — ConditionalExpression → `true` — **unresolved** — fingerprint `79ce933b81f5a3b9`
- line 46:7 — ConditionalExpression → `false` — **unresolved** — fingerprint `9da330d54c4ba4bb`
- line 46:7 — LogicalOperator → `existing.missing || !node.missing` — **unresolved** — fingerprint `d41b50696e569f20`
- line 57:7 — ConditionalExpression → `true` — **unresolved** — fingerprint `2abf55e87b16021b`
- line 66:11 — StringLiteral → `""` — **unresolved** — fingerprint `814d1133411f8ce1`
- line 67:12 — StringLiteral → ```` — **unresolved** — fingerprint `6ddd0d8e48227caf`
- line 76:11 — StringLiteral → `""` — **unresolved** — fingerprint `f51934a68296f44d`
- line 86:31 — BlockStatement → `{}` — **unresolved** — fingerprint `b78413578c1a1daa`
- line 87:20 — ObjectLiteral → `{}` — **unresolved** — fingerprint `3fb2a1bc218584f2`
- line 89:13 — StringLiteral → `""` — **unresolved** — fingerprint `599b49f0a88457a8`
- line 101:7 — CallExpression → `;` — **unresolved** — fingerprint `77f550f3278ca7a8`
- line 113:13 — StringLiteral → `""` — **unresolved** — fingerprint `aefbed5a76e9744c`
- line 126:7 — CallExpression → `;` — **unresolved** — fingerprint `8d7881683e2623d7`
- line 136:9 — CallExpression → `;` — **unresolved** — fingerprint `3c9a2e2c118251cd`
- line 146:46 — ArrayDeclaration → `["Stryker was here"]` — **unresolved** — fingerprint `d457fd4aca2db263`
- line 153:19 — MethodExpression → `claims.every(item => item.id === target)` — **unresolved** — fingerprint `1ce15da2231a5f80`
- line 153:31 — ArrowFunction → `() => undefined` — **unresolved** — fingerprint `284649389d1b6d94`
- line 153:41 — ConditionalExpression → `false` — **unresolved** — fingerprint `760aa9d840feab4b`

## No coverage

- line 46:27 — BooleanLiteral — **unresolved** — fingerprint `221d8054e20dfda4`
- line 46:42 — BlockStatement — **unresolved** — fingerprint `1c36437dc12d141e`
- line 47:5 — CallExpression — **unresolved** — fingerprint `e7b934997aefe72d`
- line 57:21 — ConditionalExpression — **unresolved** — fingerprint `2efe7c6902bbee5a`
- line 57:21 — LogicalOperator — **unresolved** — fingerprint `a3609779e682f9b4`
- line 57:21 — BooleanLiteral — **unresolved** — fingerprint `dd0bd1b1ba75b533`
- line 176:64 — BlockStatement — **unresolved** — fingerprint `0a6fa4aa56183174`
- line 177:17 — ArrayDeclaration — **unresolved** — fingerprint `398e8aab318b1e82`
- line 177:18 — StringLiteral — **unresolved** — fingerprint `0e433b79e40f11a5`
- line 177:38 — StringLiteral — **unresolved** — fingerprint `0e433b79e40f11a5`
- line 178:35 — BlockStatement — **unresolved** — fingerprint `76e18e5364a7a007`
- line 180:7 — ConditionalExpression — **unresolved** — fingerprint `8d8191205885eb51`
- line 180:7 — ConditionalExpression — **unresolved** — fingerprint `f9aede51f1bffcb1`
- line 180:7 — EqualityOperator — **unresolved** — fingerprint `fe5bb77c8625ead1`
- line 180:21 — StringLiteral — **unresolved** — fingerprint `ffa26db096b5c46c`
- line 181:11 — StringLiteral — **unresolved** — fingerprint `0c42c6ed78e15e06`
- line 182:11 — ConditionalExpression — **unresolved** — fingerprint `1ce0a6c6c542451f`
- line 182:11 — ConditionalExpression — **unresolved** — fingerprint `c6c12fd81d2568f8`
- line 182:11 — EqualityOperator — **unresolved** — fingerprint `ab2a0b01c8814c3e`
- line 182:25 — StringLiteral — **unresolved** — fingerprint `42fd49867caa8ff3`
- line 183:13 — StringLiteral — **unresolved** — fingerprint `25964362121a6aec`
- line 184:13 — ConditionalExpression — **unresolved** — fingerprint `58a91c805da708e2`
- line 184:13 — ConditionalExpression — **unresolved** — fingerprint `c6b74f78b6d4a43d`
- line 184:13 — EqualityOperator — **unresolved** — fingerprint `c82ba89881e8ccdc`
- line 184:27 — StringLiteral — **unresolved** — fingerprint `fa4d0b3aeccd99eb`
- line 185:15 — StringLiteral — **unresolved** — fingerprint `c48b211a9cd965ab`
- line 186:15 — StringLiteral — **unresolved** — fingerprint `02097626a7053c5f`
- line 188:7 — StringLiteral — **unresolved** — fingerprint `4710938498e973dc`
- line 191:35 — BlockStatement — **unresolved** — fingerprint `d4e72bcbb410c2b7`
- line 193:7 — StringLiteral — **unresolved** — fingerprint `adb629345def605a`
- line 196:14 — StringLiteral — **unresolved** — fingerprint `01a5eff03569110b`
- line 197:10 — StringLiteral — **unresolved** — fingerprint `3882c7fa816890a7`
- line 197:24 — StringLiteral — **unresolved** — fingerprint `3cf6daf5987d0230`
- line 200:43 — BlockStatement — **unresolved** — fingerprint `b0d73746db8c5f8c`
- line 202:21 — StringLiteral — **unresolved** — fingerprint `0e3af375027613ac`
- line 203:20 — StringLiteral — **unresolved** — fingerprint `9c6da5e21391f9da`
- line 204:21 — StringLiteral — **unresolved** — fingerprint `f67467f8e083b8ea`

## Adjudication

Use `equivalent` only when a reviewer determines the mutation does not change relevant behavior. Use `waived` only when an owner explicitly accepts the risk; include `owner` and preferably `expires`. `accepted` is intentionally unsupported. Survivors remain in this report even after adjudication.


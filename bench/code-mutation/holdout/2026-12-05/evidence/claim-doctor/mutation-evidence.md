# Mutation evidence — changed lines

- Base: `4b825dc642cb6eb9a060e54bf8d69288fbee4904`
- Head: `f2a0c8571a01d3d223f8d9ebbef09eba4045d8e8`
- Source: `src/core/claim-doctor.ts`
- Tests: `tests/claim-doctor.test.ts`
- Selection: manual; executed 1 file(s), covering 1; 0/9 tests did not cover a mutant
- Changed ranges: `1-336`
- Runner: Vitest, per-test coverage
- Tool: StrykerJS 10.1.1
- Execution: **incomplete**
- Adjudication: **unresolved**
- Verdict: **fail** (MUTATION_SURVIVED)

Totals: 282 mutants, 186 killed, 82 survived, 13 no coverage, 1 timeout, 0 error.

## Survivors

- line 79:36 — StringLiteral → `""` — **unresolved** — fingerprint `7f6344e6a9f6edc8`
- line 95:44 — ArrayDeclaration → `["Stryker was here"]` — **unresolved** — fingerprint `f52d51f2e48c7c87`
- line 97:23 — ObjectLiteral → `{}` — **unresolved** — fingerprint `c285558940e004b8`
- line 98:14 — StringLiteral → `""` — **unresolved** — fingerprint `81370d890733c05f`
- line 99:18 — StringLiteral → `""` — **unresolved** — fingerprint `a116796af258c086`
- line 100:17 — StringLiteral → ```` — **unresolved** — fingerprint `a293d73d5c35f8af`
- line 118:20 — StringLiteral → `""` — **unresolved** — fingerprint `2a9d79a4843c4395`
- line 119:19 — StringLiteral → ```` — **unresolved** — fingerprint `a293d73d5c35f8af`
- line 127:32 — ConditionalExpression → `false` — **unresolved** — fingerprint `f54e39facd1cf262`
- line 127:43 — StringLiteral → `""` — **unresolved** — fingerprint `d8e90acf47460c81`
- line 128:23 — ObjectLiteral → `{}` — **unresolved** — fingerprint `e5cafdeded290da2`
- line 129:14 — StringLiteral → `""` — **unresolved** — fingerprint `81370d890733c05f`
- line 130:18 — StringLiteral → `""` — **unresolved** — fingerprint `52d7e45b2585eaff`
- line 131:17 — StringLiteral → ```` — **unresolved** — fingerprint `a293d73d5c35f8af`
- line 143:28 — ArrayDeclaration → `["Stryker was here"]` — **unresolved** — fingerprint `fde24995b63a4223`
- line 150:27 — OptionalChaining → `claim.supersedes` — **unresolved** — fingerprint `c5fd24237c8b2d72`
- line 150:48 — ArrayDeclaration → `["Stryker was here"]` — **unresolved** — fingerprint `758def0568f3457d`
- line 151:12 — ConditionalExpression → `false` — **unresolved** — fingerprint `b9eafcb45a2f050f`
- line 152:12 — ConditionalExpression → `true` — **unresolved** — fingerprint `1022353c02b16c0d`
- line 152:12 — EqualityOperator → `state.get(target) !== 1` — **unresolved** — fingerprint `f64933658baebd56`
- line 154:31 — MethodExpression → `stack` — **unresolved** — fingerprint `7402b27bd7f0a13e`
- line 155:19 — ConditionalExpression → `true` — **unresolved** — fingerprint `4fa324d9c69f192e`
- line 155:19 — EqualityOperator → `(state.get(target) ?? 0) !== 0` — **unresolved** — fingerprint `8664a2b8afe930ff`
- line 155:20 — LogicalOperator → `state.get(target) && 0` — **unresolved** — fingerprint `261120a7e2626c83`
- line 159:6 — CallExpression → `;` — **unresolved** — fingerprint `134ac9a6111cfb4d`
- line 160:6 — CallExpression → `;` — **unresolved** — fingerprint `c0be9f6539c32aaf`
- line 164:10 — ConditionalExpression → `true` — **unresolved** — fingerprint `6aaa14abf3ddc533`
- line 173:25 — MethodExpression → `[...claims]` — **unresolved** — fingerprint `7376ea09cefd033c`
- line 173:42 — ArrowFunction → `() => undefined` — **unresolved** — fingerprint `e7c9cf60be0c7c7b`
- line 175:44 — ArrayDeclaration → `["Stryker was here"]` — **unresolved** — fingerprint `623c98821ef0f397`
- line 178:47 — ArrayDeclaration → `["Stryker was here"]` — **unresolved** — fingerprint `09957dbb47d01e9a`
- line 182:22 — StringLiteral → `""` — **unresolved** — fingerprint `05a2d35f734df457`
- line 183:21 — StringLiteral → ```` — **unresolved** — fingerprint `a293d73d5c35f8af`
- line 196:18 — StringLiteral → `""` — **unresolved** — fingerprint `731c9361ac882186`
- line 197:17 — StringLiteral → ```` — **unresolved** — fingerprint `234f0d81ad7142e4`
- line 204:51 — ArrayDeclaration → `["Stryker was here"]` — **unresolved** — fingerprint `623c98821ef0f397`
- line 206:10 — ConditionalExpression → `true` — **unresolved** — fingerprint `c64cdb97cfa4cb9a`
- line 209:20 — StringLiteral → `""` — **unresolved** — fingerprint `b66c6dbdac362855`
- line 210:19 — StringLiteral → ```` — **unresolved** — fingerprint `a293d73d5c35f8af`
- line 236:22 — StringLiteral → `""` — **unresolved** — fingerprint `441e2928d7230f29`
- line 237:21 — StringLiteral → ```` — **unresolved** — fingerprint `a293d73d5c35f8af`
- line 241:19 — ConditionalExpression → `true` — **unresolved** — fingerprint `c64cdb97cfa4cb9a`
- line 244:22 — StringLiteral → `""` — **unresolved** — fingerprint `f85432ec6a23656c`
- line 245:21 — StringLiteral → ```` — **unresolved** — fingerprint `a293d73d5c35f8af`
- line 249:19 — ConditionalExpression → `true` — **unresolved** — fingerprint `c64cdb97cfa4cb9a`
- line 249:19 — ConditionalExpression → `false` — **unresolved** — fingerprint `8ed7d1eb18e51343`
- line 249:19 — EqualityOperator → `source.status !== "ambiguous"` — **unresolved** — fingerprint `51fae949e7aa92de`
- line 249:37 — StringLiteral → `""` — **unresolved** — fingerprint `e43160ff832066ec`
- line 249:50 — BlockStatement → `{}` — **unresolved** — fingerprint `216f678941aab610`
- line 250:32 — ObjectLiteral → `{}` — **unresolved** — fingerprint `7098ed42a45a7179`
- line 251:18 — StringLiteral → `""` — **unresolved** — fingerprint `81370d890733c05f`
- line 252:22 — StringLiteral → `""` — **unresolved** — fingerprint `ef14616cf0d3038b`
- line 253:21 — StringLiteral → ```` — **unresolved** — fingerprint `a293d73d5c35f8af`
- line 268:8 — ConditionalExpression → `true` — **unresolved** — fingerprint `07fda111c1996513`
- line 269:10 — ConditionalExpression → `false` — **unresolved** — fingerprint `8ed7d1eb18e51343`
- line 269:10 — ConditionalExpression → `true` — **unresolved** — fingerprint `c64cdb97cfa4cb9a`
- line 269:10 — EqualityOperator → `approval !== "pending"` — **unresolved** — fingerprint `e965fd9aa35c355f`
- line 269:23 — StringLiteral → `""` — **unresolved** — fingerprint `e43160ff832066ec`
- line 281:17 — ConditionalExpression → `false` — **unresolved** — fingerprint `7ae1a79cf33a0b86`
- line 281:30 — StringLiteral → `""` — **unresolved** — fingerprint `3347f8f05bc4a9ca`
- line 286:8 — LogicalOperator → `(source === "changed" || source === "ambiguous") && calibration.health === "stale"` — **unresolved** — fingerprint `9f4b8dceca079ba4`
- line 286:8 — ConditionalExpression → `false` — **unresolved** — fingerprint `6cd34e7c115e98ef`
- line 286:8 — LogicalOperator → `source === "changed" && source === "ambiguous"` — **unresolved** — fingerprint `8b2fac65f41a14b7`
- line 286:8 — ConditionalExpression → `false` — **unresolved** — fingerprint `6cd34e7c115e98ef`
- line 286:19 — StringLiteral → `""` — **unresolved** — fingerprint `97a70d29ad5c3a03`
- line 287:8 — ConditionalExpression → `false` — **unresolved** — fingerprint `1d3085ade4134989`
- line 287:19 — StringLiteral → `""` — **unresolved** — fingerprint `5d425591dad60071`
- line 288:8 — ConditionalExpression → `false` — **unresolved** — fingerprint `40ace907ed9d4ca8`
- line 288:31 — StringLiteral → `""` — **unresolved** — fingerprint `8721b0c8f9508f31`
- line 290:8 — ConditionalExpression → `false` — **unresolved** — fingerprint `ccb0046072b84a41`
- line 312:27 — MethodExpression → `[...diagnostics, ...reports.flatMap(report => report.diagnostics)]` — **unresolved** — fingerprint `98996a80b59e7d61`
- line 315:11 — ArrowFunction → `() => undefined` — **unresolved** — fingerprint `3ac67f3074bba0e7`
- line 316:6 — StringLiteral → ```` — **unresolved** — fingerprint `92e16bf9dfa68e6e`
- line 316:9 — LogicalOperator → `a.claim_id && ""` — **unresolved** — fingerprint `b0b6e8223f0a10f2`
- line 317:8 — StringLiteral → ```` — **unresolved** — fingerprint `ddfc179d2b828382`
- line 317:11 — LogicalOperator → `b.claim_id && ""` — **unresolved** — fingerprint `fd2f948b1d974531`
- line 322:6 — MethodExpression → `reports` — **unresolved** — fingerprint `9ba428d83d775ebf`
- line 322:33 — ConditionalExpression → `true` — **unresolved** — fingerprint `16f66358c13e3819`
- line 330:28 — StringLiteral → `""` — **unresolved** — fingerprint `80174b0a47337cf9`
- line 331:27 — StringLiteral → `""` — **unresolved** — fingerprint `a0a0c8d16f9c394d`
- line 332:26 — StringLiteral → `""` — **unresolved** — fingerprint `11e8fd1741c6bf20`
- line 333:23 — StringLiteral → `""` — **unresolved** — fingerprint `0c8771757fb20618`

## No coverage

- line 215:51 — BlockStatement — **unresolved** — fingerprint `216f678941aab610`
- line 216:30 — ObjectLiteral — **unresolved** — fingerprint `3e09fa0ae963d43d`
- line 218:20 — StringLiteral — **unresolved** — fingerprint `762fa4c1b85da721`
- line 268:47 — StringLiteral — **unresolved** — fingerprint `68ece71fc433d030`
- line 269:34 — BlockStatement — **unresolved** — fingerprint `216f678941aab610`
- line 270:30 — ObjectLiteral — **unresolved** — fingerprint `854a4df5e968eba8`
- line 271:16 — StringLiteral — **unresolved** — fingerprint `81370d890733c05f`
- line 272:20 — StringLiteral — **unresolved** — fingerprint `012000e9dfee868a`
- line 273:19 — StringLiteral — **unresolved** — fingerprint `a293d73d5c35f8af`
- line 281:41 — BlockStatement — **unresolved** — fingerprint `43b37161f9528d13`
- line 282:18 — StringLiteral — **unresolved** — fingerprint `ba55be6719af1f23`
- line 316:23 — StringLiteral — **unresolved** — fingerprint `05f0725135aaca3a`
- line 317:25 — StringLiteral — **unresolved** — fingerprint `bce1512fd3c95b64`

## Timeouts

- line 147:6 — CallExpression — **unresolved** — fingerprint `1416266a24a8c1eb`

## Adjudication

Use `equivalent` only when a reviewer determines the mutation does not change relevant behavior. Use `waived` only when an owner explicitly accepts the risk; include `owner` and preferably `expires`. `accepted` is intentionally unsupported. Survivors remain in this report even after adjudication.


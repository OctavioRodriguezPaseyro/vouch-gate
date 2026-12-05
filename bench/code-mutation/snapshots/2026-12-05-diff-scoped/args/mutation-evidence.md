# Mutation evidence — changed lines

- Base: `eb0b03f`
- Head: `79f13167a33277d944e1aa776df2b9b5f1e21315`
- Source: `src/core/args.ts`
- Tests: `tests/args.test.ts`
- Selection: manual; executed 1 file(s), covering 1; 0/13 tests did not cover a mutant
- Changed ranges: `1-357`
- Runner: Vitest, per-test coverage
- Tool: StrykerJS 10.1.1
- Execution: **incomplete**
- Adjudication: **unresolved**
- Verdict: **fail** (MUTATION_SURVIVED)

Totals: 374 mutants, 273 killed, 80 survived, 15 no coverage, 6 timeout, 0 error.

## Survivors

- line 42:35 — ArrayDeclaration → `["Stryker was here"]` — **unresolved** — fingerprint `9af426b63ed28779`
- line 49:35 — ConditionalExpression → `true` — **unresolved** — fingerprint `a22b2fb4dd5a0f2e`
- line 49:45 — StringLiteral → `""` — **unresolved** — fingerprint `85083fd8c2e1a65b`
- line 57:10 — ConditionalExpression → `true` — **unresolved** — fingerprint `c11b52ebed2d3010`
- line 75:19 — OptionalChaining → `current.commands.find` — **unresolved** — fingerprint `dff1cd42b3bce545`
- line 77:55 — ArrayDeclaration → `["Stryker was here"]` — **unresolved** — fingerprint `782a2c77ef8f9837`
- line 88:9 — ConditionalExpression → `false` — **unresolved** — fingerprint `6b5b29bff22dad04`
- line 88:9 — MethodExpression → `name.endsWith("-")` — **unresolved** — fingerprint `068202bffc4daf13`
- line 89:19 — OptionalChaining → `current.commands.find` — **unresolved** — fingerprint `dff1cd42b3bce545`
- line 89:55 — ConditionalExpression → `true` — **unresolved** — fingerprint `3dc82a6d78beb9be`
- line 89:55 — EqualityOperator → `command.name !== name` — **unresolved** — fingerprint `e664db0146751328`
- line 90:9 — ConditionalExpression → `false` — **unresolved** — fingerprint `14be5206f88af97e`
- line 105:14 — BooleanLiteral → `true` — **unresolved** — fingerprint `d6949e90552528b2`
- line 106:17 — BooleanLiteral → `true` — **unresolved** — fingerprint `d95ef3448d7b0c38`
- line 110:9 — ConditionalExpression → `false` — **unresolved** — fingerprint `6918a98bca56ecbf`
- line 110:19 — StringLiteral → `""` — **unresolved** — fingerprint `66ae649c6ea5de08`
- line 110:25 — BlockStatement → `{}` — **unresolved** — fingerprint `ea5e67b14fd62814`
- line 111:20 — MethodExpression → `argv` — **unresolved** — fingerprint `005c9616c6b6c162`
- line 124:11 — ConditionalExpression → `false` — **unresolved** — fingerprint `433dfbfa5b2f372d`
- line 161:31 — ConditionalExpression → `true` — **unresolved** — fingerprint `8ba49f1906f9ca10`
- line 161:31 — EqualityOperator → `current.commands.length >= 0` — **unresolved** — fingerprint `c07078d0859a98a2`
- line 198:5 — MethodExpression → `specs` — **unresolved** — fingerprint `60a21de59d0b453e`
- line 208:40 — ArithmeticOperator → `index - 1` — **unresolved** — fingerprint `84e7bc30bc020492`
- line 224:20 — MethodExpression → `token` — **unresolved** — fingerprint `13325e1599ba940d`
- line 226:11 — ConditionalExpression → `false` — **unresolved** — fingerprint `d3d0c09a90be1775`
- line 254:11 — AssignmentOperator → `consumed -= 1` — **unresolved** — fingerprint `955c044384f46bc4`
- line 269:8 — ConditionalExpression → `false` — **unresolved** — fingerprint `26952868abeed98c`
- line 269:8 — ConditionalExpression → `true` — **unresolved** — fingerprint `4fc2f1114187e65f`
- line 269:8 — EqualityOperator → `inline !== undefined` — **unresolved** — fingerprint `250e9ccd0c919490`
- line 275:9 — ConditionalExpression → `true` — **unresolved** — fingerprint `bd665b064e1b8b7c`
- line 286:9 — StringLiteral → ```` — **unresolved** — fingerprint `8fa403ec0a029438`
- line 287:7 — StringLiteral → `"Stryker was here!"` — **unresolved** — fingerprint `4cf8061afc2f047a`
- line 291:68 — BlockStatement → `{}` — **unresolved** — fingerprint `f33c26678643a2f0`
- line 292:28 — Regex → `/\s/` — **unresolved** — fingerprint `8d8ac67f99da17e6`
- line 292:28 — Regex → `/\S+/` — **unresolved** — fingerprint `ca244345e18e78a7`
- line 293:27 — ArrayDeclaration → `["Stryker was here"]` — **unresolved** — fingerprint `ea935e3477a84896`
- line 294:14 — StringLiteral → `"Stryker was here!"` — **unresolved** — fingerprint `8f2683a7bd2a70d1`
- line 295:29 — BlockStatement → `{}` — **unresolved** — fingerprint `1dafac2772f37f9d`
- line 296:9 — ConditionalExpression → `true` — **unresolved** — fingerprint `829c49628cfd0f66`
- line 296:9 — ConditionalExpression → `false` — **unresolved** — fingerprint `c9c0552186718267`
- line 296:9 — EqualityOperator → `line.length !== 0` — **unresolved** — fingerprint `6ce1fb4f42905d79`
- line 296:28 — BlockStatement → `{}` — **unresolved** — fingerprint `332d2e5354b82532`
- line 298:16 — ConditionalExpression → `true` — **unresolved** — fingerprint `4fc4d0cd86df874b`
- line 298:16 — ConditionalExpression → `false` — **unresolved** — fingerprint `bb6f48f4517ce9b9`
- line 298:16 — EqualityOperator → `line.length + 1 + word.length < width` — **unresolved** — fingerprint `d358132056a42580`
- line 298:16 — ArithmeticOperator → `line.length + 1 - word.length` — **unresolved** — fingerprint `fdfd74766fc9c613`
- line 298:16 — EqualityOperator → `line.length + 1 + word.length > width` — **unresolved** — fingerprint `54d96423a0bdbf43`
- line 298:16 — ArithmeticOperator → `line.length - 1` — **unresolved** — fingerprint `721915707b4118cd`
- line 298:56 — BlockStatement → `{}` — **unresolved** — fingerprint `0c3d6f5eb87c4504`
- line 299:15 — StringLiteral → ```` — **unresolved** — fingerprint `0119b0bcdf844934`
- line 305:7 — ConditionalExpression → `true` — **unresolved** — fingerprint `21a85cc0adc7a739`
- line 305:7 — ConditionalExpression → `false` — **unresolved** — fingerprint `3c10af2904c0e7f0`
- line 305:7 — EqualityOperator → `line.length >= 0` — **unresolved** — fingerprint `985ed833cb4ff6ba`
- line 305:7 — EqualityOperator → `line.length <= 0` — **unresolved** — fingerprint `a3c991efe3aee5bd`
- line 305:24 — CallExpression → `;` — **unresolved** — fingerprint `1b57126ecb03e173`
- line 306:21 — StringLiteral → ```` — **unresolved** — fingerprint `024d84b0e84e40d4`
- line 318:9 — ConditionalExpression → `true` — **unresolved** — fingerprint `d9e4801edaa2c129`
- line 318:9 — ConditionalExpression → `false` — **unresolved** — fingerprint `ceeff32c8384bff7`
- line 318:74 — StringLiteral → `"Stryker was here!"` — **unresolved** — fingerprint `812e461c2861a2c2`
- line 322:7 — ConditionalExpression → `true` — **unresolved** — fingerprint `373f8c3c41974b86`
- line 322:7 — ConditionalExpression → `false` — **unresolved** — fingerprint `7d4f680813d9c2e5`
- line 322:15 — BlockStatement → `{}` — **unresolved** — fingerprint `dc7fbe912eac4887`
- line 324:13 — StringLiteral → `""` — **unresolved** — fingerprint `ad4d8bbf8cc49295`
- line 325:20 — StringLiteral → `""` — **unresolved** — fingerprint `2eb59fe25b91b194`
- line 331:51 — StringLiteral → `""` — **unresolved** — fingerprint `4ab3b132322ef3bd`
- line 333:23 — MethodExpression → `Math.min(...options.map(option => option.flag.length))` — **unresolved** — fingerprint `ee8e67e06a37c251`
- line 333:47 — ArrowFunction → `() => undefined` — **unresolved** — fingerprint `95d7a64a117ee486`
- line 336:53 — StringLiteral → `""` — **unresolved** — fingerprint `df547e954d9af6cb`
- line 340:47 — StringLiteral → `""` — **unresolved** — fingerprint `52023647221bdb28`
- line 342:27 — ConditionalExpression → `true` — **unresolved** — fingerprint `4381118bdc77f34b`
- line 342:27 — EqualityOperator → `command.commands.length >= 0` — **unresolved** — fingerprint `fb80afcddbd0e038`
- line 343:23 — MethodExpression → `Math.min(...command.commands.map(child => child.name.length))` — **unresolved** — fingerprint `6a0a867dfc76e589`
- line 344:31 — ArrowFunction → `() => undefined` — **unresolved** — fingerprint `03739a9609617435`
- line 347:22 — StringLiteral → ```` — **unresolved** — fingerprint `a1d63d069b88cf37`
- line 348:54 — StringLiteral → `""` — **unresolved** — fingerprint `f8e5ad03bf46978a`
- line 351:7 — StringLiteral → ```` — **unresolved** — fingerprint `87d1c26cff0a2beb`
- line 351:10 — StringLiteral → ```` — **unresolved** — fingerprint `87d1c26cff0a2beb`
- line 351:15 — StringLiteral → `""` — **unresolved** — fingerprint `85003dc099624a75`
- line 353:51 — StringLiteral → `""` — **unresolved** — fingerprint `00ee31c11ead3c40`
- line 356:24 — StringLiteral → `""` — **unresolved** — fingerprint `fae546d9f6230e28`

## No coverage

- line 90:17 — BlockStatement — **unresolved** — fingerprint `bc3344899d37ce08`
- line 91:26 — StringLiteral — **unresolved** — fingerprint `3833943e4e684a2a`
- line 124:32 — BlockStatement — **unresolved** — fingerprint `0a09ef6ef8d462ff`
- line 125:28 — StringLiteral — **unresolved** — fingerprint `648065210a1e5e48`
- line 226:29 — BlockStatement — **unresolved** — fingerprint `da3850cfcecfbd6a`
- line 227:28 — StringLiteral — **unresolved** — fingerprint `ff809e0a71cf62f1`
- line 269:56 — ConditionalExpression — **unresolved** — fingerprint `4fc2f1114187e65f`
- line 269:56 — EqualityOperator — **unresolved** — fingerprint `e784ca53c78dbe27`
- line 269:66 — StringLiteral — **unresolved** — fingerprint `f3e2ad60a00a80bb`
- line 300:12 — BlockStatement — **unresolved** — fingerprint `ef5ba3e51b2313bf`
- line 301:7 — CallExpression — **unresolved** — fingerprint `c8baeefbf2a7b41d`
- line 318:29 — ConditionalExpression — **unresolved** — fingerprint `d9e4801edaa2c129`
- line 318:29 — EqualityOperator — **unresolved** — fingerprint `67fe118fa4aa4489`
- line 318:29 — EqualityOperator — **unresolved** — fingerprint `596f7120a44f7c24`
- line 318:59 — StringLiteral — **unresolved** — fingerprint `b3f8f859175b51d7`

## Timeouts

- line 128:7 — AssignmentOperator — **unresolved** — fingerprint `f066be6a3d69e065`
- line 157:62 — BlockStatement — **unresolved** — fingerprint `8b3269e643ee3004`
- line 205:46 — AssignmentOperator — **unresolved** — fingerprint `f014ab741df206a0`
- line 251:80 — BlockStatement — **unresolved** — fingerprint `03ed83f902c18162`
- line 253:11 — AssignmentOperator — **unresolved** — fingerprint `f066be6a3d69e065`
- line 275:31 — AssignmentOperator — **unresolved** — fingerprint `5465ba5ac743e741`

## Adjudication

Use `equivalent` only when a reviewer determines the mutation does not change relevant behavior. Use `waived` only when an owner explicitly accepts the risk; include `owner` and preferably `expires`. `accepted` is intentionally unsupported. Survivors remain in this report even after adjudication.


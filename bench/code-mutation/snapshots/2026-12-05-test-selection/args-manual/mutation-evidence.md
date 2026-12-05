# Mutation evidence — changed lines

- Base: `eb0b03f`
- Head: `ca19c34a306877d44a6b5540e37b3691a0dfdee3`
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

- line 43:36 — ArrayDeclaration → `["Stryker was here"]` — **unresolved** — fingerprint `003fae265815227d`
- line 50:36 — ConditionalExpression → `true` — **unresolved** — fingerprint `05f13d6edfc7fe47`
- line 50:46 — StringLiteral → `""` — **unresolved** — fingerprint `5e0382c55bb77fd3`
- line 58:11 — ConditionalExpression → `true` — **unresolved** — fingerprint `05f13d6edfc7fe47`
- line 76:20 — OptionalChaining → `current.commands.find` — **unresolved** — fingerprint `494c86c9b23f51f0`
- line 78:56 — ArrayDeclaration → `["Stryker was here"]` — **unresolved** — fingerprint `d0cf73e3e28fbce0`
- line 89:10 — ConditionalExpression → `false` — **unresolved** — fingerprint `5ce847a3a33b628b`
- line 89:10 — MethodExpression → `name.endsWith("-")` — **unresolved** — fingerprint `fede3eab3015b8c5`
- line 90:20 — OptionalChaining → `current.commands.find` — **unresolved** — fingerprint `494c86c9b23f51f0`
- line 90:56 — ConditionalExpression → `true` — **unresolved** — fingerprint `91de0b6432318718`
- line 90:56 — EqualityOperator → `command.name !== name` — **unresolved** — fingerprint `ee6fe2c6995c29b3`
- line 91:10 — ConditionalExpression → `false` — **unresolved** — fingerprint `91fb5f596d8b7cf0`
- line 106:15 — BooleanLiteral → `true` — **unresolved** — fingerprint `d95ef3448d7b0c38`
- line 107:18 — BooleanLiteral → `true` — **unresolved** — fingerprint `c412eb556634c122`
- line 111:10 — ConditionalExpression → `false` — **unresolved** — fingerprint `3c8839572cc85e18`
- line 111:26 — BlockStatement → `{}` — **unresolved** — fingerprint `c7ac106a3e430c51`
- line 111:20 — StringLiteral → `""` — **unresolved** — fingerprint `22ab3b0bfe48c6d9`
- line 112:21 — MethodExpression → `argv` — **unresolved** — fingerprint `4a24fda5ae67ff2e`
- line 125:12 — ConditionalExpression → `false` — **unresolved** — fingerprint `9bdd30227e09c3d0`
- line 162:32 — ConditionalExpression → `true` — **unresolved** — fingerprint `4ca5bd1cea4ed1b2`
- line 162:32 — EqualityOperator → `current.commands.length >= 0` — **unresolved** — fingerprint `d616a694493239b3`
- line 199:6 — MethodExpression → `specs` — **unresolved** — fingerprint `d5e5631fd5993c08`
- line 209:41 — ArithmeticOperator → `index - 1` — **unresolved** — fingerprint `05595b06411bcf06`
- line 225:21 — MethodExpression → `token` — **unresolved** — fingerprint `e16fc570b74e222c`
- line 227:12 — ConditionalExpression → `false` — **unresolved** — fingerprint `3a54d6a7178031fa`
- line 255:12 — AssignmentOperator → `consumed -= 1` — **unresolved** — fingerprint `0e61f15c09687388`
- line 270:9 — ConditionalExpression → `false` — **unresolved** — fingerprint `8383b738ed03f596`
- line 270:9 — ConditionalExpression → `true` — **unresolved** — fingerprint `91fb32095f2eb69d`
- line 270:9 — EqualityOperator → `inline !== undefined` — **unresolved** — fingerprint `c8091ac0321df26b`
- line 276:10 — ConditionalExpression → `true` — **unresolved** — fingerprint `12e5f4cbd3d8ff73`
- line 287:10 — StringLiteral → ```` — **unresolved** — fingerprint `2da792d138b187aa`
- line 288:8 — StringLiteral → `"Stryker was here!"` — **unresolved** — fingerprint `82a4380bbb8be24a`
- line 293:29 — Regex → `/\s/` — **unresolved** — fingerprint `55a928b8d2173cd1`
- line 292:69 — BlockStatement → `{}` — **unresolved** — fingerprint `0e3cc26bc5260478`
- line 293:29 — Regex → `/\S+/` — **unresolved** — fingerprint `036dc078dd3df97b`
- line 294:28 — ArrayDeclaration → `["Stryker was here"]` — **unresolved** — fingerprint `29225b6739b9a10f`
- line 296:30 — BlockStatement → `{}` — **unresolved** — fingerprint `332d2e5354b82532`
- line 295:15 — StringLiteral → `"Stryker was here!"` — **unresolved** — fingerprint `553ebc748a1965b0`
- line 297:10 — ConditionalExpression → `true` — **unresolved** — fingerprint `48b34be75edd43b4`
- line 297:10 — ConditionalExpression → `false` — **unresolved** — fingerprint `187ad1ff9528d889`
- line 297:10 — EqualityOperator → `line.length !== 0` — **unresolved** — fingerprint `d0a92834cd26a27a`
- line 297:29 — BlockStatement → `{}` — **unresolved** — fingerprint `6f16295eff40ef76`
- line 299:17 — ConditionalExpression → `false` — **unresolved** — fingerprint `d7f1d5fb5ca7493f`
- line 299:17 — ConditionalExpression → `true` — **unresolved** — fingerprint `90295792ac2d9f9a`
- line 299:17 — EqualityOperator → `line.length + 1 + word.length < width` — **unresolved** — fingerprint `3f685b7d10e5bd15`
- line 299:17 — ArithmeticOperator → `line.length + 1 - word.length` — **unresolved** — fingerprint `71da0246a67359fc`
- line 299:17 — EqualityOperator → `line.length + 1 + word.length > width` — **unresolved** — fingerprint `f568398740bbdbae`
- line 299:17 — ArithmeticOperator → `line.length - 1` — **unresolved** — fingerprint `e3dc0d8657afc012`
- line 299:57 — BlockStatement → `{}` — **unresolved** — fingerprint `4858c5f251259309`
- line 306:8 — ConditionalExpression → `true` — **unresolved** — fingerprint `499e69463c64561f`
- line 300:16 — StringLiteral → ```` — **unresolved** — fingerprint `e4ef6a9960b493ac`
- line 306:8 — ConditionalExpression → `false` — **unresolved** — fingerprint `6509820e94c85659`
- line 306:8 — EqualityOperator → `line.length >= 0` — **unresolved** — fingerprint `952da5d7671671e1`
- line 306:25 — CallExpression → `;` — **unresolved** — fingerprint `db06714cabd84e26`
- line 306:8 — EqualityOperator → `line.length <= 0` — **unresolved** — fingerprint `3bb3104202458784`
- line 307:22 — StringLiteral → ```` — **unresolved** — fingerprint `c307d79a7948d534`
- line 319:10 — ConditionalExpression → `true` — **unresolved** — fingerprint `9bd2c4972dc197dc`
- line 319:10 — ConditionalExpression → `false` — **unresolved** — fingerprint `89104a111df1bf60`
- line 319:75 — StringLiteral → `"Stryker was here!"` — **unresolved** — fingerprint `1b8e2f934a393135`
- line 323:8 — ConditionalExpression → `true` — **unresolved** — fingerprint `245494418bcba0fd`
- line 323:8 — ConditionalExpression → `false` — **unresolved** — fingerprint `bfa1ee056b041d91`
- line 323:16 — BlockStatement → `{}` — **unresolved** — fingerprint `1ae9822f28a4cb02`
- line 325:14 — StringLiteral → `""` — **unresolved** — fingerprint `2eb59fe25b91b194`
- line 326:21 — StringLiteral → `""` — **unresolved** — fingerprint `f4f49f6b66b965a2`
- line 332:52 — StringLiteral → `""` — **unresolved** — fingerprint `c574981853b55be2`
- line 334:24 — MethodExpression → `Math.min(...options.map(option => option.flag.length))` — **unresolved** — fingerprint `40e3bacc194bb611`
- line 334:48 — ArrowFunction → `() => undefined` — **unresolved** — fingerprint `ca290ce37e2a9f46`
- line 337:54 — StringLiteral → `""` — **unresolved** — fingerprint `f4f49f6b66b965a2`
- line 341:48 — StringLiteral → `""` — **unresolved** — fingerprint `c574981853b55be2`
- line 343:28 — ConditionalExpression → `true` — **unresolved** — fingerprint `f13e4494f40fce9c`
- line 343:28 — EqualityOperator → `command.commands.length >= 0` — **unresolved** — fingerprint `faac0b58d27765de`
- line 344:24 — MethodExpression → `Math.min(...command.commands.map(child => child.name.length))` — **unresolved** — fingerprint `0d61fd7eed4ac219`
- line 345:32 — ArrowFunction → `() => undefined` — **unresolved** — fingerprint `1f668e0481963022`
- line 348:23 — StringLiteral → ```` — **unresolved** — fingerprint `8b4d1e19d7977044`
- line 349:55 — StringLiteral → `""` — **unresolved** — fingerprint `f4f49f6b66b965a2`
- line 352:8 — StringLiteral → ```` — **unresolved** — fingerprint `a3df0d68ba9aa202`
- line 352:11 — StringLiteral → ```` — **unresolved** — fingerprint `a3df0d68ba9aa202`
- line 352:16 — StringLiteral → `""` — **unresolved** — fingerprint `ef43db25cb893c18`
- line 354:52 — StringLiteral → `""` — **unresolved** — fingerprint `5e0382c55bb77fd3`
- line 357:25 — StringLiteral → `""` — **unresolved** — fingerprint `5e0382c55bb77fd3`

## No coverage

- line 91:18 — BlockStatement — **unresolved** — fingerprint `3478546875c6fe97`
- line 92:27 — StringLiteral — **unresolved** — fingerprint `c307d79a7948d534`
- line 125:33 — BlockStatement — **unresolved** — fingerprint `c5711ce7b300150f`
- line 126:29 — StringLiteral — **unresolved** — fingerprint `c307d79a7948d534`
- line 227:30 — BlockStatement — **unresolved** — fingerprint `1b2fa01d638f2ba5`
- line 228:29 — StringLiteral — **unresolved** — fingerprint `c307d79a7948d534`
- line 270:57 — ConditionalExpression — **unresolved** — fingerprint `91fb32095f2eb69d`
- line 270:57 — EqualityOperator — **unresolved** — fingerprint `dc07b310b42c55dd`
- line 270:67 — StringLiteral — **unresolved** — fingerprint `3e2f9c7fb096f4f0`
- line 301:13 — BlockStatement — **unresolved** — fingerprint `d43d5c861f917a7f`
- line 302:8 — CallExpression — **unresolved** — fingerprint `174be0da1a32ab2f`
- line 319:30 — ConditionalExpression — **unresolved** — fingerprint `9bd2c4972dc197dc`
- line 319:30 — EqualityOperator — **unresolved** — fingerprint `68d53f557bb1f977`
- line 319:30 — EqualityOperator — **unresolved** — fingerprint `f209c738e17b9b5d`
- line 319:60 — StringLiteral — **unresolved** — fingerprint `a12a4a63f2684454`

## Timeouts

- line 129:8 — AssignmentOperator — **unresolved** — fingerprint `6ce463480a5b97d4`
- line 158:63 — BlockStatement — **unresolved** — fingerprint `76cbf00322c9984d`
- line 206:47 — AssignmentOperator — **unresolved** — fingerprint `7bb32c792eabf69e`
- line 252:81 — BlockStatement — **unresolved** — fingerprint `5b46fe13be16c456`
- line 254:12 — AssignmentOperator — **unresolved** — fingerprint `24e668d179e94650`
- line 276:32 — AssignmentOperator — **unresolved** — fingerprint `4e0b6e68388517ad`

## Adjudication

Use `equivalent` only when a reviewer determines the mutation does not change relevant behavior. Use `waived` only when an owner explicitly accepts the risk; include `owner` and preferably `expires`. `accepted` is intentionally unsupported. Survivors remain in this report even after adjudication.


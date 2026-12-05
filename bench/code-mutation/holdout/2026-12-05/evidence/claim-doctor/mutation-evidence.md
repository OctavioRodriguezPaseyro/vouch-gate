# Mutation evidence — changed lines

- Base: `4b825dc642cb6eb9a060e54bf8d69288fbee4904`
- Head: `befbccd5808ec28e487a06a51bc79efad1172585`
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

- line 78:35 — StringLiteral → `""` — **unresolved** — fingerprint `125503f65add223b`
- line 94:43 — ArrayDeclaration → `["Stryker was here"]` — **unresolved** — fingerprint `3f67299904b4d2cd`
- line 96:22 — ObjectLiteral → `{}` — **unresolved** — fingerprint `f4133a49b2d4332b`
- line 97:13 — StringLiteral → `""` — **unresolved** — fingerprint `1bc126f17989f8f9`
- line 98:17 — StringLiteral → `""` — **unresolved** — fingerprint `81370d890733c05f`
- line 99:16 — StringLiteral → ```` — **unresolved** — fingerprint `adb4e3a7f57b1eb0`
- line 117:19 — StringLiteral → `""` — **unresolved** — fingerprint `22c7ab935a0a9b35`
- line 118:18 — StringLiteral → ```` — **unresolved** — fingerprint `887f75770820fc18`
- line 126:31 — ConditionalExpression → `false` — **unresolved** — fingerprint `becf2a3356a6fba7`
- line 126:42 — StringLiteral → `""` — **unresolved** — fingerprint `d2c36e0779adb7e8`
- line 127:22 — ObjectLiteral → `{}` — **unresolved** — fingerprint `f4133a49b2d4332b`
- line 128:13 — StringLiteral → `""` — **unresolved** — fingerprint `43c77e03eb0cd203`
- line 129:17 — StringLiteral → `""` — **unresolved** — fingerprint `81370d890733c05f`
- line 130:16 — StringLiteral → ```` — **unresolved** — fingerprint `af1c6625686da46e`
- line 142:27 — ArrayDeclaration → `["Stryker was here"]` — **unresolved** — fingerprint `9e56529e93aa09b8`
- line 149:26 — OptionalChaining → `claim.supersedes` — **unresolved** — fingerprint `5679090616eaee6b`
- line 149:47 — ArrayDeclaration → `["Stryker was here"]` — **unresolved** — fingerprint `ee1f7a4b6e0b05b7`
- line 150:11 — ConditionalExpression → `false` — **unresolved** — fingerprint `2853a6ce91a61974`
- line 151:11 — ConditionalExpression → `true` — **unresolved** — fingerprint `c153ee14b659b7a4`
- line 151:11 — EqualityOperator → `state.get(target) !== 1` — **unresolved** — fingerprint `384e7dd9f0ecf369`
- line 153:30 — MethodExpression → `stack` — **unresolved** — fingerprint `a47efa31f9c5775e`
- line 154:18 — ConditionalExpression → `true` — **unresolved** — fingerprint `a522b92c54af9ab8`
- line 154:18 — EqualityOperator → `(state.get(target) ?? 0) !== 0` — **unresolved** — fingerprint `da5bbb1a61590574`
- line 154:19 — LogicalOperator → `state.get(target) && 0` — **unresolved** — fingerprint `de834d71137cf942`
- line 159:5 — CallExpression → `;` — **unresolved** — fingerprint `134ac9a6111cfb4d`
- line 158:5 — CallExpression → `;` — **unresolved** — fingerprint `e39c76da9ab16414`
- line 163:9 — ConditionalExpression → `true` — **unresolved** — fingerprint `a89a427fed537083`
- line 172:24 — MethodExpression → `[...claims]` — **unresolved** — fingerprint `17276a77f188c283`
- line 172:41 — ArrowFunction → `() => undefined` — **unresolved** — fingerprint `1e9d6dda2a978459`
- line 174:43 — ArrayDeclaration → `["Stryker was here"]` — **unresolved** — fingerprint `3f67299904b4d2cd`
- line 177:46 — ArrayDeclaration → `["Stryker was here"]` — **unresolved** — fingerprint `6ea88d9266f7d652`
- line 181:21 — StringLiteral → `""` — **unresolved** — fingerprint `81370d890733c05f`
- line 182:20 — StringLiteral → ```` — **unresolved** — fingerprint `a5a7e87e623ca25b`
- line 195:17 — StringLiteral → `""` — **unresolved** — fingerprint `22c7ab935a0a9b35`
- line 196:16 — StringLiteral → ```` — **unresolved** — fingerprint `029d63941ba7e1c4`
- line 203:50 — ArrayDeclaration → `["Stryker was here"]` — **unresolved** — fingerprint `a36b5fba63686981`
- line 205:9 — ConditionalExpression → `true` — **unresolved** — fingerprint `a5a5b88731bf6644`
- line 208:19 — StringLiteral → `""` — **unresolved** — fingerprint `81370d890733c05f`
- line 209:18 — StringLiteral → ```` — **unresolved** — fingerprint `1877c23241dc06a1`
- line 240:18 — ConditionalExpression → `true` — **unresolved** — fingerprint `c11f588f3be9f705`
- line 236:20 — StringLiteral → ```` — **unresolved** — fingerprint `928f888af7903c6e`
- line 235:21 — StringLiteral → `""` — **unresolved** — fingerprint `22c7ab935a0a9b35`
- line 243:21 — StringLiteral → `""` — **unresolved** — fingerprint `81370d890733c05f`
- line 244:20 — StringLiteral → ```` — **unresolved** — fingerprint `3ad1b4a5af5cb5ca`
- line 248:18 — ConditionalExpression → `true` — **unresolved** — fingerprint `7decd6dfc3246885`
- line 248:18 — ConditionalExpression → `false` — **unresolved** — fingerprint `a2ad39ea7fcfc60f`
- line 248:18 — EqualityOperator → `source.status !== "ambiguous"` — **unresolved** — fingerprint `108c24ba4089dc50`
- line 248:36 — StringLiteral → `""` — **unresolved** — fingerprint `1b57885d9d53861a`
- line 248:49 — BlockStatement → `{}` — **unresolved** — fingerprint `6d09c6c29f3031a2`
- line 249:31 — ObjectLiteral → `{}` — **unresolved** — fingerprint `fabfa92dec2b1d7e`
- line 250:17 — StringLiteral → `""` — **unresolved** — fingerprint `696115adaca1740c`
- line 251:21 — StringLiteral → `""` — **unresolved** — fingerprint `81370d890733c05f`
- line 252:20 — StringLiteral → ```` — **unresolved** — fingerprint `e939e8b0a4fb44b3`
- line 267:7 — ConditionalExpression → `true` — **unresolved** — fingerprint `410e578a4cced311`
- line 268:9 — ConditionalExpression → `true` — **unresolved** — fingerprint `07fda111c1996513`
- line 268:9 — ConditionalExpression → `false` — **unresolved** — fingerprint `0b15ad4977dfa531`
- line 268:9 — EqualityOperator → `approval !== "pending"` — **unresolved** — fingerprint `b0ce4e7bc7fe259c`
- line 268:22 — StringLiteral → `""` — **unresolved** — fingerprint `68ece71fc433d030`
- line 280:16 — ConditionalExpression → `false` — **unresolved** — fingerprint `0d5906bd9eef9ac1`
- line 280:29 — StringLiteral → `""` — **unresolved** — fingerprint `cd14061cd7ab4c11`
- line 285:7 — LogicalOperator → `(source === "changed" || source === "ambiguous") && calibration.health === "stale"` — **unresolved** — fingerprint `8cfe83e98c9725e2`
- line 285:7 — ConditionalExpression → `false` — **unresolved** — fingerprint `72154894583319d8`
- line 285:7 — LogicalOperator → `source === "changed" && source === "ambiguous"` — **unresolved** — fingerprint `072f32b794346307`
- line 285:7 — ConditionalExpression → `false` — **unresolved** — fingerprint `72154894583319d8`
- line 285:18 — StringLiteral → `""` — **unresolved** — fingerprint `35fd191425cd5dc8`
- line 286:7 — ConditionalExpression → `false` — **unresolved** — fingerprint `6cd34e7c115e98ef`
- line 286:18 — StringLiteral → `""` — **unresolved** — fingerprint `97a70d29ad5c3a03`
- line 287:7 — ConditionalExpression → `false` — **unresolved** — fingerprint `1d3085ade4134989`
- line 287:30 — StringLiteral → `""` — **unresolved** — fingerprint `5d425591dad60071`
- line 289:7 — ConditionalExpression → `false` — **unresolved** — fingerprint `8e70d00051de820c`
- line 311:26 — MethodExpression → `[...diagnostics, ...reports.flatMap(report => report.diagnostics)]` — **unresolved** — fingerprint `f60e15e5917060b6`
- line 314:10 — ArrowFunction → `() => undefined` — **unresolved** — fingerprint `be5a1a4056ede0bd`
- line 315:5 — StringLiteral → ```` — **unresolved** — fingerprint `c2d369d512fc8f29`
- line 315:8 — LogicalOperator → `a.claim_id && ""` — **unresolved** — fingerprint `082d042d5ba6cac9`
- line 316:7 — StringLiteral → ```` — **unresolved** — fingerprint `92e16bf9dfa68e6e`
- line 316:10 — LogicalOperator → `b.claim_id && ""` — **unresolved** — fingerprint `6dc464b98429d6d6`
- line 321:5 — MethodExpression → `reports` — **unresolved** — fingerprint `3d2d94940922a199`
- line 321:32 — ConditionalExpression → `true` — **unresolved** — fingerprint `74b558a47c8ad660`
- line 329:27 — StringLiteral → `""` — **unresolved** — fingerprint `3c8a9dfe1f6f5ff8`
- line 330:26 — StringLiteral → `""` — **unresolved** — fingerprint `80174b0a47337cf9`
- line 331:25 — StringLiteral → `""` — **unresolved** — fingerprint `a0a0c8d16f9c394d`
- line 332:22 — StringLiteral → `""` — **unresolved** — fingerprint `11e8fd1741c6bf20`

## No coverage

- line 214:50 — BlockStatement — **unresolved** — fingerprint `96956c7c3efb4736`
- line 215:29 — ObjectLiteral — **unresolved** — fingerprint `fabfa92dec2b1d7e`
- line 217:19 — StringLiteral — **unresolved** — fingerprint `81370d890733c05f`
- line 267:46 — StringLiteral — **unresolved** — fingerprint `cb05d20cb24704d9`
- line 268:33 — BlockStatement — **unresolved** — fingerprint `42d6630da9399f50`
- line 269:29 — ObjectLiteral — **unresolved** — fingerprint `fabfa92dec2b1d7e`
- line 270:15 — StringLiteral — **unresolved** — fingerprint `bdb5745e0d6625d7`
- line 271:19 — StringLiteral — **unresolved** — fingerprint `81370d890733c05f`
- line 272:18 — StringLiteral — **unresolved** — fingerprint `28dc50af46ff640d`
- line 280:40 — BlockStatement — **unresolved** — fingerprint `de7f581e3bdec2e1`
- line 281:17 — StringLiteral — **unresolved** — fingerprint `3347f8f05bc4a9ca`
- line 315:22 — StringLiteral — **unresolved** — fingerprint `f484b5b54c92fa8f`
- line 316:24 — StringLiteral — **unresolved** — fingerprint `05f0725135aaca3a`

## Timeouts

- line 146:5 — CallExpression — **unresolved** — fingerprint `0f5f5968dcc905b1`

## Adjudication

Use `equivalent` only when a reviewer determines the mutation does not change relevant behavior. Use `waived` only when an owner explicitly accepts the risk; include `owner` and preferably `expires`. `accepted` is intentionally unsupported. Survivors remain in this report even after adjudication.


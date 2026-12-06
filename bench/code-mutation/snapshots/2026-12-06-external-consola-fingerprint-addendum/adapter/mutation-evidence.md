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

- id 7 — line 16:7 — ConditionalExpression → `true` — **unresolved** — fingerprint `8fe8c73287a238d59699e6db2660897d5170772cc1cdc84451ad0cb3beda9747`
- id 8 — line 16:7 — ConditionalExpression → `false` — **unresolved** — fingerprint `6a054a9451dcc29fdbd45f254b7663be7475c39df7b42a98c90fcf7d4de9de98`
- id 10 — line 16:7 — ConditionalExpression → `true` — **unresolved** — fingerprint `10e423e5faad0c87b9191a6f8d03f76a4645edef933fd711c7d4fe1c7c8b4f65`
- id 11 — line 16:7 — EqualityOperator → `rawLines.length >= 0` — **unresolved** — fingerprint `d08d6590d6408a3d73fb1f5037a402863981d54281cc02618c88eff4c94d61b5`
- id 12 — line 16:7 — EqualityOperator → `rawLines.length <= 0` — **unresolved** — fingerprint `6d720536b51c8b3800d43a7613f6c2957112c5c97a1bfbe321743242500f8b7e`
- id 9 — line 16:7 — LogicalOperator → `rawLines.length > 0 || !STACK_FRAME_RE.test(rawLines[0] ?? "")` — **unresolved** — fingerprint `ee7b45c88abb61472dc3740c01c15c9258a5cab224d49559ca4b8037cb531538`
- id 13 — line 16:30 — BooleanLiteral → `STACK_FRAME_RE.test(rawLines[0] ?? "")` — **unresolved** — fingerprint `2975bd832fdef93add11f094245abb9527c9391347487b44c96b67d07e7bce57`
- id 14 — line 16:51 — LogicalOperator → `rawLines[0] && ""` — **unresolved** — fingerprint `a546e4c455fdd7e96ecd4dd5fab99356f47930623fb67266f59cea5430ae6130`
- id 16 — line 16:71 — BlockStatement → `{}` — **unresolved** — fingerprint `30aaf7fe5dfbb66493956fd88c1ea0fdcc373352abb75ff0fb0b7677f8938ed7`
- id 19 — line 19:7 — ConditionalExpression → `true` — **unresolved** — fingerprint `7ba8a5a5523aa09a5712685cb915c51aab79d322b4cd946bb970af0d3d3716fd`
- id 20 — line 19:7 — LogicalOperator → `headerLines < messageLines.length || headerLines < rawLines.length` — **unresolved** — fingerprint `d967dd558c720757aac32499bfcdf4c6e41d4f9d3523f641b8442edee7b35c25`
- id 21 — line 19:7 — ConditionalExpression → `true` — **unresolved** — fingerprint `302f40a8cf9eeefad56d37dbff3ba97c18fe7f19043936fe2e8f158543f6ed38`
- id 22 — line 19:7 — EqualityOperator → `headerLines <= messageLines.length` — **unresolved** — fingerprint `1f06af387aec74452ac1701319d02aeef7525ee8be680171a79ed4cb66db580d`
- id 24 — line 20:7 — ConditionalExpression → `true` — **unresolved** — fingerprint `7475b9ab847ccb7707f021729ac016d9b4aaaf68884545241c347e7595e3ecff`
- id 25 — line 20:7 — EqualityOperator → `headerLines <= rawLines.length` — **unresolved** — fingerprint `f34a8a0aece9b4b08384c6a7b75b8c783f7dc56e7ddb407cf8bab8687bbb3cbf`
- id 36 — line 28:17 — MethodExpression → `rawLines` — **unresolved** — fingerprint `dc6e50502f4025496965792ce49564bcae450bc168f2dcb8b685f72ad6fa4592`
- id 0 — line 3:24 — Regex → `/\s*at\s+/` — **unresolved** — fingerprint `9e5b7441bdb217804a553124c953cc2c9194b93f97fe2656d59428c3dbbecfee`
- id 3 — line 3:24 — Regex → `/^\s*at\s/` — **unresolved** — fingerprint `ede5f6ab3ba2fce3a4043b75fcf5633208886ace878af662684b092388fca8a4`

## No coverage

- id 15 — line 16:66 — StringLiteral — **unresolved** — fingerprint `896f731af809a99216989db591ac409acb4c552c9d30c44223b7a85c58471b15`
- id 33 — line 22:55 — StringLiteral — **unresolved** — fingerprint `561c1a138c9cadd521cae8c5007d5174258df63255a4598f53f063df93c2bd1a`

## Timeouts

- id 34 — line 23:7 — BlockStatement — **unresolved** — fingerprint `1f0414f5a506ab704c02ab478470e88037e71400e5a31355d29e0894713a0156`
- id 35 — line 24:7 — UpdateOperator — **unresolved** — fingerprint `fcd3ee6c3b2ff9ba71001db39dd2ebad763a664f8a76793ea6b3ce72284e72b8`

## Adjudication

Use `equivalent` only when a reviewer determines the mutation does not change relevant behavior. Use `waived` only when an owner explicitly accepts the risk; include `owner` and preferably `expires`. `accepted` is intentionally unsupported. Survivors remain in this report even after adjudication.


# Code mutation results

Generated at 2026-12-05T16:48:16.281Z with StrykerJS 10.1.1, vitest runner (concurrency 4).

| File | Tests | Runner | Mutants | Killed | Survived | No coverage | Timeout/error | Score | Time |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `src/core/scope.ts` | `tests/scope.test.ts` | vitest | 22 | 20 | 2 | 0 | 0 | 90.9% | 9.4s |
| `src/core/glob.ts` | `tests/glob.test.ts` | vitest | 16 | 12 | 4 | 0 | 0 | 75.0% | 32.7s |
| `src/core/canonical.ts` | `tests/canonical.test.ts` | vitest | 39 | 39 | 0 | 0 | 0 | 100.0% | 17.2s |
| `src/core/compare.ts` | `tests/compare.test.ts` | vitest | 86 | 86 | 0 | 0 | 0 | 100.0% | 18.6s |
| `src/core/bundle.ts` | `tests/bundle.test.ts` | vitest | 78 | 76 | 2 | 0 | 0 | 97.4% | 19.3s |
| `src/core/args.ts` | `tests/args.test.ts` | vitest | 374 | 273 | 80 | 15 | 6 | 76.0% | 49.8s |

## `src/core/scope.ts`

Survivors:

- line 14:10 — ConditionalExpression → `true`
- line 14:10 — EqualityOperator → `scope.deny.length >= 0`

## `src/core/glob.ts`

Survivors:

- line 11:50 — MethodExpression → `segment`
- line 29:57 — BlockStatement → `{}`
- line 30:16 — StringLiteral → `""`
- line 4:21 — StringLiteral → `""`

## `src/core/canonical.ts`

No survivors.

## `src/core/compare.ts`

No survivors.

## `src/core/bundle.ts`

Survivors:

- line 47:17 — StringLiteral → `"Stryker was here!"`
- line 99:42 — StringLiteral → `""`

## `src/core/args.ts`

Survivors:

- line 43:36 — ArrayDeclaration → `["Stryker was here"]`
- line 50:36 — ConditionalExpression → `true`
- line 50:46 — StringLiteral → `""`
- line 58:11 — ConditionalExpression → `true`
- line 76:20 — OptionalChaining → `current.commands.find`
- line 78:56 — ArrayDeclaration → `["Stryker was here"]`
- line 89:10 — ConditionalExpression → `false`
- line 89:10 — MethodExpression → `name.endsWith("-")`
- line 90:20 — OptionalChaining → `current.commands.find`
- line 90:56 — ConditionalExpression → `true`
- line 90:56 — EqualityOperator → `command.name !== name`
- line 91:10 — ConditionalExpression → `false`
- line 106:15 — BooleanLiteral → `true`
- line 107:18 — BooleanLiteral → `true`
- line 111:10 — ConditionalExpression → `false`
- line 111:20 — StringLiteral → `""`
- line 111:26 — BlockStatement → `{}`
- line 112:21 — MethodExpression → `argv`
- line 125:12 — ConditionalExpression → `false`
- line 162:32 — ConditionalExpression → `true`
- …and 60 more


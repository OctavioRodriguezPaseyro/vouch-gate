# Code mutation results

Generated at 2026-12-05T18:27:38.638Z with StrykerJS 10.1.1, vitest runner (concurrency 4).

| File | Tests | Runner | Mutants | Killed | Survived | No coverage | Timeout/error | Score | Time |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `src/core/scope.ts` | `tests/scope.test.ts` | vitest | 22 | 20 | 2 | 0 | 0 | 90.9% | 12.8s |
| `src/core/glob.ts` | `tests/glob.test.ts` | vitest | 16 | 12 | 4 | 0 | 0 | 75.0% | 42.2s |
| `src/core/canonical.ts` | `tests/canonical.test.ts` | vitest | 39 | 39 | 0 | 0 | 0 | 100.0% | 8.6s |
| `src/core/compare.ts` | `tests/compare.test.ts` | vitest | 86 | 86 | 0 | 0 | 0 | 100.0% | 22.8s |
| `src/core/bundle.ts` | `tests/bundle.test.ts` | vitest | 78 | 76 | 2 | 0 | 0 | 97.4% | 24.4s |
| `src/core/args.ts` | `tests/args.test.ts` | vitest | 374 | 273 | 80 | 15 | 6 | 76.0% | 65.5s |

## `src/core/scope.ts`

Survivors:

- line 13:9 — ConditionalExpression → `true`
- line 13:9 — EqualityOperator → `scope.deny.length >= 0`

## `src/core/glob.ts`

Survivors:

- line 10:49 — MethodExpression → `segment`
- line 28:56 — BlockStatement → `{}`
- line 29:15 — StringLiteral → `""`
- line 3:20 — StringLiteral → `""`

## `src/core/canonical.ts`

No survivors.

## `src/core/compare.ts`

No survivors.

## `src/core/bundle.ts`

Survivors:

- line 46:16 — StringLiteral → `"Stryker was here!"`
- line 98:41 — StringLiteral → `""`

## `src/core/args.ts`

Survivors:

- line 42:35 — ArrayDeclaration → `["Stryker was here"]`
- line 49:35 — ConditionalExpression → `true`
- line 49:45 — StringLiteral → `""`
- line 57:10 — ConditionalExpression → `true`
- line 75:19 — OptionalChaining → `current.commands.find`
- line 77:55 — ArrayDeclaration → `["Stryker was here"]`
- line 88:9 — ConditionalExpression → `false`
- line 88:9 — MethodExpression → `name.endsWith("-")`
- line 89:19 — OptionalChaining → `current.commands.find`
- line 89:55 — ConditionalExpression → `true`
- line 89:55 — EqualityOperator → `command.name !== name`
- line 90:9 — ConditionalExpression → `false`
- line 105:14 — BooleanLiteral → `true`
- line 106:17 — BooleanLiteral → `true`
- line 110:9 — ConditionalExpression → `false`
- line 110:19 — StringLiteral → `""`
- line 110:25 — BlockStatement → `{}`
- line 111:20 — MethodExpression → `argv`
- line 124:11 — ConditionalExpression → `false`
- line 161:31 — ConditionalExpression → `true`
- …and 60 more


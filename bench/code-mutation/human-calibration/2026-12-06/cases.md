# Cross-pilot human calibration — five cases

Frozen: 2026-12-06

This is a blind calibration sample. Do not read `labels-ai.json` or the prior AI reports until you have completed and hashed `responses.json`.

The references at the end of each case are for post-unblinding provenance. Use the source/test context in this packet before hashing; do not open the pilot reports early.

`runner_outcome` is frozen. Answer `behavior_change` and `contract_scope` for every case. For case D, also answer `timeout_origin`.

## Case A

**Target:** `antfu/utils#57`  
**Location:** `src/array.ts:155:7-155:15`  
**Mutator:** `EqualityOperator`  
**Replacement:** `step >= 0`  
**Runner outcome (frozen):** `Survived`

**Contract question:** After `step = step || 1`, does changing `step > 0` to `step >= 0` change the observable output of `range()` for any input?

```ts
   150 |   const arr: number[] = []
   151 |   // A zero step would never advance; keep the historical fallback of 1.
   152 |   // Respect the step's direction so a negative step counts down instead of
   153 |   // looping forever (e.g. `range(1, 5, -1)` is empty, `range(5, 1, -1)` counts down).
   154 |   step = step || 1
>  155 |   if (step > 0) {
   156 |     for (let current = start; current < stop; current += step)
   157 |       arr.push(current)
   158 |   }
   159 |   else {
   160 |     for (let current = start; current > stop; current += step)
   161 |       arr.push(current)
   162 |   }
```

Covered by tests:

- `src/array.test.ts` — range

References:

- `src/array.ts`
- `src/array.test.ts`
- `bench/code-mutation/snapshots/2026-12-06-external-antfu-utils.md`

Response fields: `behavior_change`, `contract_scope`, `justification`, `reproduction`.

## Case B

**Target:** `unjs/consola#471`  
**Location:** `src/utils/error.ts:16:7-16:69`  
**Mutator:** `ConditionalExpression`  
**Replacement:** `true`  
**Runner outcome (frozen):** `Survived`

**Contract question:** Does replacing the whole `if` condition with `true` change parsing for a stack whose first line is already a real frame?

```ts
    12 |   const rawLines = stack.split("\n");
    13 |   const messageLines = message.split("\n");
    14 | 
    15 |   let headerLines = 0;
>   16 |   if (rawLines.length > 0 && !STACK_FRAME_RE.test(rawLines[0] ?? "")) {
    17 |     headerLines = 1;
    18 |     while (
    19 |       headerLines < messageLines.length &&
    20 |       headerLines < rawLines.length &&
    21 |       (rawLines[headerLines] === messageLines[headerLines] ||
    22 |         !STACK_FRAME_RE.test(rawLines[headerLines] ?? ""))
    23 |     ) {
    24 |       headerLines++;
    25 |     }
    26 |   }
```

Covered by tests:

- `test/consola.test.ts` — consola preserves captured stack frames when error message is enriched with extra lines
- `test/consola.test.ts` — consola strips all multiline error header lines including fake frame prefixes in original message

References:

- `src/utils/error.ts`
- `test/consola.test.ts`
- `bench/code-mutation/snapshots/2026-12-06-external-consola.md`

Response fields: `behavior_change`, `contract_scope`, `justification`, `reproduction`.

## Case C

**Target:** `unjs/consola#471`  
**Location:** `src/utils/error.ts:28:17-29:24`  
**Mutator:** `MethodExpression`  
**Replacement:** `rawLines`  
**Runner outcome (frozen):** `Survived`

**Contract question:** Does removing `.slice(headerLines)` change the parsed stack output for a normal error whose first line is a message header?

```ts
    26 |   }
    27 | 
>   28 |   const lines = rawLines
>   29 |     .slice(headerLines)
    30 |     .map((l) => l.trim().replace("file://", "").replace(cwd, ""));
    31 | 
    32 |   return lines;
```

Covered by tests:

- `test/consola.test.ts` — consola preserves captured stack frames when error message is enriched with extra lines
- `test/consola.test.ts` — consola strips all multiline error header lines including fake frame prefixes in original message

References:

- `src/utils/error.ts`
- `test/consola.test.ts`
- `bench/code-mutation/snapshots/2026-12-06-external-consola.md`

Response fields: `behavior_change`, `contract_scope`, `justification`, `reproduction`.

## Case D

**Target:** `antfu/utils#57`  
**Location:** `src/array.ts:156:47-156:62`  
**Mutator:** `AssignmentOperator`  
**Replacement:** `current -= step`  
**Runner outcome (frozen):** `Timeout`

**Contract question:** Does `current -= step` in the positive loop cause a reproducible non-termination for a tested input? Is this mutation-induced, infrastructure-induced, or unknown?

```ts
   154 |   step = step || 1
   155 |   if (step > 0) {
>  156 |     for (let current = start; current < stop; current += step)
   157 |       arr.push(current)
   158 |   }
   159 |   else {
   160 |     for (let current = start; current > stop; current += step)
   161 |       arr.push(current)
   162 |   }
```

Covered by tests:

- `src/array.test.ts` — range
- `src/array.test.ts` — partition
- `src/array.test.ts` — filterInPlace

References:

- `src/array.ts`
- `src/array.test.ts`
- `bench/code-mutation/snapshots/2026-12-06-external-antfu-utils.md`

Response fields: `behavior_change`, `contract_scope`, `timeout_origin`, `justification`, `reproduction`.

## Case E

**Target:** `unjs/ufo#335`  
**Location:** `src/utils.ts:333:53-333:59`  
**Mutator:** `Regex`  
**Replacement:** `/\/+/`  
**Runner outcome (frozen):** `Survived`

**Contract question:** Removing the `^` anchor changes which slashes are collapsed. Is there a plausible URL where this changes observable `withoutBase` behavior within the PR's security contract?

```ts
   331 |   // Collapse leading slashes to prevent protocol-relative URL injection
   332 |   // e.g. withoutBase("/legacy//evil.com", "/legacy") must not return "//evil.com"
>  333 |   const trimmed = input.slice(_base.length).replace(/^\/+/, "");
   334 |   return "/" + trimmed;
```

Covered by tests:

- `test/base.test.ts` — withoutBase "/legacy//evil.com"-"/legacy"
- `test/base.test.ts` — withoutBase "/legacy///evil.com"-"/legacy"
- `test/base.test.ts` — withoutBase "/api?test"-"/api"

References:

- `src/utils.ts`
- `test/base.test.ts`
- `bench/code-mutation/snapshots/2026-12-05-external-ufo.md`

Response fields: `behavior_change`, `contract_scope`, `justification`, `reproduction`.


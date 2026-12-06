# Mutation evidence review — github.com/unjs/consola

**Subject:** `github.com/unjs/consola` at `f41af52c40b95634e1b84ffa013b1f57fc385ab2` (base `c47faac1738b7383971c6c20b5a34ffa15e7cc3b`)  
**Source:** `src/utils/error.ts`  
**Tests:** `test/consola.test.ts`  
**Execution:** `b35f3608-1a7f-408f-9394-a45e0710fa50`  
**Adapter:** `vouch-diff-scoped-stryker` 0.3.0 at `af3a3b0ef6f9ac575e067c9a60dd4483707907be`  
**Adjudication:** `provisional_ai`; human calibration `pending`

This is a derived review view. The external check computes `mutation_policy_result` and `execution_completeness`; this document shows the evidence and the provisional adjudication. It is not human review.

## Full denominator

| Metric | Value |
| --- | ---: |
| Mutants | 37 |
| Killed | 15 |
| Survived | 18 |
| No coverage | 2 |
| Timeout | 2 |
| Error | 0 |
| Ignored | 0 |

## Survivors

### Survivor 0 — Regex

- Location: `src/utils/error.ts:3:24-3:35`
- Fingerprint: `9e5b7441bdb217804a553124c953cc2c9194b93f97fe2656d59428c3dbbecfee`
- Original: `const STACK_FRAME_RE = /^\s*at\s+/;`
- Replacement: `/\s*at\s+/`
- Execution result: `Survived`
- Tests: test/consola.test.ts
- Adjudication: `non_equivalent` / `in_scope`
- Reviewer agreement: behavior `agreed`, scope `agreed`
- Rationale: Without the `^` anchor, a header containing ` at ` (e.g. `Error: failed at startup`) is misclassified as a frame, so the header is not stripped and appears in the output.
- Human calibration: `pending`

### Survivor 3 — Regex

- Location: `src/utils/error.ts:3:24-3:35`
- Fingerprint: `ede5f6ab3ba2fce3a4043b75fcf5633208886ace878af662684b092388fca8a4`
- Original: `const STACK_FRAME_RE = /^\s*at\s+/;`
- Replacement: `/^\s*at\s/`
- Execution result: `Survived`
- Tests: test/consola.test.ts
- Adjudication: `equivalent` / `in_scope`
- Reviewer agreement: behavior `agreed`, scope `agreed`
- Rationale: The regex is only used with `.test()`, and the plus quantifier versus a single whitespace match both succeed whenever at least one whitespace follows `at`, so behavior is unchanged.
- Human calibration: `pending`

### Survivor 7 — ConditionalExpression

- Location: `src/utils/error.ts:16:7-16:69`
- Fingerprint: `8fe8c73287a238d59699e6db2660897d5170772cc1cdc84451ad0cb3beda9747`
- Original: `if (rawLines.length > 0 && !STACK_FRAME_RE.test(rawLines[0] ?? "")) {`
- Replacement: `true`
- Execution result: `Survived`
- Tests: test/consola.test.ts — consola preserves captured stack frames when error message is enriched with extra lines; test/consola.test.ts — consola strips all multiline error header lines including fake frame prefixes in original message
- Adjudication: `non_equivalent` / `in_scope`
- Reviewer agreement: behavior `disagreed`, scope `agreed`
- Rationale: A: For a headerless stack (`    at foo` then `    at bar`) with message `x`, the original returns both frames while the always-true test sets headerLines=1 and drops the first real frame. B: rawLines is produced by String.split and always has at least one element, so rawLines.length > 0 is always true and replacing it with true leaves the condition and output unchanged. Final: non_equivalent/in_scope; behavior agreement disagreed, scope agreement agreed.
- Human calibration: `pending`

### Survivor 8 — ConditionalExpression

- Location: `src/utils/error.ts:16:7-16:69`
- Fingerprint: `6a054a9451dcc29fdbd45f254b7663be7475c39df7b42a98c90fcf7d4de9de98`
- Original: `if (rawLines.length > 0 && !STACK_FRAME_RE.test(rawLines[0] ?? "")) {`
- Replacement: `false`
- Execution result: `Survived`
- Tests: test/consola.test.ts — consola preserves captured stack frames when error message is enriched with extra lines; test/consola.test.ts — consola strips all multiline error header lines including fake frame prefixes in original message
- Adjudication: `non_equivalent` / `in_scope`
- Reviewer agreement: behavior `agreed`, scope `agreed`
- Rationale: For a normal stack (`Error: failed` then `    at foo`) with message `failed`, the original returns only the frame while the false test keeps the `Error: failed` header.
- Human calibration: `pending`

### Survivor 9 — LogicalOperator

- Location: `src/utils/error.ts:16:7-16:69`
- Fingerprint: `ee7b45c88abb61472dc3740c01c15c9258a5cab224d49559ca4b8037cb531538`
- Original: `if (rawLines.length > 0 && !STACK_FRAME_RE.test(rawLines[0] ?? "")) {`
- Replacement: `rawLines.length > 0 || !STACK_FRAME_RE.test(rawLines[0] ?? "")`
- Execution result: `Survived`
- Tests: test/consola.test.ts — consola preserves captured stack frames when error message is enriched with extra lines; test/consola.test.ts — consola strips all multiline error header lines including fake frame prefixes in original message
- Adjudication: `non_equivalent` / `in_scope`
- Reviewer agreement: behavior `agreed`, scope `agreed`
- Rationale: Since `rawLines.length > 0` is always true the OR test is always true, so for a headerless stack (`    at foo` then `    at bar`) it enters the branch and drops the first real frame.
- Human calibration: `pending`

### Survivor 10 — ConditionalExpression

- Location: `src/utils/error.ts:16:7-16:26`
- Fingerprint: `10e423e5faad0c87b9191a6f8d03f76a4645edef933fd711c7d4fe1c7c8b4f65`
- Original: `if (rawLines.length > 0 && !STACK_FRAME_RE.test(rawLines[0] ?? "")) {`
- Replacement: `true`
- Execution result: `Survived`
- Tests: test/consola.test.ts — consola preserves captured stack frames when error message is enriched with extra lines; test/consola.test.ts — consola strips all multiline error header lines including fake frame prefixes in original message
- Adjudication: `equivalent` / `in_scope`
- Reviewer agreement: behavior `agreed`, scope `agreed`
- Rationale: Replacing only `rawLines.length > 0` with true is unobservable because `split` always yields at least one line, so the test is equivalent to the same `!STACK_FRAME_RE.test(...)` check.
- Human calibration: `pending`

### Survivor 11 — EqualityOperator

- Location: `src/utils/error.ts:16:7-16:26`
- Fingerprint: `d08d6590d6408a3d73fb1f5037a402863981d54281cc02618c88eff4c94d61b5`
- Original: `if (rawLines.length > 0 && !STACK_FRAME_RE.test(rawLines[0] ?? "")) {`
- Replacement: `rawLines.length >= 0`
- Execution result: `Survived`
- Tests: test/consola.test.ts — consola preserves captured stack frames when error message is enriched with extra lines; test/consola.test.ts — consola strips all multiline error header lines including fake frame prefixes in original message
- Adjudication: `equivalent` / `in_scope`
- Reviewer agreement: behavior `agreed`, scope `agreed`
- Rationale: `rawLines.length >= 0` is always true, so the condition is unchanged because `split` guarantees at least one line.
- Human calibration: `pending`

### Survivor 12 — EqualityOperator

- Location: `src/utils/error.ts:16:7-16:26`
- Fingerprint: `6d720536b51c8b3800d43a7613f6c2957112c5c97a1bfbe321743242500f8b7e`
- Original: `if (rawLines.length > 0 && !STACK_FRAME_RE.test(rawLines[0] ?? "")) {`
- Replacement: `rawLines.length <= 0`
- Execution result: `Survived`
- Tests: test/consola.test.ts — consola preserves captured stack frames when error message is enriched with extra lines; test/consola.test.ts — consola strips all multiline error header lines including fake frame prefixes in original message
- Adjudication: `non_equivalent` / `in_scope`
- Reviewer agreement: behavior `agreed`, scope `agreed`
- Rationale: `rawLines.length <= 0` is always false because `split` yields at least one line, so the branch never runs and headers such as `Error: failed` are never stripped.
- Human calibration: `pending`

### Survivor 13 — BooleanLiteral

- Location: `src/utils/error.ts:16:30-16:69`
- Fingerprint: `2975bd832fdef93add11f094245abb9527c9391347487b44c96b67d07e7bce57`
- Original: `if (rawLines.length > 0 && !STACK_FRAME_RE.test(rawLines[0] ?? "")) {`
- Replacement: `STACK_FRAME_RE.test(rawLines[0] ?? "")`
- Execution result: `Survived`
- Tests: test/consola.test.ts — consola preserves captured stack frames when error message is enriched with extra lines; test/consola.test.ts — consola strips all multiline error header lines including fake frame prefixes in original message
- Adjudication: `non_equivalent` / `in_scope`
- Reviewer agreement: behavior `agreed`, scope `agreed`
- Rationale: Removing the negation runs the branch only for frame-first stacks, so a normal stack (`Error: failed` then `    at foo`) now returns the `Error: failed` header instead of stripping it.
- Human calibration: `pending`

### Survivor 14 — LogicalOperator

- Location: `src/utils/error.ts:16:51-16:68`
- Fingerprint: `a546e4c455fdd7e96ecd4dd5fab99356f47930623fb67266f59cea5430ae6130`
- Original: `if (rawLines.length > 0 && !STACK_FRAME_RE.test(rawLines[0] ?? "")) {`
- Replacement: `rawLines[0] && ""`
- Execution result: `Survived`
- Tests: test/consola.test.ts — consola preserves captured stack frames when error message is enriched with extra lines; test/consola.test.ts — consola strips all multiline error header lines including fake frame prefixes in original message
- Adjudication: `non_equivalent` / `in_scope`
- Reviewer agreement: behavior `agreed`, scope `agreed`
- Rationale: For a non-empty first line the `&&` mutation yields an empty string, making the test always true, so a headerless stack (`    at foo` then `    at bar`) loses its first frame.
- Human calibration: `pending`

### Survivor 16 — BlockStatement

- Location: `src/utils/error.ts:16:71-26:4`
- Fingerprint: `30aaf7fe5dfbb66493956fd88c1ea0fdcc373352abb75ff0fb0b7677f8938ed7`
- Original: `if (rawLines.length > 0 && !STACK_FRAME_RE.test(rawLines[0] ?? "")) {`
- Replacement: `{}`
- Execution result: `Survived`
- Tests: test/consola.test.ts — consola preserves captured stack frames when error message is enriched with extra lines; test/consola.test.ts — consola strips all multiline error header lines including fake frame prefixes in original message
- Adjudication: `non_equivalent` / `in_scope`
- Reviewer agreement: behavior `agreed`, scope `agreed`
- Rationale: Emptying the if body leaves headerLines=0, so a normal stack (`Error: failed` then `    at foo`) keeps the `Error: failed` header instead of stripping it.
- Human calibration: `pending`

### Survivor 19 — ConditionalExpression

- Location: `src/utils/error.ts:19:7-20:36`
- Fingerprint: `7ba8a5a5523aa09a5712685cb915c51aab79d322b4cd946bb970af0d3d3716fd`
- Original: `headerLines < messageLines.length &&`
- Replacement: `true`
- Execution result: `Survived`
- Tests: test/consola.test.ts — consola preserves captured stack frames when error message is enriched with extra lines; test/consola.test.ts — consola strips all multiline error header lines including fake frame prefixes in original message
- Adjudication: `non_equivalent` / `in_scope`
- Reviewer agreement: behavior `agreed`, scope `agreed`
- Rationale: Removing both loop bounds lets the loop pass the end of a one-line stack (`Error: a` with message `a`, as produced when `Error.stackTraceLimit=0`), where `undefined === undefined` keeps it looping forever instead of returning an empty array.
- Human calibration: `pending`

### Survivor 20 — LogicalOperator

- Location: `src/utils/error.ts:19:7-20:36`
- Fingerprint: `d967dd558c720757aac32499bfcdf4c6e41d4f9d3523f641b8442edee7b35c25`
- Original: `headerLines < messageLines.length &&`
- Replacement: `headerLines < messageLines.length || headerLines < rawLines.length`
- Execution result: `Survived`
- Tests: test/consola.test.ts — consola preserves captured stack frames when error message is enriched with extra lines; test/consola.test.ts — consola strips all multiline error header lines including fake frame prefixes in original message
- Adjudication: `non_equivalent` / `in_scope`
- Reviewer agreement: behavior `agreed`, scope `agreed`
- Rationale: Replacing the first `&&` with `||` lets the loop continue past the message-length bound, so for stack lines `Error: a`, `b`, `    at foo` with message `a` the non-frame line `b` is stripped while the original keeps it.
- Human calibration: `pending`

### Survivor 21 — ConditionalExpression

- Location: `src/utils/error.ts:19:7-19:40`
- Fingerprint: `302f40a8cf9eeefad56d37dbff3ba97c18fe7f19043936fe2e8f158543f6ed38`
- Original: `headerLines < messageLines.length &&`
- Replacement: `true`
- Execution result: `Survived`
- Tests: test/consola.test.ts — consola preserves captured stack frames when error message is enriched with extra lines; test/consola.test.ts — consola strips all multiline error header lines including fake frame prefixes in original message
- Adjudication: `non_equivalent` / `in_scope`
- Reviewer agreement: behavior `agreed`, scope `agreed`
- Rationale: Removing the message-length bound over-strips non-frame lines, so for stack lines `Error: a`, `b`, `    at foo` with message `a` the result is only `at foo` instead of `b` and `at foo`.
- Human calibration: `pending`

### Survivor 22 — EqualityOperator

- Location: `src/utils/error.ts:19:7-19:40`
- Fingerprint: `1f06af387aec74452ac1701319d02aeef7525ee8be680171a79ed4cb66db580d`
- Original: `headerLines < messageLines.length &&`
- Replacement: `headerLines <= messageLines.length`
- Execution result: `Survived`
- Tests: test/consola.test.ts — consola preserves captured stack frames when error message is enriched with extra lines; test/consola.test.ts — consola strips all multiline error header lines including fake frame prefixes in original message
- Adjudication: `non_equivalent` / `in_scope`
- Reviewer agreement: behavior `agreed`, scope `agreed`
- Rationale: Changing `<` to `<=` allows one extra iteration, so for stack lines `Error: a`, `b`, `    at foo` with message `a` the line `b` is stripped while the original preserves it.
- Human calibration: `pending`

### Survivor 24 — ConditionalExpression

- Location: `src/utils/error.ts:20:7-20:36`
- Fingerprint: `7475b9ab847ccb7707f021729ac016d9b4aaaf68884545241c347e7595e3ecff`
- Original: `headerLines < rawLines.length &&`
- Replacement: `true`
- Execution result: `Survived`
- Tests: test/consola.test.ts — consola preserves captured stack frames when error message is enriched with extra lines; test/consola.test.ts — consola strips all multiline error header lines including fake frame prefixes in original message
- Adjudication: `equivalent` / `in_scope`
- Reviewer agreement: behavior `agreed`, scope `agreed`
- Rationale: The raw-length bound can only become false at `headerLines >= rawLines.length`, where extra iterations still make `slice` return the empty array, so behavior is unchanged.
- Human calibration: `pending`

### Survivor 25 — EqualityOperator

- Location: `src/utils/error.ts:20:7-20:36`
- Fingerprint: `f34a8a0aece9b4b08384c6a7b75b8c783f7dc56e7ddb407cf8bab8687bbb3cbf`
- Original: `headerLines < rawLines.length &&`
- Replacement: `headerLines <= rawLines.length`
- Execution result: `Survived`
- Tests: test/consola.test.ts — consola preserves captured stack frames when error message is enriched with extra lines; test/consola.test.ts — consola strips all multiline error header lines including fake frame prefixes in original message
- Adjudication: `equivalent` / `in_scope`
- Reviewer agreement: behavior `agreed`, scope `agreed`
- Rationale: `<=` differs only at `headerLines == rawLines.length`, where further iterations only consume past-the-end lines and the returned slice is empty either way, so behavior is unchanged.
- Human calibration: `pending`

### Survivor 36 — MethodExpression

- Location: `src/utils/error.ts:28:17-29:24`
- Fingerprint: `dc6e50502f4025496965792ce49564bcae450bc168f2dcb8b685f72ad6fa4592`
- Original: `const lines = rawLines`
- Replacement: `rawLines`
- Execution result: `Survived`
- Tests: test/consola.test.ts — consola preserves captured stack frames when error message is enriched with extra lines; test/consola.test.ts — consola strips all multiline error header lines including fake frame prefixes in original message
- Adjudication: `non_equivalent` / `in_scope`
- Reviewer agreement: behavior `agreed`, scope `agreed`
- Rationale: Removing `.slice(headerLines)` keeps every line, so a normal stack (`Error: failed` then `    at foo`) returns the `Error: failed` header instead of only the frames.
- Human calibration: `pending`

## No coverage

### No coverage 15 — StringLiteral

- Location: `src/utils/error.ts:16:66-16:68`
- Fingerprint: `896f731af809a99216989db591ac409acb4c552c9d30c44223b7a85c58471b15`
- Original: `if (rawLines.length > 0 && !STACK_FRAME_RE.test(rawLines[0] ?? "")) {`
- Replacement: `"Stryker was here!"`
- Execution result: `NoCoverage` (not a pass)
- Tests: test/consola.test.ts

### No coverage 33 — StringLiteral

- Location: `src/utils/error.ts:22:55-22:57`
- Fingerprint: `561c1a138c9cadd521cae8c5007d5174258df63255a4598f53f063df93c2bd1a`
- Original: `!STACK_FRAME_RE.test(rawLines[headerLines] ?? ""))`
- Replacement: `"Stryker was here!"`
- Execution result: `NoCoverage` (not a pass)
- Tests: test/consola.test.ts

## Timeouts

### Timeout 34 — BlockStatement

- Location: `src/utils/error.ts:23:7-25:6`
- Fingerprint: `1f0414f5a506ab704c02ab478470e88037e71400e5a31355d29e0894713a0156`
- Original: `) {`
- Replacement: `{}`
- Execution result: `Timeout` (incomplete evaluation, not a pass)
- Tests: test/consola.test.ts — consola strips all multiline error header lines including fake frame prefixes in original message

### Timeout 35 — UpdateOperator

- Location: `src/utils/error.ts:24:7-24:20`
- Fingerprint: `fcd3ee6c3b2ff9ba71001db39dd2ebad763a664f8a76793ea6b3ce72284e72b8`
- Original: `headerLines++;`
- Replacement: `headerLines--`
- Execution result: `Timeout` (incomplete evaluation, not a pass)
- Tests: test/consola.test.ts — consola strips all multiline error header lines including fake frame prefixes in original message

## Test selection

- Mode: `auto`
- Executed files: `test/consola.test.ts`
- Covered files: `test/consola.test.ts`
- Selected tests: 2 / 5
- Unnecessary tests: 3
- Mutants with coverage: 30
- Mutants without coverage: 2

## Integrity

- Artifact SHA-256: `80bd1aece9c0e44d31fc04f817f7fd3bbb16cedb0552b39c17f5a4328f7b36e3`
- Semantic digest: `b29e6f4ffd82546cc4e43d4fdbac30b6f8e3242d226de5e76fec5266bbea4489`
- Execution ID: `b35f3608-1a7f-408f-9394-a45e0710fa50`

The Markdown file is a derived view and is not part of the anchored evidence. Open the normalized JSON and the anchor for the authoritative package.


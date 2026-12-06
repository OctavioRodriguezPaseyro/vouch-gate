# Mutation evidence review — github.com/antfu/utils

**Subject:** `github.com/antfu/utils` at `dbeb1ea0004c977c30d29b531088d60f91dfbec0` (base `91f8cf73bebddae8f7ebcac82e47c9bcba9805e2`)  
**Source:** `src/array.ts`  
**Tests:** `src/array.test.ts`  
**Execution:** `48a08e69-3d65-49a9-bb08-28a7ada1fbec`  
**Adapter:** `vouch-diff-scoped-stryker` 0.3.0 at `20c9b2b2af33827cd6abbcbbb7b5e6c31374eb2c`  
**Adjudication:** `provisional_ai`; human calibration `pending`

This is a derived review view. The external check computes `mutation_policy_result` and `execution_completeness`; this document shows the evidence and the provisional adjudication. It is not human review.

## Full denominator

| Metric | Value |
| --- | ---: |
| Mutants | 18 |
| Killed | 13 |
| Survived | 1 |
| No coverage | 0 |
| Timeout | 4 |
| Error | 0 |
| Ignored | 0 |

## Survivors

### Survivor 5 — EqualityOperator

- Location: `src/array.ts:155:7-155:15`
- Fingerprint: `6a50b850af13ab53d5ce41b44843da966812b1b58836ab0391b547f794590364`
- Original: `if (step > 0) {`
- Replacement: `step >= 0`
- Execution result: `Survived`
- Tests: src/array.test.ts — range; src/array.test.ts — partition; src/array.test.ts — filterInPlace
- Adjudication: `equivalent` / `in_scope`
- Reviewer agreement: behavior `agreed`, scope `agreed`
- Rationale: After `step = step || 1`, step can never be 0, -0, or NaN; `step > 0` and `step >= 0` therefore choose the same branch. Both independent reviews agreed.
- Human calibration: `pending`

## No coverage

None.

## Timeouts

### Timeout 10 — EqualityOperator

- Location: `src/array.ts:156:31-156:45`
- Fingerprint: `78c4440c9d1686949c30d8a1e31f2f12738b399bca5b5d7deeb3159519030f6e`
- Original: `for (let current = start; current < stop; current += step)`
- Replacement: `current >= stop`
- Execution result: `Timeout` (incomplete evaluation, not a pass)
- Tests: src/array.test.ts — range; src/array.test.ts — partition; src/array.test.ts — filterInPlace

### Timeout 11 — AssignmentOperator

- Location: `src/array.ts:156:47-156:62`
- Fingerprint: `b08cc76c0acac6254b9182e77efc74d11995b17ce47d181f52965f2e0f47dcd0`
- Original: `for (let current = start; current < stop; current += step)`
- Replacement: `current -= step`
- Execution result: `Timeout` (incomplete evaluation, not a pass)
- Tests: src/array.test.ts — range; src/array.test.ts — partition; src/array.test.ts — filterInPlace

### Timeout 15 — EqualityOperator

- Location: `src/array.ts:160:31-160:45`
- Fingerprint: `be8e4368ac6d461c15e48a442a9cae2999631a4a79b65371e02f73e85be8330a`
- Original: `for (let current = start; current > stop; current += step)`
- Replacement: `current <= stop`
- Execution result: `Timeout` (incomplete evaluation, not a pass)
- Tests: src/array.test.ts — range

### Timeout 16 — AssignmentOperator

- Location: `src/array.ts:160:47-160:62`
- Fingerprint: `50302af049db5284922093c3b76157b5422e1e4bc67932c7f68ef2b420339c3c`
- Original: `for (let current = start; current > stop; current += step)`
- Replacement: `current -= step`
- Execution result: `Timeout` (incomplete evaluation, not a pass)
- Tests: src/array.test.ts — range

## Test selection

- Mode: `auto`
- Executed files: `src/array.test.ts`, `src/math.test.ts`, `src/promise.test.ts`
- Covered files: `src/array.test.ts`
- Selected tests: 3 / 14
- Unnecessary tests: 11
- Mutants with coverage: 18
- Mutants without coverage: 0

## Integrity

- Artifact SHA-256: `bbd92b179cc5d2c63648f2aa68bceeb2705e19b07017d17d3870eda68cfde14b`
- Semantic digest: `a0bff117ce95a100fd95dfec0126914b3683993033b52d59e11964b7b81d4e00`
- Execution ID: `48a08e69-3d65-49a9-bb08-28a7ada1fbec`

The Markdown file is a derived view and is not part of the anchored evidence. Open the normalized JSON and the anchor for the authoritative package.


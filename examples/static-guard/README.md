# Static check that ignores comments and strings

A text-level guard search accepts a guard hidden in a comment or string literal
(the `TOOLS-PROD-001` failure mode in the Presencia Soberana pilot). This
example shows the minimum pattern:

1. `.vouch/checks/prod-guard.mjs` strips comments and string literals before
   looking for the executable guard call.
2. `.vouch/fixtures/good.mjs` calls `assertProdGuard(...)` in code.
3. `.vouch/fixtures/bad.mjs` has no guard.
4. `.vouch/fixtures/comment-guard.mjs` contains guard-looking text **only** in
   comments and a string: a naive grep would pass, the calibrated check fails.

The claim declares both bad fixtures under `calibration.cases` with
`expect.code: GUARD_MISSING`, so calibration proves the check rejects the
comment-only guard. For real languages, prefer a parser/AST over ad-hoc
stripping; the calibration fixtures stay the same.

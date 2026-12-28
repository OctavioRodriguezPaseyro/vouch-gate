# Writing claims

A claim is the theorem. The check is the proof. The gate is the kernel.

If the claim is vague, no amount of tooling helps. The hardest part of Vouch is writing a statement that is specific enough to fail.

## The test of a good claim

A good claim:

1. Describes one property, not a feature.
2. Is falsifiable: you can describe an observation that would make it false.
3. Names its universe: which rows, endpoints, pages, or files?
4. Has a deterministic check, or an explicit tolerance.
5. States what it assumes and what it does not cover.

Bad:

> The dashboard is correct.

Better:

> For every published role in the 1985–2025 corpus, the dashboard total equals the sum of that role’s recorded sessions, and the number of roles with no session record is shown as coverage.

That claim can fail. It has a universe, an equation, and a coverage condition.

## Examples by domain

### Data invariant

> Every published order has `placedAt` with a declared precision, and year-only dates have no day or month.

Check: query the collection, count violations, write a JSON report.

### Reconciliation

> The “total revenue” number on `/dashboard` equals `SUM(amount)` for the same filter, within 0 rows and 0.01%.

Check: run both queries against a frozen snapshot; compare counts and sums; attach the diff.

### API behavior

> `GET /api/orders/:unknownId` returns 404 with a JSON body containing `error.code = NOT_FOUND`.

Check: a pytest/Jest test with one known-good ID and one unknown ID.

### UI state

> The account page shows the source, last-updated date, and coverage for every section that has data.

Check: Playwright assertions plus an accessibility scan; attach a screenshot.

### Report claim

> Every factual sentence in the generated report maps to a claim annotation with a source document and locator.

Check: parse the report’s claim annotations, join to the evidence store, list unbacked sentences. This is a consistency check, not a truth check.

### Process invariant

> No deployment marked `APPLIED` has a failed `BLOCKER` check.

Check: query the run collection, assert the invariant, attach the result.

## Severity

- `blocker` — the change must not merge if this fails.
- `high` — should block by default; policy may allow a waiver.
- `medium` — advisory; useful for dashboards and trends.
- `low` — hygiene; rarely worth a CI minute.

Start with three blockers, not thirty. A small set of claims that are actually trusted beats a large set that everyone ignores.

## Owner

- `human` — the claim and check are in a CODEOWNED path. The agent cannot change them in the same PR.
- `agent` — the agent may maintain the check. Do not use `agent` for blockers unless you have a strong reason.

The important asymmetry: the agent can implement against the claim, but it cannot redefine “done.”

## Always run

`always_run: true` claims are the regression set. They run on every PR, even if the agent does not select them. Use this for the invariants that must never regress: identity uniqueness, date precision, totals, access control.

Do not make everything `always_run`. The gate should finish in minutes, not hours.

## Retries and flaky checks

By default a check runs once. For a known, bounded external flake, declare an explicit N-of-M policy:

```yaml
retry:
  attempts: 3
  required_passes: 2
  on: [fail, error]
```

Every attempt is recorded in the bundle. A mixed result that meets the policy passes with `flaky: true` and a gate warning. A mixed result that does not meet it is `CHECK_FLAKY`, not a pass. Retrying is a trust-base decision; prefer fixing the check.

## Strict fields

`severity`, `owner`, and `always_run` are required in every claim. Unknown keys
are rejected, so a typo cannot silently disable a field. A declared `source` or
`sources[]` entry also requires its `sha256:` hash. After an intentional edit,
run `vouch claims rehash --write`.

## Calibration

For every blocker, provide a good baseline and at least one bad case.

Fixture-backed claims use:

- a `good` fixture where the check must pass,
- a `bad` fixture where the check must fail.

The bad case is the important one. It proves the check can detect the failure you care about. If you cannot construct a bad case, you may not understand the claim yet.

Test-backed claims often ignore `VOUCH_FIXTURE`. For those, omit `good`: the normal `vouch run` is the baseline. Use a mutant that restores the pre-fix code or applies a versioned patch, and require the test to fail:

```yaml
- id: SUPLENCIAS-001
  statement: "The weekly run does not invent seats."
  severity: blocker
  owner: human
  always_run: false
  check: "vouch test --runner jest --file __tests__/unit/services/runLegislatureSync.test.js --name 'la corrida semanal no inventa bancas' --min-tests 3"
  sources:
    - kind: test
      relation: verified_by
      path: __tests__/unit/services/runLegislatureSync.test.js
      hash: sha256:...
  calibration:
    cases:
      - name: pre-fix regression
        mutant:
          revert: 20e0970
          paths: [services/legislatureReconstruction.js]
        expect:
          failing:
            - "la corrida semanal no inventa bancas > ..."
            - "la corrida semanal no inventa bancas > ..."
```

`vouch test` runs Jest with `--json`, fails if fewer than `--min-tests` tests actually run, and emits the `failing` names. `expect.failing` requires that exact set, so a test that fails for an unrelated reason does not count. `claims import --runner jest` generates this wrapper instead of a bare `npx jest` command.

`revert` undoes the changes of that commit on the listed paths in a temporary worktree. The commit must be an ancestor of the evidence commit. A `patch` case applies `.vouch/mutants/*.patch` instead. Both forms are trust-base: the patch file is protected and changing it after `vouch run` fails with `STALE_MUTANT`.

Mutant application uses a three-way merge when the file context moved, resolving conflicts to the pre-fix side. If it still cannot apply, the case is `error` with `MUTANT_STALE`, and the gate names the case and code. `vouch mutants refresh --claim <id>` prints a current-context patch for a `revert` case; add `--write` to save it under `.vouch/mutants/` and review the change before switching the claim from `revert` to `patch`.

The test source hash covers edits to the test; the mutant covers whether the test detects the regression that motivated the fix. That is what turns “the test passes” into evidence that the test is relevant.

If the test needs environment variables, put non-secrets in the claim and reference CI values with `${NAME}`:

```yaml
env:
  NODE_OPTIONS: "--experimental-vm-modules"
  NODE_ENV: test
  REDIS_URL: "${CI_REDIS_URL:-redis://localhost:6379}"
```

`${NAME}` is expanded from the process running `vouch run`. `${NAME:-default}` uses the fallback when the variable is missing or empty, so a local run works without the CI secret. Without a fallback, a missing reference stays literal and visible. Do not commit secret values directly. `vouch test --env KEY=VALUE` can also add one-off variables for a test command.

## Static checks: comments, strings, and calibration

A guard found by raw text search is not an executable guard. In the Presencia
Soberana pilot, `TOOLS-PROD-001` could accept a comment containing a
production-guard string. Static checks must inspect **code**, either with a
parser/AST or by stripping comments and string literals first, and calibration
must prove it:

```yaml
calibration:
  good: .vouch/fixtures/good.mjs
  bad: .vouch/fixtures/bad.mjs
  cases:
    - name: missing guard
      bad: .vouch/fixtures/bad.mjs
      expect:
        code: GUARD_MISSING
    - name: guard only in comments and strings
      bad: .vouch/fixtures/comment-guard.mjs
      expect:
        code: GUARD_MISSING
```

If a bad fixture with guard-looking text in a comment still passes, the check
is calibrated on the wrong universe. A runnable example is in
[`examples/static-guard`](../examples/static-guard/).

## Assumptions and gaps

Record them in the human-owned `change.yaml`:

```yaml
assumptions:
  - "The 2020–2025 snapshot is the complete universe for this claim."
not_covered:
  - "Records without a source document are reported as CoverageGap."
trusted_base:
  - "Source snapshot, sha256:..."
```

The review will show these. A reviewer who disagrees with an assumption knows exactly what to challenge.

## Waivers

A waiver is an explicit, human-owned risk acceptance for one failed claim. It is not a way to turn a check error into a pass, and it cannot cover missing artifacts, scope, budget, stale evidence, or trust-base changes.

```yaml
# .vouch/waivers.yaml
version: 1
waivers:
  - id: W-2026-12-06-1
    claim_id: CHECK-ERRORS
    reason: "Known provider outage; fix tracked in issue #123."
    approver: "owner"
    created_at: "2026-12-06T00:00:00.000Z"
    expires_at: "2026-12-13T00:00:00.000Z"
```

- Keep `.vouch/waivers.yaml` protected; `scope.allow` must not include it.
- `policy.waivers.max_days` caps the lifetime; `require_approver` requires a named approver.
- The gate only applies a waiver to a claim with status `fail`.
- The review shows the waiver and the claim remains visibly failed; the gate result can pass with a `CLAIM_WAIVED` warning.
- Expired, too-long, unknown, duplicate, or unapproved waivers fail closed. An unused waiver is a warning.
- If the waiver file changes after `vouch run`, the gate fails with `STALE_WAIVERS`.

Do not use a waiver to hide a bad test or an uncalibrated blocker. Fix the check or remove the claim.

## Anti-patterns

- **The tautology:** “The code does what the code does.” The check imports the same function it is supposed to test.
- **The mirror:** the test asserts the implementation’s output, not the requirement.
- **The internal import:** the check imports a private function, so a safe refactor breaks the proof. Check a stable public interface instead.
- **The oracle:** the check calls the same dashboard query it is verifying, so both are wrong together.
- **The swamp:** one claim with twelve unrelated assertions. Split it.
- **The moving target:** the agent edits the claim to match the new behavior. Use a separate claim PR.
- **The green button:** a check that always exits 0. Calibration catches it.
- **The sample:** “works on the three rows I looked at.” State the sampling method and the universe.

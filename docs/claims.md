# Claims from what you already write

The fastest way to adopt Vouch is not to write a new catalog. It is to compile one from the check table, ADRs, and tests you already maintain.

## The three sources

| Source               | What it supplies                                          | Example                |
| -------------------- | --------------------------------------------------------- | ---------------------- |
| Markdown check table | ID, area, severity, description                           | `docs/checks.md`       |
| ADR block            | ID, severity, statement                                   | `docs/adr/0007-....md` |
| Test annotation      | the check command, test name, optional narrowed statement | `// @vouch claim=...`  |

A claim needs a statement and a check. The statement can come from a table or an ADR; the check comes from a test annotation or an explicit `check=` override.

## Markdown check table

The importer reads a table with an ID column and a severity column. Spanish and English headers are accepted:

```md
| ID          | Area   | Severity | Phase  | Description                            | Expected                |
| ----------- | ------ | -------- | ------ | -------------------------------------- | ----------------------- |
| EXAMPLE-001 | format | blocker  | design | `formatLabel` returns a trimmed label. | `"  Hola  "` → `"Hola"` |
```

Supported headers: `ID`, `Area`/`Área`, `Requirement`/`Requisito`, `Severity`/`Severidad`, `Phase`/`Fase`, `Description`/`Descripción`, `Expected`/`Esperado`.

## ADR block

Add a structured block to an existing ADR:

```md
<!-- vouch:claim id=API-404 severity=high area=api phase=design -->

The API returns 404 with a JSON error body for an unknown id.
<!-- /vouch:claim -->
```

The block is the statement source. The check still comes from a test annotation with the same claim ID.

## Test annotation

```js
// @vouch claim=API-404 severity=blocker test="returns 404" env="NODE_OPTIONS=--experimental-vm-modules"
test("returns 404", () => { ... });
```

Fields:

| Field       | Required | Meaning                                                            |
| ----------- | -------- | ------------------------------------------------------------------ |
| `claim`     | yes      | ID from the table or ADR                                           |
| `severity`  | no       | Overrides the catalog severity                                     |
| `statement` | no       | Narrows the catalog statement to what the test proves              |
| `test`      | no       | Test name passed to the runner (`-t`, `-k`, `--test-name-pattern`) |
| `env`       | no       | Environment prefix for the command                                 |
| `check`     | no       | Full command override; wins over inference                         |
| `always`    | no       | `true` makes the claim part of the regression set                  |
| `timeout`   | no       | Timeout in seconds                                                 |

The annotation must be on one line. Use `// @vouch` for JS/TS and `# @vouch` for Python.

## Generate and check

```bash
vouch claims import \
  --catalog docs/checks.md \
  --adr docs/adr \
  --tests __tests__ \
  --runner jest

vouch claims check \
  --catalog docs/checks.md \
  --adr docs/adr \
  --tests __tests__ \
  --runner jest
```

`import` writes `.vouch/claims.yaml` (the lock). `check` verifies the lock and its source hashes. Add `--selected` to check only the claims selected by `.vouch/change.yaml`; the GitHub Action uses that mode.

## Discover candidates first

When the repository has tests and decisions but no catalog, start with discovery instead of writing claims from scratch:

```bash
vouch claims discover                       # report only; changes nothing
vouch claims discover --json                # candidates + draft as JSON
vouch claims discover --out claims.draft.yaml
vouch claims discover --tests tests --adr docs/adr --catalog docs/checks.md --runner jest
```

Discovery reads ADR decisions, Markdown catalog rows, and tests. It reuses the importer's parsers and claim format; there is no second claim schema. Each candidate carries an explicit strength:

| Strength       | Meaning                                                             |
| -------------- | ------------------------------------------------------------------- |
| `declared`     | ADR/catalog statement plus a test annotated with the same claim id  |
| `suggested`    | Declared statement plus a test linked only by an id or path mention |
| `candidate`    | ADR decision without a `vouch:claim` block                          |
| `coverage-gap` | Declared statement with no test found                               |
| `gap`          | Test with no statement (or an annotation with no statement source)  |

Safety rules:

- Discovery never edits `.vouch/claims.yaml`, the change file, or any other trust-base file. `--out` refuses paths inside `.vouch/` and never overwrites an existing file.
- Only `declared`, `suggested`, and stated `gap` candidates become draft claims. ADR `candidate` and `coverage-gap` rows stay in the report with the human action needed.
- Inferred drafts are `owner: agent`, unselected, and (for test-only placeholders) `severity: low`. They cannot satisfy a human-owned blocker until a human rewrites and enables them.
- Test-only statements are placeholders built from test names. They describe what the test proves, not an invariant. `--include-gaps` drafts them explicitly; the default keeps them in the report only so "every test is a claim" does not become the path of least resistance.
- When the commit that added a test also changed a small number of source files, discovery proposes a `revert` mutant as a starting bad case. It is a suggestion: `vouch run` decides whether it actually fails. Replace weak mutants with deliberate fixtures.

Review the draft as you would any claim: rewrite each statement as a falsifiable invariant a human owns, then copy accepted claims into `.vouch/claims.yaml` in a separate human-reviewed change. See [`../bench/claims-discover`](../bench/claims-discover/) for the first-run measurement protocol; its author-run numbers are not independent adoption evidence.

## Inspect and maintain

```bash
vouch claims doctor
vouch claims doctor --json
vouch claims doctor --strict
vouch claims approve --claim CHECK-ERRORS
vouch claims graph --json
vouch claims rehash --claim CHECK-ERRORS          # dry run: hashes + source diff
vouch claims rehash --claim CHECK-ERRORS --write  # rewrite after review
```

`doctor` is read-only. It reports four independent dimensions per claim:

- source: resolved, changed, missing, ambiguous, or not declared;
- calibration: current, uncalibrated, stale, or error;
- lifecycle: active or superseded;
- approval: approved, pending, or stale, derived from signed approval tags.

`owner` records responsibility, not authority. A human owner is `pending` until a
valid `vouch-approval/*` tag matches the claim, policy, and check bytes. See
[`claim-approvals.md`](claim-approvals.md).

`--strict` exits non-zero when maintenance diagnostics are present. Invalid configuration, such as malformed YAML, still exits with a configuration error regardless of `--strict`.

`graph` is derived from the claim lock and its references. It does not create or update an index. Use `--dot` or `--markdown` for other output formats.

`rehash` is a dry run unless `--write` is passed. It refreshes the SHA-256 of the claim's `sources[]`, `source`, and `statement_source`, shows the old/new hash and the source diff, and refuses missing sources or conflicting hashes. `--write` changes only the matching `hash:` lines; comments, quoting, and unrelated formatting are preserved. It does not change the statement, severity, check, calibration, or ownership. Review the diff, then run `vouch validate` and commit the lock separately.

## Manual claims

Claims in the lock without a `source` or `statement_source` are treated as manual. `vouch claims import` preserves them instead of overwriting them. Use this for the rare invariant that has no existing test or ADR yet.

## Calibration is necessary, not sufficient

Calibration proves that a check fails on a known bad fixture or code mutant. It does **not** prove that the check covers every relevant defect. A check can pass a good fixture, fail the one bad fixture, and still miss another format, a timezone edge, a duplicate, or a partially corrupt row.

Use calibration as a floor, not a ceiling. Add one bad case per defect class you care about:

```yaml
calibration:
  good: .vouch/fixtures/time/good.json
  cases:
    - name: missing-precision
      bad: .vouch/fixtures/time/missing-precision.json
      expect:
        code: DATE_PRECISION_MISSING
    - name: duplicate-id
      bad: .vouch/fixtures/time/duplicate-id.json
      expect:
        code: ROLE_ID_DUPLICATE
    - name: invalid-date
      bad: .vouch/fixtures/time/invalid-date.json
      expect:
        code: DATE_INVALID
```

Every bad case must fail. The legacy `bad: path` form still works.

Test-backed claims often ignore `VOUCH_FIXTURE`. For those, omit `calibration.good` and use the normal run as the baseline, plus a mutant that restores the pre-fix code or applies a versioned patch:

```yaml
calibration:
  cases:
    - name: pre-fix regression
      mutant:
        revert: 20e0970
        paths: [services/legislatureReconstruction.js]
```

The mutant runs in a temporary worktree and must make the test fail. A patch case points to `.vouch/mutants/`. The test hash in `sources[]` covers edits to the test; the mutant covers that the test catches the regression. Context drift uses a three-way merge; an unappliable mutant is `MUTANT_STALE`, and `vouch mutants refresh --claim <id> --write` proposes a current-context patch for review. See [`check-protocol.md`](check-protocol.md) and [`writing-claims.md`](writing-claims.md).

`expect.code` makes the reason part of the contract. A case that fails with the wrong code is `unverified`, not `calibrated`. A case that errors never satisfies `expect.code`. Checks that do not emit a code can still use the legacy status-only calibration, but that is weaker; see [`dogfood-protocol.md`](dogfood-protocol.md).

`vouch test --runner jest` runs Jest with a JSON report, requires `--min-tests`, and emits `failing` test names. `expect.failing` requires the listed tests; the set is exact unless `allow_extra: true`, so a test that fails for an unrelated reason is `unverified` by default. Jest `fullName` spaces and `>` separators are both accepted. `claims import --runner jest` generates this wrapper.

The next step is input mutation testing (inject known defect classes and measure which ones each check catches), then code mutation testing of the checks themselves. A green calibration is evidence, not a proof of sufficiency.

## Source hashes and the stale rule

Every generated claim records:

- the test file and its SHA-256,
- the catalog/ADR file and its SHA-256.

If either source changes, the gate fails with `STALE_CLAIM_SOURCE` until you refresh it legitimately: rerun `vouch claims import` for generated claims, or use `vouch claims rehash --claim <id> --write` for a manual source update after reviewing the diff. This is what stops an agent from weakening a test or an ADR to fit the code.

The hash is file-level in v0.2. A comment-only edit also marks the claim stale; that is conservative on purpose. Block-level hashing is a future improvement.

## Statement narrowing

The catalog statement can be broader than the test. The importer will happily generate a claim that overclaims if you let it. Do not.

Use `statement=` in the annotation to narrow the claim to what the test proves:

```js
// @vouch claim=CATALOG-001 severity=blocker
// statement="Administrative-unit catalog keys are unique and sourced."
// test="cada unidad tiene clave única"
```

The generated claim is tagged `derived`. A human reviews that narrowing in the lock. A compiled claim must never be broader than its check.

## Runner inference

`--runner` for `claims import` can be `jest`, `vitest`, `node-test`, `pytest`, or `auto`. `auto` looks at `package.json` dependencies and Python config. `vouch test` itself currently executes Jest only; for Vitest or `node:test`, use a claim check command or a project script that emits the documented result.

If inference is wrong, use `check=` in the annotation:

```js
// @vouch claim=API-404 check="node --experimental-vm-modules node_modules/.bin/jest tests/api.test.js --runInBand -t '404'"
```

## What this does not do

- It does not prove that the check is adequate for the statement. That is the human review of the lock.
- It does not read live data. A data invariant still needs a data query or snapshot check.
- It does not auto-approve statement changes. `derived` claims and source changes are visible in the review.

## Example

[`examples/lean`](../examples/lean/) is a runnable minimal pack: one catalog row, one annotated test, one generated lock, no standalone check script.

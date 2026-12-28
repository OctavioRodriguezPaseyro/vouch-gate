# Check protocol

A check is any executable that can read environment variables and return a verdict. Vouch does not embed a language runtime or a plugin API. This is intentional: a SQL reconciliation, a Playwright test, a Python data audit, and a shell script should all be first-class.

## Environment

| Variable                  | Meaning                                                                  |
| ------------------------- | ------------------------------------------------------------------------ |
| `VOUCH_CLAIM_ID`          | Claim being checked                                                      |
| `VOUCH_COMMIT`            | Head commit                                                              |
| `VOUCH_BASE`              | Base commit                                                              |
| `VOUCH_REPO_ROOT`         | Repository root                                                          |
| `VOUCH_ARTIFACT_DIR`      | Directory for artifacts from this run                                    |
| `VOUCH_RESULT_FILE`       | Recommended path for the JSON result                                     |
| `VOUCH_CHANGED_FILES`     | Newline-delimited file of repo-relative changed paths                    |
| `VOUCH_MODE`              | `normal`, `calibration_good`, `calibration_bad`, or `calibration_mutant` |
| `VOUCH_FIXTURE`           | Fixture path during fixture calibration                                  |
| `VOUCH_MUTANT`            | Human-readable mutant applied during calibration                         |
| `VOUCH_REQUIRES_SERVICES` | Comma-separated services declared by the claim (`requires_services`)     |

Checks run from `VOUCH_REPO_ROOT`. They inherit the process environment; do not put production secrets in a PR workflow.

`VOUCH_CHANGED_FILES` points to a file containing one repo-relative path per line. Use it to scope a data check to the PR diff instead of rescanning the whole repository. The file may be empty. It is produced before the checks run and lives under the run's artifact directory.

## Result format

Write JSON to `VOUCH_RESULT_FILE`, or print it to stdout:

```json
{
  "status": "pass",
  "code": "OK",
  "summary": "1,234 rows checked; 0 missing precision",
  "details": {
    "checked": 1234,
    "failures": []
  },
  "artifacts": ["report.json"],
  "metrics": {
    "checked": 1234,
    "failed": 0
  },
  "failing": ["suite > test name"]
}
```

- `status` is required and must be `pass`, `fail`, `error`, or `not_applicable`.
- `code` is a stable machine-readable result code. It is an interface, not text derived from `summary`.
- `summary` is shown in the review. Make it specific.
- `details` is free-form JSON for machines.
- `artifacts` are paths relative to `VOUCH_ARTIFACT_DIR` or the repository root.
- `metrics` must be a flat object of finite numbers.
- `failing` is an optional array of test names that failed. Test-backed checks use it so a calibration case can require specific tests with `expect.failing`.

If a claim declares `requires_services` and the service is not reachable, the
check should return `{"status": "error", "code": "SERVICE_UNAVAILABLE",
"summary": "..."}`. That code is explicit: a generic connection error remains
`CHECK_ERROR` and is never downgraded. See `docs/gate-rules.md` for the
local-only `--allow-missing-services` behavior.

`status` is required in any JSON result. A result file that contains `{}` or an
object without `status` is `CHECK_RESULT_INVALID`; it does not fall back to the
exit code. On `stdout`, Vouch uses the last object with a valid `status`, so JSON
log objects may precede the result. If `stdout` contains JSON but none has a
status, the check is an error.

If JSON is absent, the exit code is the verdict:

| Exit code     | Status         |
| ------------- | -------------- |
| 0             | pass           |
| 1             | fail           |
| 2             | error          |
| 3             | not_applicable |
| anything else | error          |

Vouch reads the result file first, then the last valid JSON object on `stdout`, even when the check prints log lines before it. If JSON and exit code disagree, Vouch records an error and keeps the parsed summary. A check cannot claim `pass` while exiting non-zero. Malformed JSON, or an invalid `status`, is an error; Vouch does not fall back to the exit code.

Protocol rules:

1. `pass` should not carry an error code.
2. `fail` should carry a stable code when a calibration case expects one.
3. `error` means the check could not execute or return a valid result; it never satisfies `expect.code`, even if the code string matches.
4. `code` must not be derived from `summary`; changing the wording must not change the contract.

## Calibration

A check that always returns pass is worse than no check. For blocker claims, declare a good fixture and one or more bad cases:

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
```

The legacy form `bad: path` is still accepted; `bad: [path1, path2]` is also accepted.

For test-backed checks, `expect.failing` requires the listed tests to fail. The default is an exact set: a missing or unexpected failing test makes the case `unverified`. Add `allow_extra: true` to require the listed tests while tolerating unrelated extra failures:

```yaml
cases:
  - name: pre-fix regression
    mutant:
      revert: 20e0970
      paths: [services/legislatureReconstruction.js]
    expect:
      failing:
        - "la corrida semanal no inventa bancas asigna la banca existente"
        - "la corrida semanal no inventa bancas no crea suplencias"
      allow_extra: true
```

The check must emit the `failing` array in its JSON result. `vouch test` uses Jest's `fullName`, which separates describe/test components with spaces. `expect.failing` also accepts `>` between components, so `"suite > test"` and `"suite test"` match. Missing required tests always fail the reason check; extra tests fail only when `allow_extra` is absent or false.

Vouch runs the check once per configured run (`calibration.runs`, default `1`) with `VOUCH_MODE=calibration_good` and `VOUCH_FIXTURE=<good>`, which must return `pass`, and once per bad case with `VOUCH_MODE=calibration_bad`, each of which must return `fail`. If runs disagree on status or code, the case is marked `error` with code `CALIBRATION_FLAKY`; calibration fails closed.

### Mutant calibration for test-backed claims

A test-backed claim often ignores `VOUCH_FIXTURE`: the test itself is the check, and the natural bad case is the code before the fix. For those claims, omit `good` and use a mutant case:

```yaml
calibration:
  cases:
    - name: pre-fix regression
      mutant:
        revert: 20e0970
        paths: [services/legislatureReconstruction.js]
    - name: versioned-patch
      mutant:
        patch: .vouch/mutants/run-legislature-sync.patch
```

`revert` undoes the changes introduced by that commit on the listed paths. The commit must be an ancestor of the evidence commit. `patch` applies a patch file as-is; it must live under `.vouch/mutants/`.

Vouch creates a temporary `git worktree` at the bundle commit, links `node_modules`, `.venv`, and `venv` from the main checkout when present, applies the mutant, and runs the check with `VOUCH_MODE=calibration_mutant` and `VOUCH_MUTANT` set. The check must return `fail`; if it passes, calibration is `uncalibrated`. The main worktree is never modified.

Mutant application uses a three-way merge when the plain patch no longer fits. If context changed near the fix, Vouch resolves conflicts to the pre-fix side. If the patch still cannot be applied, the case is `error` with code `MUTANT_STALE`; the gate names the case and code instead of only saying “not calibrated”. A missing commit, a non-ancestor, or a missing patch is `MUTANT_INVALID`.

`vouch mutants refresh --claim <id>` prints a current-context patch for each `revert` case. Add `--write` to save it under `.vouch/mutants/` for review. Vouch does not edit `claims.yaml`; replace the `revert` case with the printed `patch` case yourself.

When `calibration.good` is omitted, the normal `vouch run` result is used as the good baseline. A mutant patch is trust-base: changing it after `vouch run` fails the gate with `STALE_MUTANT`.

### Test-backed checks

`vouch test` is a thin wrapper for Jest-backed claims:

```bash
vouch test --runner jest --file __tests__/unit/services/runLegislatureSync.test.js \
  --name "la corrida semanal no inventa bancas" --min-tests 3 \
  --env NODE_OPTIONS=--experimental-vm-modules
```

It runs Jest with `--json`, requires at least `--min-tests` tests to have actually run, and emits the `failing` test names. A filter that matches zero tests is an `error` with `NOT_ENOUGH_TESTS`, not a pass. `claims import --runner jest` generates this command instead of a bare `npx jest` invocation.

`failing` names are whatever the check emits. `vouch test` emits Jest's `fullName` (components separated by spaces). `expect.failing` also accepts `>` between components, so both `suite test name` and `suite > test name` match.

`--env KEY=VALUE` is repeatable and applies only to this test process. Claim-level `env` in `claims.yaml` applies to every check and supports `${NAME}` expansion from the parent process, plus `${NAME:-default}` for a local fallback.

If any bad case passes, the check is `uncalibrated`. If a bad case fails but the observed `code` does not match `expect.code`, the check is `unverified`. Both fail the gate by default. One bad fixture is a floor, not a proof of coverage; add cases for each defect class you care about.

Calibration is the defense against an agent writing both the code and a test that fits the code. The fixtures are human-owned.

## Examples

### Node

```js
#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";

const data = JSON.parse(readFileSync(process.env.VOUCH_FIXTURE, "utf8"));
const bad = data.rows.filter((row) => !row.id);

const result = {
  status: bad.length === 0 ? "pass" : "fail",
  summary: `${data.rows.length} rows checked; ${bad.length} missing id`,
  details: { failures: bad.slice(0, 20) },
  metrics: { checked: data.rows.length, failed: bad.length },
};

writeFileSync(process.env.VOUCH_RESULT_FILE, JSON.stringify(result));
process.exit(result.status === "pass" ? 0 : 1);
```

### Python

```python
import json
import os

with open(os.environ["VOUCH_FIXTURE"]) as f:
    data = json.load(f)

bad = [row for row in data["rows"] if not row.get("id")]
result = {
    "status": "pass" if not bad else "fail",
    "summary": f"{len(data['rows'])} rows checked; {len(bad)} missing id",
    "details": {"failures": bad[:20]},
    "metrics": {"checked": len(data["rows"]), "failed": len(bad)},
}
with open(os.environ["VOUCH_RESULT_FILE"], "w") as f:
    json.dump(result, f)
raise SystemExit(0 if result["status"] == "pass" else 1)
```

### Shell

```bash
#!/usr/bin/env bash
set -euo pipefail

if grep -q "TODO" src/*.js; then
  printf '{"status":"fail","summary":"TODO found in source"}\n' > "$VOUCH_RESULT_FILE"
  exit 1
fi

printf '{"status":"pass","summary":"no TODO markers"}\n' > "$VOUCH_RESULT_FILE"
```

## Checks are an interface

A check that imports an internal function couples the proof to that function. A safe refactor can then break the check, and the gate will block a change that is otherwise correct. Prefer a stable public API, a CLI, or an HTTP endpoint.

If the interface must change, update the check in a separate human-owned claim PR. Do not let the agent rewrite the check to fit the refactor; that turns the proof into a mirror of the implementation.

## Artifacts

Artifacts are the evidence a reviewer or auditor can inspect later:

- reconciliation reports,
- query results,
- screenshots,
- coverage summaries,
- test logs.

Vouch hashes every artifact and records its size. `vouch verify` checks that the files still match the bundle. Keep artifacts small; upload large datasets separately and record their hash.

## Timeouts and failures

- `timeout_seconds` is per claim (default 120, max 3600).
- A timeout is an error, not a failure.
- A missing artifact is a blocker.
- A check that crashes is an error; the gate fails.

## Security

Checks run with the permissions of the CI job. Vouch v0.1 does not sandbox them.

- Do not expose production credentials to PR workflows.
- Use `pull_request`, not `pull_request_target`.
- Review changes to `.vouch/checks/**` and `.vouch/fixtures/**` like code.
- Prefer read-only credentials and least privilege.
- Treat check output as untrusted text; never `eval` it.

Sandboxed/containerized checks are on the roadmap.

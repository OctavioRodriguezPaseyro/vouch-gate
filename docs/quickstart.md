# Quickstart

This walks through a complete local loop in about five minutes.

## 1. Install

```bash
npm install -g vouch-gate@0.13.4
vouch --version
```

To work on Vouch itself, build from source instead:

```bash
git clone https://github.com/OctavioRodriguezPaseyro/vouch-gate.git
cd vouch-gate
npm install
npm run build
npm link
```

`npm link` puts the `vouch` command on your PATH.

## 2. Create a demo repository

```bash
mkdir /tmp/vouch-demo
cd /tmp/vouch-demo
git init
vouch init
```

`vouch init` writes `.vouch/` and `.github/workflows/vouch.yml`. The example claim checks that every row in a fixture has an `id`. It does not commit; the scaffold is committed in step 4.

## 3. Validate the scaffold

```bash
vouch validate
```

Expected:

```
Vouch configuration is valid.
  claims:      1
  selected:    1
  calibration: 1 configured (run `vouch run` to execute)
  waivers:     0
```

## 4. Commit and run

Vouch binds evidence to a commit, so commit the scaffold first:

```bash
git add -A
git commit -m "init vouch"
vouch run
```

Expected:

```
RUN EXAMPLE-001 — Every example row has an id.
  PASS (176ms) 2 rows checked; 0 missing id
  calibration: calibrated (good=pass, bad=fail)

Evidence summary
  PASS EXAMPLE-001 calibration=calibrated — 2 rows checked; 0 missing id
  budget: 0/20 files, 0/600 lines ok

Bundle written to .vouch/evidence.json
```

`run` writes `.vouch/evidence.json` and `.vouch/artifacts/<run-id>/`.

## 5. Gate and review

```bash
vouch gate --allow-trivial-base
vouch review --out .vouch/REVIEW.md
```

The demo repository has a single commit, so its base equals HEAD. `--allow-trivial-base` is only for this local self-validation; it must not be used for merge or deploy. For an agent-friendly one-shot, use:

```bash
vouch check --json
```

It runs the selected claims and the gate, prints `{ bundle, gate }` on stdout, and returns the gate exit code. `run` + `gate` remain the explicit two-step path.

`gate` exits `0` if the policy is satisfied, `1` on a failed gate, `2` on invalid config, `3` on a check error, `4` on stale evidence, and `5` on a tampered/invalid bundle. `run` exits `0` after writing a bundle even if a claim fails; use `gate` for the policy result. `review` writes a one-page human summary.

## 6. Replace the example claim

Edit `.vouch/claims.yaml`:

```yaml
version: 1
claims:
  - id: API-404
    statement: "GET /api/things/:unknownId returns 404 with a JSON error body."
    severity: blocker
    owner: human
    always_run: false
    check: "pytest tests/api/test_unknown_id.py"
    calibration:
      good: .vouch/fixtures/api/known-id.json
      bad: .vouch/fixtures/api/unknown-id-bad.json
```

As the human owner, edit `.vouch/change.yaml` to select it and declare the scope (the agent does not edit this file):

```yaml
version: 1
task: PS-123
title: "Return 404 for unknown thing IDs"
scope:
  allow:
    - "src/api/**"
    - "tests/api/**"
claims:
  - API-404
```

Replace `.vouch/checks/required-fields.mjs` with a check that reads your real data, or point `check` at an existing test command.

## 7. CI

The generated workflow runs `run`, `gate`, `review`, and uploads the evidence bundle. Before production:

- Pin GitHub Actions by commit SHA.
- Pin the `vouch-gate` version.
- Protect `.vouch/claims.yaml`, `.vouch/checks/**`, `.vouch/fixtures/**`, and `.vouch/policy.yaml` with CODEOWNERS.
- Require the gate check in branch protection.
- Use `pull_request`, not `pull_request_target`.

## Adding Vouch to an existing repo

The first PR that adds `.vouch/**` is a trust-base bootstrap. It will usually fail its own gate with `SCOPE_VIOLATION` on `.vouch/**`; that is expected. Do not widen `scope.allow` to make it green. Follow [`bootstrap.md`](bootstrap.md): self-validate, evaluate against `main`, then merge with explicit human approval.

## Troubleshooting

**“No .vouch directory found”** — run `vouch init`, or pass `--cwd` / `--vouch-dir`.

**“bundle is bound to ... but HEAD is ...”** — you changed the commit after running. Run `vouch run` again.

**“check reported pass but exited 1”** — the check wrote JSON that disagrees with its exit code. Vouch treats that as an error on purpose.

**Scope violation on `.vouch/claims.yaml`** — that is intentional. The claim catalog is human-owned. Allow it only in a dedicated claim-change PR.

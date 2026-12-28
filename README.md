# Vouch

**Proof-carrying pull requests for agent-written code and data.**

Agents can generate changes faster than humans can review them. Vouch makes every pull request arrive with a **claim/evidence bundle**: what the change claims, which checks decided it, what was assumed, what is not covered, and what the reviewer still has to decide.

Vouch is not a theorem prover and not an LLM judge. It is the evidence layer between “the tests pass” and “a human can vouch for this.”

> Working name: **Vouch**. The CLI is `vouch`; the npm package is `vouch-gate` because `vouch` and `vouch-cli` were already taken on npm.

---

## The idea

A test answers one question: did this command exit zero?

A claim answers a better one: **what is now justified, and by what evidence?**

```
claim catalog  →  change selection  →  checks  →  evidence bundle  →  gate  →  review
   (human)           (agent)          (any)         (machine)        (policy)  (human)
```

- **Claims and task scope are human-owned.** They live in `.vouch/claims.yaml` and `.vouch/change.yaml`, protected by CODEOWNERS. The human selects the claims and the allowed paths; the agent implements against them. It cannot rewrite the theorem or widen its own scope. `owner: human` declares responsibility but is not proof of approval; enable `require.claim_approval` to enforce signed approval tags bound to the exact claim, policy, and check bytes.
- **Checks are language-agnostic.** Any executable can be a check. It receives `VOUCH_*` environment variables and returns JSON.
- **Calibration checks the check.** A blocker check declares a good fixture and one or more bad cases. It must pass the good one and fail every bad case. A check that cannot fail is not a check.
- **The gate fails closed.** Blockers, scope, diff budget, evidence freshness, claim removals and downgrades, and calibration are enforced.
- **The review is generated.** The reviewer reads one page of evidence and residual decisions, not a 2,000-line diff.

---

## Does it work?

A first synthetic benchmark lives in [`bench/`](bench/). It applies 17 changes to a small sandbox and compares a tests-only gate with Vouch:

| Gate       | Unsafe blocked | Unsafe merged | Safe merged | Safe blocked | Accuracy |
| ---------- | -------------: | ------------: | ----------: | -----------: | -------: |
| Tests-only |              1 |            10 |           6 |            0 |    41.2% |
| Vouch      |             11 |             0 |           4 |            2 |    88.2% |

Vouch caught all 11 unsafe changes, including data-integrity failures, a report-rounding bug, a test-fitting change where the agent updated the test to match the bug, an out-of-scope secrets edit, claim weakening, claim removal, check tampering, and stale evidence.

It also blocked two safe changes: a docs edit outside the declared scope, and a public refactor that broke a human-owned check’s import. That is the tradeoff: more detection, more friction.

A small [agent-loop experiment](bench/agent-loop.md) tested the process, not just the gate. With two tasks and the same agent:

- **Baseline:** 2/2 changes passed the tests but violated a claim. One rounded the report total and updated the test to match; the other created an out-of-scope root README.
- **Vouch:** 0/2 unsafe changes reached the tree. One task was completed in scope; the other stopped and escalated the claim conflict instead of weakening it.

A separate [`red-team`](bench/red-team/) suite tries to evade the gate: delete a claim, weaken it, edit the check or fixture, edit a required high-severity check, edit an extensionless check used by `node`, edit a check wrapped in `sh -c`/`bash -lc`, use a dynamic shell variable, shell globbing, brace expansion, shell command separators, or Windows `%VAR%`/`!VAR!` that hides the check file, widen the scope, replay stale evidence, tamper with a bundle field, rehash a signed bundle, run from a dirty worktree, or edit the test source. Current result: **17/17 blocked** for those scenarios, plus one documented hash-only gap (`rehash-unsigned-bundle`). A bundle rewritten and rehashed by an untrusted actor is not detected unless it is signed; `vouch sign` adds an opt-in Ed25519 signature, and production CI should run the gate with `--require-signature`. The attacks Vouch cannot stop alone are in [`docs/trust-boundary.md`](docs/trust-boundary.md).

These benchmarks are synthetic and deliberately favorable to Vouch; see [`bench/README.md`](bench/README.md) and [`bench/agent-loop.md`](bench/agent-loop.md) for the limitations. The real test is ten dogfooded PRs with review time and escaped defects.

Vouch also runs its own gate on pull requests. The self-check has seven meta-claims: gate fail-closed, calibration honesty, bundle integrity, claim-change control, release identity, check errors, and reproducibility. See [`.vouch/README.md`](.vouch/README.md). This is dogfooding, not external validation.

---

## Quickstart

Install the published package:

```bash
npm install -g vouch-gate@0.14.0
vouch --version

mkdir /tmp/vouch-demo && cd /tmp/vouch-demo
git init
vouch init
vouch validate
git add -A && git commit -m "init vouch"
vouch run
vouch gate --allow-trivial-base
vouch review --out .vouch/REVIEW.md
```

To work on Vouch itself, build from source instead:

```bash
git clone https://github.com/OctavioRodriguezPaseyro/vouch-gate.git
cd vouch-gate
npm install
npm run build
npm link
```

`vouch init` creates:

```
.vouch/
  claims.yaml          # human-owned claim catalog
  change.yaml          # human-owned task, claims, and scope
  policy.yaml          # gate policy
  waivers.yaml         # human-owned, time-limited exceptions
  checks/              # check scripts
  fixtures/            # good/bad calibration data
  .gitignore
.github/workflows/vouch.yml
.prettierignore        # created if absent; ignores Vouch runtime artifacts
```

Adding Vouch to an existing repository is a trust-base bootstrap: the first PR usually fails its own gate with `SCOPE_VIOLATION` on `.vouch/**`. That is expected. Do not widen the scope to make it green; follow [`docs/bootstrap.md`](docs/bootstrap.md) and merge with explicit human approval.

Edit `claims.yaml` and `change.yaml` as the human owner, then run the loop again. The generated check is a working example; replace it with a check that reads your real data.

### Start with Core

Vouch is layered. Core is claims, checks, evidence, scope, budget, gate, and
review. Calibration, compare, and attestations are Assurance; mutation testing
and adoption measurement are Research. You do not need the upper layers to get
value.

See [`docs/product-tiers.md`](docs/product-tiers.md) for the Core-only path and
the trade-offs. The active real-world evaluation is
[`docs/pilot/presencia-soberana.md`](docs/pilot/presencia-soberana.md); it is a
pilot, not a prepared demonstration.

---

## What a claim looks like

```yaml
version: 1
claims:
  - id: ID-TIME-002
    statement: "Every role date has a declared precision."
    severity: blocker
    owner: human
    always_run: true
    check: "node .vouch/checks/date-precision.mjs"
    timeout_seconds: 120
    calibration:
      good: .vouch/fixtures/time/good.json
      bad: .vouch/fixtures/time/bad.json
    artifacts:
      - report.json
    tags: [identity, time]
```

`always_run` claims are the regression set. Every PR runs them, even if the agent does not select them.

The per-PR file is small:

```yaml
version: 1
task: PS-123
title: "Fix role period precision"
scope:
  allow:
    - "src/identity/**"
    - "tests/identity/**"
  deny:
    - "src/billing/**"
claims:
  - ID-TIME-002
```

---

## Already have tests and ADRs?

Do not write a second catalog. Compile one:

```bash
vouch claims import \
  --catalog docs/checks.md \
  --adr docs/adr \
  --tests __tests__ \
  --runner jest
```

Three sources feed the lock:

- a Markdown check table (IDs, severities, descriptions),
- structured ADR blocks (`<!-- vouch:claim ... -->`),
- `@vouch` annotations on existing tests.

The generated `.vouch/claims.yaml` records a SHA-256 for each source. If an agent edits the test or the ADR to fit the code, the gate fails with `STALE_CLAIM_SOURCE` until the lock is regenerated and reviewed. See [`docs/claims.md`](docs/claims.md), [`docs/claim-approvals.md`](docs/claim-approvals.md), and the runnable [`examples/lean`](examples/lean/).

## Check protocol

A check can be a shell command, a test runner, a SQL query, or a small script. Vouch sets:

| Variable              | Meaning                                                                  |
| --------------------- | ------------------------------------------------------------------------ |
| `VOUCH_CLAIM_ID`      | Claim being checked                                                      |
| `VOUCH_COMMIT`        | Head commit                                                              |
| `VOUCH_BASE`          | Base commit                                                              |
| `VOUCH_REPO_ROOT`     | Repository root                                                          |
| `VOUCH_ARTIFACT_DIR`  | Where to write artifacts                                                 |
| `VOUCH_RESULT_FILE`   | Where to write the JSON result                                           |
| `VOUCH_CHANGED_FILES` | Newline-delimited repo-relative changed files                            |
| `VOUCH_MODE`          | `normal`, `calibration_good`, `calibration_bad`, or `calibration_mutant` |
| `VOUCH_FIXTURE`       | Fixture path during fixture calibration                                  |
| `VOUCH_MUTANT`        | Human-readable mutant applied during calibration                         |

A check returns:

```json
{
  "status": "pass",
  "summary": "1,234 rows checked; 0 missing precision",
  "details": { "checked": 1234, "failures": [] },
  "artifacts": ["report.json"],
  "metrics": { "checked": 1234, "failed": 0 }
}
```

If no JSON is produced, Vouch falls back to the check's exit code: `0` pass, `1` fail, `2` error, `3` not applicable. This is the check protocol, not the Vouch CLI. If JSON and exit code disagree, the result is an error, never a pass.

---

## Commands

| Command                 | Purpose                                                                |
| ----------------------- | ---------------------------------------------------------------------- |
| `vouch init`            | Scaffold `.vouch/` and a GitHub Actions workflow                       |
| `vouch claims import`   | Compile a claim lock from a catalog, ADRs, and tests                   |
| `vouch claims check`    | Verify the lock and its source hashes                                  |
| `vouch claims doctor`   | Diagnose sources, calibration, lifecycle, and approval                 |
| `vouch claims approve`  | Create a signed approval tag for the exact claim/policy/check subject  |
| `vouch claims graph`    | Inspect the derived claim graph                                        |
| `vouch claims rehash`   | Refresh source hashes; dry-run unless `--write`                        |
| `vouch mutants refresh` | Propose a current-context patch for a `revert` mutant                  |
| `vouch validate`        | Validate claims, change selection, policy, and fixtures                |
| `vouch run`             | Run selected claims and write `.vouch/evidence.json`                   |
| `vouch check`           | Run selected claims and gate them in one step; `--json` for agents     |
| `vouch sign`            | Sign a bundle and gate with an Ed25519 key; detached signature         |
| `vouch test`            | Run a Jest-backed check with a minimum test count and `failing` names  |
| `vouch gate`            | Evaluate policy; exit 1 fail, 3 check error, 4 stale, 5 invalid bundle |
| `vouch review`          | Render `REVIEW.md` from the bundle and gate result                     |
| `vouch attest`          | Record a passing bundle and gate result in git notes                   |
| `vouch verify`          | Verify hashes, artifacts, commit binding, signature, or a git note     |
| `vouch compare`         | Compare two bundles; classify new vs pre-existing failures             |

`vouch gate` exit codes: `0` pass, `1` gate failed, `2` invalid config, `3` check error, `4` stale evidence, `5` tampered/invalid bundle. `vouch run` exits `0` after writing a bundle even when a claim fails or errors; use `vouch gate` or inspect `evidence.json` for the claim outcome.

`vouch gate --allow-dirty` downgrades `DIRTY_WORKTREE` to a warning for local review only. It is never valid for merge or deploy.

Hash-only bundles are tamper-evident, not tamper-proof. `vouch sign --key <ed25519-private.pem>` writes a detached signature, and `vouch verify --signature <sig> --trust-key <public.pem>` binds it to the bundle id, commit, and key id. In CI, add `--require-signature` to `vouch gate`; see [`docs/signing.md`](docs/signing.md).

For agents that need one command and one JSON object, `vouch check --json` runs the selected claims and the gate together, returning the gate exit code. After merging to the integration branch, use `vouch run --post-merge`, `vouch gate --post-merge`, and `vouch attest --post-merge`. For a merge commit, the first parent (`HEAD^1`) is the base, so post-merge evidence does not need `--allow-trivial-base`. For a rebase or fast-forward, pass the pre-merge base explicitly: `vouch run --post-merge --base <pre-merge-main>`, `vouch gate --post-merge --expect-base <pre-merge-main>`, and the same for attest. A single-parent `HEAD` without an explicit base fails closed.

Upgrading? See [`docs/migrations.md`](docs/migrations.md) for version-by-version breaking changes and exact `ci.sh`/`deploy.sh` updates. See [`docs/reliability.md`](docs/reliability.md) for failure behavior, calibration runs, and reproducibility. See [`docs/git-notes.md`](docs/git-notes.md) for local CI and deploy attestation, [`docs/tasks.md`](docs/tasks.md) for parallel task scopes, and [`docs/comparing-evidence.md`](docs/comparing-evidence.md) for base-versus-head comparison.

---

## What this is not

- Not formal verification of your business logic.
- Not an LLM that decides whether a PR is safe.
- Not a hosted dashboard or a compliance certificate.
- Not a replacement for tests, code review, or human judgment.
- Not a sandbox. The trust boundary is explicit: read [`docs/trust-boundary.md`](docs/trust-boundary.md).

Vouch proves **consistency with declared claims and sources**. The trusted base — source documents, metric definitions, legal review, human sign-off — is where business judgment enters. The goal is to make that base small, explicit, and auditable.

---

## Examples

- [`examples/reconciliation`](examples/reconciliation/) — a runnable “report total equals source total” claim with good/bad calibration fixtures.

## Status

`v0.14.0` adds scope and budget waivers, signed human overrides, portable attestations with one-step signing, attested bases for stacked PRs, `vouch doctor`, `requires_services`, per-task limits, and `vouch verify --since`; see [`docs/migrations.md`](docs/migrations.md) before upgrading. `v0.13.7` failed closed on Bash brace expansion and compound shell syntax. `v0.13.6` failed closed on shell globbing and Windows `%VAR%`/`!VAR!` expansion. `v0.13.5` fails closed when a check has dynamic dependencies that cannot be resolved. `v0.13.4` closed the nested-shell wrapper gap in the required claim-input protection. `v0.13.3` closed the extensionless-check gap. `v0.13.2` closed the required-severity claim-input gap and documented the untrusted evidence/trusted signing split. `v0.13.1` is a security-hardening patch for signed evidence and claim inputs. `v0.13.0` added opt-in Ed25519 bundle signatures (`vouch sign`, `vouch verify --signature`, `vouch gate --require-signature`) and signed git notes. The security patch removes signing keys from the composite action because that job executes PR code; sign only in a trusted environment, and use `vouch sign --gate .vouch/gate.json` so the signature covers the gate result. It builds on 0.12.3: `vouch check`, the one-shot `run` + `gate` command with combined `--json` output for agents. It builds on 0.12.2: Actions v7/Prettier, fail-closed Action base resolution, a single-parent warning for `--post-merge`, and `format:check`/`schema` in the release path. It builds on 0.12.1: `--post-merge`, Ajv-backed schema/fixture validation, DCO, `vouch test`, and deterministic imports. It builds on the 0.12.0 audit-hardening release: strict configuration, expected-base checks, policy/check-input hashes, rename/result parsing, dirty-after-check, Node 22.5+, and safer Action/release workflows. Signed claim approvals remain off by default. The [Presencia Soberana pilot](docs/pilot/presencia-soberana.md) remains at 6/30 and is not evidence for this release; Marketplace remains deferred. Sigstore keyless, in-toto, and key rotation remain future work.

A private-backend case study is summarized in [`bench/private-backend-case-study.md`](bench/private-backend-case-study.md): one live catalog check, two snapshot checks, and a measured compiled-pack comparison. Project identifiers and data are omitted.

The published package has zero runtime dependencies. See [`docs/roadmap.md`](docs/roadmap.md) for the path to v1.0 and [`docs/dependencies.md`](docs/dependencies.md) for the dependency guarantee. A mutation-testing prototype is documented in [`docs/mutation-testing.md`](docs/mutation-testing.md).

---

## Pilot

We are looking for a small number of teams that already use coding agents on real PRs and have CI plus human review. The generic pilot is one repository, a small claim portfolio, five control PRs, ten pilot PRs, and a short reviewer interview. The active Presencia Soberana backend pilot amended that to a frozen 20-claim portfolio and 30 changes. We will publish the result even if Vouch does not help.

Start at [`docs/pilot/README.md`](docs/pilot/README.md), or open a [pilot application](https://github.com/OctavioRodriguezPaseyro/vouch-gate/issues/new?template=pilot.md).

## Contributing

Vouch is Apache-2.0 and uses the DCO, not a CLA. See [`CONTRIBUTING.md`](CONTRIBUTING.md). Security reports: [`SECURITY.md`](SECURITY.md).

The project is intended to be neutral infrastructure. It should not depend on any single company’s workflow, model provider, or hosting platform.

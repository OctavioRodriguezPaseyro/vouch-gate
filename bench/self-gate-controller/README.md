# Self-gate controller prototype

Prototype for the D3 controller stage in #103. It turns a `workflow_run`
completion into a check result for the exact PR head SHA, using only authorized
evidence from a worker. This is a lab prototype; it is not wired into the
production workflow.

## What it demonstrates

- Reads a `workflow_run` event and requires `event: pull_request`, a completed
  run, one PR, and a valid run id/attempt.
- Resolves the PR head and base from supplied PR metadata, not from
  `GITHUB_SHA`/the default branch head. The demo sets the default SHA to `main`
  and proves the check result still targets the PR head.
- Rejects a PR head that does not match the event.
- Reads the trust base at `base_sha` and `head_sha` and rejects a trust-base
  change with `TRUST_BASE_CHANGED`. The policy, claims, waivers, and change file
  hashes are recorded in the controller evidence.
- Computes the merge-base and records it.
- Hashes the check file through a confined read (`O_NOFOLLOW`, regular file,
  repository containment, 1 MiB limit).
- Accepts only `authority: authorized` evidence from
  `trusted-supervisor/v1`; a `checks`/transported artifact is rejected.
- Verifies the worker evidence is bound to the requested check name and hash,
  has no timeout, and has a valid challenge/supervisor identity.
- Binds the evidence to repository, PR, head, base, merge-base, workflow run,
  attempt, trust-base hashes, check, runner, and controller hash.
- Writes authorized controller evidence and a check result for the PR head SHA.
- Turns controller or worker errors into a failed check result, never a green
  result.

## Run the demo

```bash
node bench/self-gate-controller/run-demo.mjs
```

The demo uses the current branch as the PR head, `origin/main` as the base, a
fake worker, and a fixture check. It writes to
`/tmp/vouch-self-gate-controller-demo` and prints the check result, head, base,
merge-base, and default SHA. It exits non-zero if the check result does not
target the PR head.

Run the tests:

```bash
node --test bench/self-gate-controller/test/*.test.mjs
```

## CLI

```bash
node bench/self-gate-controller/controller.mjs \
  --event event.json \
  --pr-fixture pr.json \
  --check bench/self-gate-controller/fixtures/demo-check.sh \
  --check-name demo \
  --worker fake
```

Options:

- `--event <path>`: `workflow_run` event JSON.
- `--pr-fixture <path>`: PR metadata fixture (`number`, `state`, `head.sha`,
  `base.sha`).
- `--repo <path>`: repository root for git trust-base reads.
- `--check <path>` and `--check-name <name>`.
- `--worker fake|supervisor`: fake evidence or the supervisor adapter.
- `--supervisor-module <path>`: module exporting `runPrototype` from the
  supervisor prototype. `VOUCH_SUPERVISOR_MODULE` is also accepted.
- `--check-root <dir>`: allowed root for the check when using the supervisor.
- `--default-sha <sha>`: simulates `GITHUB_SHA`; the controller records it only
  for the demo and never uses it as the check target.
- `--out <dir>`: output directory.

The default worker is `fake`; it returns a structurally authorized envelope for
controller testing without KVM. The `supervisor` worker requires the supervisor
prototype from #106 and a KVM-capable host.

## Evidence binding

Controller evidence:

```json
{
  "authority": "authorized",
  "producer": "trusted-controller/v1",
  "repository": "owner/repo",
  "pull_request": 7,
  "head_sha": "…",
  "base_sha": "…",
  "merge_base_sha": "…",
  "workflow_run_id": 42,
  "workflow_run_attempt": 1,
  "trust_base": {
    "policy_sha256": "…",
    "claims_sha256": "…",
    "waivers_sha256": "…",
    "change_sha256": "…"
  },
  "check": { "name": "demo", "sha256": "…", "exit_code": 0 },
  "supervisor": {
    "authority": "authorized",
    "producer": "trusted-supervisor/v1",
    "evidence_sha256": "…",
    "run_id": "…",
    "runner": { "type": "bwrap", "sha256": "…", "version": "…" },
    "challenge_sha256": "…",
    "supervisor_sha256": "…"
  },
  "created_at": "…",
  "controller_sha256": "…"
}
```

Check result:

```json
{
  "name": "vouch/trusted-gate",
  "head_sha": "…",
  "conclusion": "success",
  "title": "Trusted gate passed",
  "summary": "check demo exited 0; authorized evidence …",
  "external_id": "42",
  "controller_evidence_sha256": "…",
  "created_at": "…"
}
```

## Error codes

| Code                                                                  | Meaning                                                   |
| --------------------------------------------------------------------- | --------------------------------------------------------- |
| `EVENT_INVALID`                                                       | Not a completed `pull_request` workflow_run with one PR   |
| `PR_INVALID` / `PR_NUMBER_MISMATCH`                                   | PR fixture is invalid or mismatched                       |
| `PR_HEAD_MISMATCH`                                                    | Event head does not equal the PR head                     |
| `TRUST_BASE_CHANGED`                                                  | Base and head trust-base hashes differ                    |
| `MERGE_BASE_FAILED`                                                   | Cannot resolve the merge-base                             |
| `CHECK_INVALID`                                                       | Check is not a confined regular file under the repo       |
| `EVIDENCE_MISSING` / `EVIDENCE_TRANSPORTED` / `EVIDENCE_UNAUTHORIZED` | No authorized supervisor evidence                         |
| `EVIDENCE_BINDING_MISMATCH`                                           | Evidence does not match the check, challenge, or identity |
| `EVIDENCE_TIMEOUT`                                                    | Worker reported a timeout                                 |
| `WORKER_UNAVAILABLE`                                                  | Worker is missing, failed, or threw                       |
| `CONTROLLER_ERROR`                                                    | Unexpected controller failure                             |

Every error is fail-closed: the check result is `failure`.

## Limits

- No real GitHub API or Checks API. The controller reads fixtures and writes
  local JSON; the production controller must fetch the PR and publish the check
  with `GITHUB_TOKEN`.
- No real Vouch gate evaluation yet. It binds and validates authorized evidence;
  the next step is to run the published CLI against the base trust base and the
  authorized evidence.
- The fake worker does not execute checks. The supervisor adapter is optional
  and requires #106 plus KVM.
- No signing or short-lived controller identity; the controller evidence is an
  authorized local record, not a cryptographic attestation.
- No production workflow, `.vouch/**`, policy, schema, release, tag, npm, or
  advisory change.
- A PR that removes the triggering workflow will not produce the trusted
  `workflow_run`; branch protection must require the controller's check name.

## Relation to #103

This is the controller half of the D3+D2 architecture. #106 is the supervisor /
worker half. The production cutover needs both, plus the real gate evaluation,
GitHub API/Checks publication, and the required-check ruleset.

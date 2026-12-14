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
- Resolves a real `workflow_run`/PR through the GitHub API (`github.mjs`) and has
  a mock-tested Checks API publisher.
- Runs the published `vouch gate` through `gate.mjs` in a worktree with the base
  `.vouch`, head code, built `dist`, and the authorized bundle.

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

Live GitHub read demo (public repo; no token required):

```bash
node bench/self-gate-controller/run-github-demo.mjs
```

It resolves PR #113 / run `49279691572` and prints the verified head/base.

## GitHub API and Checks

`github.mjs` exports `GitHubClient`, `resolveGithubContext`, and
`publishCheckResult`. The client:

- fetches the workflow run and pull request through the REST API;
- verifies run id, attempt, event, status, head SHA, repository, and PR number;
- posts a completed check run with the controller's result against the PR head;
- rejects responses whose head or name does not match the request.

The read path was exercised live against the public repository (PR #113). Check
publication is covered by a mock HTTP server in the tests. A live publication
needs `GITHUB_TOKEN` with `checks: write`; this prototype does not create a real
check run.

## Published gate demo

Install the published CLI and run the demo:

```bash
npm install --prefix /tmp/vouch-cli --ignore-scripts --no-audit --no-fund vouch-gate@0.13.7
VOUCH_CLI=/tmp/vouch-cli/node_modules/.bin/vouch   node bench/self-gate-controller/run-gate-demo.mjs
```

The demo prepares a worktree with head code and the base `.vouch`, builds `dist`
inside the worktree, runs `vouch run`, then runs `vouch gate` with the authorized
bundle. Observed result:

```text
head:       0f8a8ed... (PR head)
base:       7590a98... (controller stack base)
merge-base: 7590a98...
CLI:        0.13.7, 7e30f68a...
bundle:     2d99f9a4...
gate:       exit 0
check:      success, head 0f8a8ed...
```

The host worker in this demo is **not** the isolated #106 supervisor; it proves
the controller/gate/bundle integration. The production worker must run the same
`vouch run` inside the VM and return authorized evidence for the bundle hash.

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
| `GATE_FAILED`                                                         | Published gate returned red or threw                      |
| `EVIDENCE_BUNDLE_MISSING`                                             | Gate requested without an authorized bundle               |
| `CLI_UNAVAILABLE`                                                     | Published Vouch CLI is missing or not executable          |
| `GATE_WORKSPACE_FAILED`                                               | Cannot prepare the base-trust-base worktree               |
| `CONTROLLER_ERROR`                                                    | Unexpected controller failure                             |

Every error is fail-closed: the check result is `failure`.

## Limits

- GitHub reads are real; check publication is mock-tested, not live. The CLI
  controller path still uses fixtures; wiring `resolveGithubContext` and
  `publishCheckResult` into the controller CLI is the next step.
- The published gate demo uses a host worker, not the isolated #106 supervisor.
  The production worker must run `vouch run` inside the VM and return authorized
  evidence for the bundle hash.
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
worker half. The controller now has real GitHub reads, mock-tested check
publication, and a real published-gate demo. The production cutover still needs
the live API/Checks wiring, a VM worker that runs `vouch run`, and the
required-check ruleset.

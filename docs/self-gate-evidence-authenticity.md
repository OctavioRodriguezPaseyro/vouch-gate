# Self-gate evidence authenticity — architecture decision (ADR)

**Status:** accepted 2026-12-10. This is the architecture decision for #103.
It does not implement the decision. Implementation is a separate PR and starts
with a supervisor plus ephemeral-VM prototype before any production workflow
change. This note does not change `.vouch/**`, the workflows, the evidence
schema, the policy, the trust base, or any release.

## 1. Problem

The self-gate now installs a published `vouch-gate` CLI and verifies its
identity against `release.json`. That removes the manual pin and the PR `dist`
as the evaluator. It does not make the execution environment trustworthy.

[#103](https://github.com/OctavioRodriguezPaseyro/vouch-gate/issues/103)
reproduced a runner-poisoning bypass: the same job runs `npm ci` and
`npm run build` (PR code) before the gate. A `preinstall` script can write
`BASH_ENV` to `GITHUB_ENV`; later `run:` steps then exit 0 before executing.
The job is green and the gate never runs.

Splitting `checks` and `gate` into separate jobs removes that direct
environment inheritance. It does **not** answer the next question:

> If `checks` is fully compromised, why can it not upload a fabricated
> all-pass evidence bundle and have `gate` accept it?

`bundle_id` is an unkeyed hash. A compromised `checks` job can rewrite the
bundle, recompute every hash, and produce a syntactically valid artifact. A
job split prevents the gate runner from being poisoned; it does not establish
who produced the evidence or whether the results were observed.

### 1.1 Transported evidence versus authorized evidence

Two evidence classes must stay separate:

| Class                | Producer                                                   | Trust     | Authority                                                                 |
| -------------------- | ---------------------------------------------------------- | --------- | ------------------------------------------------------------------------- |
| Transported evidence | The `checks` job                                           | untrusted | Diagnostics, comparison, and transport only. Never sufficient to approve. |
| Authorized evidence  | A trusted supervisor after observing an isolated execution | trusted   | Can authorize a gate pass, subject to the binding and policy checks.      |

A GitHub artifact digest, a `run_id`, an `attempt`, a `producer` field, or a
`bundle_sha256` inside the JSON are declarations by the emitter. Cross-checking
some of them with GitHub prevents certain replays; it does not turn the
`checks` artifact into authorized evidence. Only the trusted producer can
create authorized evidence.

## 2. Threat model

The attacker controls everything the PR is allowed to change: `package.json`,
`package-lock.json`, check scripts, fixtures, tests, and source. The attacker
does not control GitHub, npm, the release tag, or the gate runner.

In the current `pull_request` workflow, assume the PR can also influence the
workflow definition until the workflow-trust stage in section 9. The scope gate
records that change, but it does not make the workflow file immutable.

A compromised `checks` job can:

- execute arbitrary code as the runner user;
- read the repository, the base commit, and the PR;
- write files in the workspace and `$RUNNER_TEMP`;
- write `GITHUB_ENV`, `GITHUB_PATH`, and step outputs for later steps in the
  same job;
- use the network unless the job restricts it;
- upload artifacts, including misleading names or contents;
- fabricate check results, artifact hashes, an internally consistent
  `bundle_id`, and self-reported run metadata;
- replay an old bundle or an artifact from another run;
- try to exploit a gate step through PR-controlled configuration.

A compromised `checks` job cannot, by design:

- read the `gate` or supervisor environment or secrets;
- write to the `gate` or supervisor workspace;
- change GitHub's run id, run attempt, head SHA, or base SHA;
- change the published tarball or its `release.json` identity.

The attacker's goal is to make `gate` accept a pass for a PR that should fail,
or to make the gate evaluate a different trust base than the one under review.
This note does not cover compromise of GitHub, npm, the runner image, or the
release pipeline; those are separate trust assumptions covered by release
identity and signing work.

## 3. Trust boundary

| Component              | Executes                                                                                 | Trust                                 | Allowed                                                                                                                     | Must not                                                                                                                                 |
| ---------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| PR workflow (`checks`) | PR code, `npm ci`, build, diagnostic checks                                              | untrusted                             | read the repo; write its workspace and temp; upload transported evidence                                                    | receive secrets or signing keys; define the gate policy; produce authorized evidence; affect the controller, worker, supervisor, or gate |
| Ephemeral worker       | PR check code inside the disposable VM                                                   | untrusted                             | read-only inputs; write VM scratch; use the VM network policy                                                               | access runner environment or credentials; write to the supervisor; mount the host; use a Docker socket                                   |
| Trusted controller     | `workflow_run` from the default branch; PR metadata; worker lifecycle; check publication | trusted workflow definition           | read PR/run metadata through the GitHub API; obtain the base trust base; start the worker; publish the required check       | trust PR artifacts; execute PR code; use `GITHUB_SHA` as the PR SHA; expose its token or secrets to the worker                           |
| Trusted supervisor     | Base trust-base config, VM lifecycle, result observation                                 | trusted                               | read the base trust base; prepare the VM; start execution; capture exit codes, output, artifacts; write authorized evidence | execute the check in its own process; treat PR files as supervisor instructions; expose secrets or host paths                            |
| `gate`                 | Verified CLI only                                                                        | trusted process reading hostile input | download and verify authorized evidence; evaluate the base policy                                                           | execute PR scripts, PR checks, or PR-controlled config commands; accept transported evidence as authorized                               |

Design rules:

1. `checks` and `gate` run in different jobs on fresh runners. They do not share
   a workspace, environment file, `PATH`, or mutable cache. A cache that can
   carry files from `checks` to `gate` or the supervisor is a violation.
2. `checks` gets `contents: read` and no secrets. It does not receive signing
   keys or an OIDC token that can mint authority for the gate.
3. `gate` gets `contents: read` and the minimum metadata permission it needs to
   fetch the artifact record. It does not get write permissions.
4. Everything that crosses from `checks` to `gate` is hostile input, including
   artifact contents, names, hashes, and self-reported metadata.
5. `gate` must not run `npm ci`, `npm run build`, `vouch run`, or any command
   from PR-controlled configuration. This includes `approvals.verify_command`.
6. `gate` must evaluate the base trust base, or a trusted snapshot of it, not
   the PR's `.vouch/**`. If the PR changes the trust base, the gate must reject
   it using the base policy. A gate that loads the PR's policy can be made to
   execute PR-controlled commands or weaken its own rules.
7. `gate` installs the published CLI and verifies the tarball, CLI, and dist
   hashes against `release.json`; it does not build the CLI from the PR.
8. The trusted supervisor is a distinct process from the check process and from
   the gate CLI. If they share a job, they must not share an address space or a
   writable channel that the check can use to influence the supervisor.
9. The supervisor's commands, policy, fixtures, and configuration come from the
   base trust base at `base_sha` or from a trusted snapshot. PR files are
   untrusted data inputs to the sandbox, not instructions to the supervisor.
10. `approvals.verify_command` is never executed from PR-controlled policy. If
    approval verification is enabled, it runs only from the base policy in a
    trusted context, after the base policy hash has been verified.
11. The supervisor records the actual invocation, exit code, output hashes, and
    sandbox identity. The check process does not write the authorized evidence
    envelope.
12. The gate rejects transported evidence for approval, even when its hashes and
    GitHub artifact digest are internally consistent.
13. The trusted controller resolves the PR head and base through the GitHub API.
    It does not use `GITHUB_SHA`, which `workflow_run` sets to the default-branch
    head rather than the PR head.
14. The required check is created by the trusted controller against the PR head
    SHA. Branch protection or a ruleset requires that check, ideally restricted
    to the expected GitHub App. A check produced by the PR workflow cannot
    satisfy the requirement.
15. The PR workflow's evidence artifact has no authority. The controller may
    ignore it or use it for diagnostics, but never as approval input.

### 3.1 Workflow trust boundary

The `pull_request` workflow definition is still under PR influence. The scope
gate detects a workflow change; it does not prevent the modified workflow from
running or from removing the gate job.

The selected architecture uses a `workflow_run` controller from the default
branch (D3). The controller definition is trusted; the artifact, the worker,
and the runner are not. D1 is discarded as the final architecture: it would
still need an external workflow-protection root and a shared-runner isolation
solution.

`workflow_run` has specific constraints:

- It runs the default-branch workflow, but it can receive secrets and write
  tokens that the triggering PR workflow did not have. The controller must use
  least privilege and must not pass those credentials to the worker.
- `GITHUB_SHA` is the default-branch head, not the PR head. The controller must
  resolve the PR head and base through the GitHub API, verify them, and publish
  the required check against the exact PR head SHA.
- The event is a trigger, not proof of the result. The controller must not
  approve the PR workflow's artifact; it must re-execute the checks under the
  trusted supervisor or verify results from another trusted source.

The required check must belong to the controller and be enforced by branch
protection or a ruleset, ideally restricted to the expected GitHub App. If the
PR removes or changes the workflow that triggers evaluation, the trusted check
does not appear and the merge remains blocked. There must be no path where a
check created by the PR workflow satisfies the requirement.

### 3.2 Supervisor contract

The supervisor is trustworthy only if it follows a narrow contract:

- It reads policy, claims, check definitions, fixtures, waivers, and
  `approvals.verify_command` from `base_sha` or a trusted snapshot, never from
  the PR head.
- It treats PR files as untrusted inputs mounted read-only into the sandbox.
  A PR check script is code executed inside the sandbox, not a supervisor
  instruction.
- It starts each check in a fresh sandbox with a clean environment. It does not
  source `BASH_ENV`, `ENV`, shell profiles, or any environment file from the PR.
- It captures stdout, stderr, exit code, duration, and artifact hashes itself.
  It does not accept a check-written result file as the final record.
- It writes authorized evidence directly and never hands the final envelope to
  the check process.
- It does not expose the runner environment, `GITHUB_*` files, credentials, or
  host paths to the sandbox.

### 3.3 Sandbox minimum isolation

"Container, VM, or equivalent" is not a sufficient specification. The design
must state and test the isolation properties:

- no runner credentials, `GITHUB_TOKEN`, secrets, or host environment variables;
- no Docker socket, container runtime socket, or host control plane;
- no host mounts except read-only, explicitly enumerated inputs;
- no writable channel from the check to the supervisor or authorized evidence;
- ephemeral filesystem for the check; output is captured by the supervisor;
- network default-deny, or an explicit allowlist with a documented reason;
- CPU, memory, disk, process, and wall-clock limits;
- no ptrace, kernel-module, or device access that can reach the supervisor;
- the supervisor runs outside the sandbox and verifies the sandbox result.

A container that shares the host environment, mounts the workspace writable, or
exposes a runtime socket does not satisfy this boundary. Sandbox escape is the
residual risk that must be stated in the decision.

## 4. What the job split fixes and what it does not

### Fixes

- Direct `BASH_ENV`, `GITHUB_ENV`, and `GITHUB_PATH` inheritance from PR code
  to the gate.
- PR code modifying the gate's CLI installation or gate workspace in the same
  job.
- The gate job executing `npm ci`, `npm run build`, or PR check code.

### Does not fix

- Fabricated or rehashed evidence produced by a compromised `checks` job.
- Replay of evidence from another run, commit, or attempt.
- PR control of the `pull_request` workflow definition.
- The gate reading a PR-controlled `.vouch/**` if it checks out the PR head.
- Hidden execution through `approvals.verify_command` or any other command in
  PR-controlled policy.
- Check honesty: a check can still exit 0 without testing the claim. Calibration,
  mutation testing, and red-team coverage remain separate controls.

The split is necessary. It is not sufficient for the authenticity criterion in
#103.

## 5. Authenticity options

| Option                                          | What it proves                                                                                     | What it does not prove                                                       | Main risk                                                                                                  | Verdict for the criterion           |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| A. Unsigned bundle plus hashes                  | Internal consistency and binding to files and commit                                               | Who produced the evidence; that checks ran; that results are honest          | Compromised `checks` can fabricate and rehash                                                              | Rejected                            |
| B. Sign inside `checks`                         | The key was used                                                                                   | That the signer observed honest results; that the checks ran correctly       | Key is exposed to PR code; a compromised job signs its own fabrication; A1-class exposure                  | Rejected                            |
| C. `workflow_run` plus download and hash checks | The workflow definition came from the default branch; the artifact was transported                 | That the artifact was produced by a trusted process; that checks were honest | Artifact is still from untrusted `checks`; elevated permissions and secrets; untrusted checkout of PR code | Rejected alone                      |
| D. Trusted supervisor with isolated execution   | A trusted harness controlled execution, observed exit codes and outputs, and produced the evidence | That the check semantics are correct; that the sandbox cannot be escaped     | Sandbox escape; harness complexity; operational cost; workflow-definition trust                            | Selected: D3 controller + D2 worker |
| E. Split only, narrower guarantee               | The gate runner was not directly poisoned                                                          | Any of the authenticity properties                                           | Fabricated evidence remains accepted; fails the #103 criterion                                             | Rejected                            |

Option B needs an explicit distinction: a remote signer that signs whatever the
`checks` job sends authenticates the requester, not the results. It only helps
if the signer independently executes the checks or applies a policy that the
compromised job cannot satisfy. A private key in `checks` recreates the A1
exposure and is not acceptable.

Option C is a workflow-definition improvement, not an evidence-authenticity
mechanism. It can be layered later. It must not check out untrusted code or
treat downloaded artifacts as trusted, and it brings its own permission and
secret risks.

Option D has three variants:

- **D1 — supervisor in the same workflow.** Discarded as the final
  architecture. It requires external workflow protection anyway and does not
  solve the shared-runner isolation problem by itself.
- **D2 — external trusted runner or service.** Selected as the ephemeral
  execution boundary: a disposable VM runs the untrusted checks, the supervisor
  stays outside it, and the worker cannot write the authorized evidence. This
  is not a permanent external controller and not a persistent self-hosted
  runner.
- **D3 — `workflow_run` plus trusted re-execution.** Selected as the trusted
  controller. The default-branch workflow resolves the PR metadata through the
  API, starts the ephemeral worker, and re-executes the checks under the
  supervisor. Downloading the `checks` artifact from `workflow_run` is not
  enough.

The selected architecture is **D3 for orchestration and D2 for execution**. The
controller is trusted by its definition on the default branch; the worker is
untrusted; the supervisor and gate are trusted. The PR workflow may still run
diagnostic checks, but its artifact has no authority. The controller must
re-execute the checks or verify results from another trusted source.

All variants still require a sandbox boundary and a trusted harness. If the
check can escape the sandbox and modify the harness, the authenticity guarantee
collapses. The design must state the isolation primitive, its limitations, and
how the harness is protected.

## 6. Evidence binding

The evidence envelope must bind the result to the exact execution and trust
base. The following fields are proposed, not a schema change:

- `schema_version`
- `authority`: `transported` or `authorized`
- `producer`: `checks` or `trusted-supervisor/v1`
- `supervisor_version`, `supervisor_sha256`
- `sandbox_image_digest`
- `trusted_check_sha256`: hash of the check definition or trusted check code
  from the base trust base
- `repository`: `owner/name`
- `pull_request`: number
- `head_sha`: the reviewed PR head
- `base_sha`: the PR base from the event
- `merge_base_sha`: the base used for the diff
- `workflow_run_id`
- `workflow_run_attempt`
- `job`: name and, when available, job id
- `artifact_id`
- `artifact_digest`: GitHub's artifact digest, if available
- `bundle_id`
- `bundle_sha256`
- `policy_sha256`
- `claims_sha256`
- `waivers_sha256`
- `change_sha256`
- `cli_version`, `cli_sha256`, `dist_sha256`
- `created_at`
- `execution`: observed command, exit code, duration, sandbox limits, and
  output hashes

Validation rules:

1. Cross-check repository, PR, head, base, run id, and attempt against the
   workflow event and the GitHub API. Do not trust the envelope's own claims.
2. Require the exact head and base. Reject evidence from another commit, run, or
   attempt.
3. Require `policy_sha256`, `claims_sha256`, `waivers_sha256`, and
   `change_sha256` to match the base trust base. If the PR changes any of them,
   reject before applying the policy.
4. Download by artifact id or digest, not by a mutable name. Reject missing,
   duplicate, oversized, or ambiguous artifacts.
5. Verify the artifact digest, the bundle hash, and the CLI identity. A mismatch
   is a gate failure, not a warning.
6. Reject `authority: transported` when the policy requires authorized evidence.
   A GitHub artifact digest proves transport integrity, not authority.
7. Require `supervisor_sha256`, `sandbox_image_digest`, and
   `trusted_check_sha256` to match the trusted release or base trust base.
8. Fail closed on any missing field. Do not fill defaults from the artifact.

## 7. Implementation acceptance matrix

These are the criteria for accepting an implementation. The runner split alone
cannot pass the fake/rehashed, replay, or credential-isolation rows.

| Test                                               | Required result                                                   |
| -------------------------------------------------- | ----------------------------------------------------------------- |
| Original `preinstall -> BASH_ENV` PoC              | The trusted check still runs                                      |
| Fabricated and rehashed bundle                     | Rejected; the producer has no authority                           |
| Replay from another run or commit                  | Rejected                                                          |
| PR modifies `.vouch/**`                            | Evaluated with the `base_sha` policy                              |
| Worker tries to read credentials                   | Finds none                                                        |
| Worker tries to modify authorized evidence         | Cannot                                                            |
| PR deletes or modifies the triggering workflow     | Cannot obtain a green required check                              |
| Clean control                                      | Passes with authorized evidence                                   |
| Supervisor or worker unavailable                   | Fails closed                                                      |
| Artifact digest, bundle hash, or CLI hash mismatch | Fails closed                                                      |
| Forged run metadata                                | Rejected by API/event cross-check                                 |
| Gate/supervisor execute no PR code                 | Audit shows no `npm ci`, build, `vouch run`, or PR config command |

The split stage demonstrates environment isolation. The fabricated-bundle,
rehashed-bundle, replay, and credential-isolation rows require the D3 controller
and the D2 worker. #103 is not complete at the split stage.

## 8. Guarantee separation

| Property               | Question                                                                      | Satisfied by                                     | Not satisfied by                                |
| ---------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------ | ----------------------------------------------- |
| Runner isolation       | Can PR environment, files, or PATH reach the gate?                            | Separate jobs and fresh runners                  | Hashes, signatures, artifact digests            |
| Execution authenticity | Did a trusted process observe an isolated execution and produce the evidence? | Trusted supervisor, supervisor contract, sandbox | `workflow_run`, artifact digest, `run_id` alone |
| Evidence correctness   | Are the check's semantics and results honest?                                 | Calibration, mutation testing, red team, review  | Supervisor or provenance alone                  |

These are three different guarantees. The design must not let one stand in for
another. A supervisor can authenticate that a check ran and what it returned; it
cannot prove that the check tests the claim correctly.

## 9. Stage sequence

| Stage                               | What it changes                                         | Guarantee                                                 | #103 status                                       |
| ----------------------------------- | ------------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------- |
| Interim runner split                | Separate `checks` and `gate` jobs                       | Environment isolation                                     | Not complete; temporary hardening only, not final |
| Prototype supervisor + ephemeral VM | Lab prototype, no production workflow change            | A compromised worker cannot fabricate authorized evidence | Required first implementation step                |
| D3 controller from `main`           | `workflow_run`, PR metadata, required check             | Trusted controller definition and execution orchestration | Required before production                        |
| Production cutover                  | Replace the PR-workflow gate; branch protection/ruleset | End-to-end authorized evidence and required check         | #103 closes only after the acceptance matrix      |

Implementation starts with the supervisor and ephemeral-VM prototype. Do not
modify the production workflow until the prototype demonstrates that a
compromised worker cannot fabricate an authorized result. A PR that only splits
jobs and declares the bypass resolved is not accepted.

## 10. Out of scope

- No implementation in this note. The implementation is a separate PR and starts
  with the supervisor plus ephemeral-VM prototype.
- No private keys in the worker; no change to the general signing scope of #72.
- No workflow, schema, policy, `.vouch/**`, or release change in this note.
- No release, tag, npm, advisory, A1, A2, or A3 change.
- No claim that the job split alone is an independent trust root or completes
  #103.

## 11. Architecture decision

**Status:** accepted 2026-12-10. No implementation in this note.

### Decision

Use **D3 as the trusted controller** and **D2 as the ephemeral execution
boundary**:

1. **Trusted controller — `workflow_run` from `main`.** The controller verifies
   PR and run metadata through the GitHub API, resolves the exact head and base
   SHA, and obtains the trust base from `base_sha`.
2. **Untrusted worker — disposable VM.** The worker receives the PR code as
   data and runs checks inside a disposable VM. It has no `GITHUB_TOKEN`,
   secrets, credentials, or host access.
3. **Trusted supervisor.** The supervisor stays outside the worker, observes
   execution, collects bounded results, and writes authorized evidence outside
   the worker.
4. **Trusted gate.** The gate uses the published CLI and the verified base trust
   base. It evaluates only authorized evidence and creates the required check
   for the exact PR head SHA.

D1 is discarded as the final architecture. A permanent external D2 controller
is not selected; D2 is used as the execution boundary. E is discarded.

### Non-negotiable conditions

1. **The PR workflow artifact has no authority.** The PR workflow may keep
   running diagnostic checks, but the controller must not download its bundle
   for approval. The artifact can be perfectly rehashed and still false. The
   `workflow_run` event is a trigger, not proof.
2. **The worker is a truly disposable VM.** No persistent self-hosted runner and
   no normal Docker container with host access. The supervisor stays outside the
   VM. The worker returns only bounded execution data: output, process status,
   and captured results. It cannot write the authorized envelope.
3. **The controller does not consume PR configuration.** Policy, claims, check
   definitions, fixtures, waivers, and commands come from `base_sha`. PR code is
   untrusted input. Even `approvals.verify_command` cannot come from the PR
   policy.
4. **The required check belongs to the trusted controller.** The controller
   creates an identifiable check on the PR head SHA, and branch protection or a
   ruleset requires it, ideally restricted to the expected GitHub App. If the
   triggering workflow is removed or changed, the trusted check does not appear
   and the merge remains blocked. No alternative path may let the PR workflow's
   check satisfy the requirement.
5. **No private keys in the worker.** Authenticate evidence with the
   controller's identity and, when an attestation must be stored or transported,
   a short-lived authority available only to the controller. This does not
   expand the general scope of #72.

### `workflow_run` constraints

- It runs from the default branch, but it can receive secrets and write tokens
  the triggering PR workflow did not have. Use least privilege; never pass those
  credentials to the worker.
- `GITHUB_SHA` is the default-branch head, not the PR head. Resolve the PR head
  and base through the API, verify them, and publish the required check against
  the exact PR head SHA.
- Do not check out PR code in the controller and do not treat the downloaded
  artifact as trusted. Re-execute under the supervisor or verify from another
  trusted source.

### Implementation sequence

1. Build the supervisor and ephemeral-VM prototype. Demonstrate that a
   compromised worker cannot fabricate an authorized result, read credentials,
   or modify the authorized envelope.
2. Implement the D3 controller from `main` and validate the acceptance matrix in
   section 7.
3. Cut over the production workflow and make the controller's check required.
   This is a separate trust-base change with its own approval and post-merge
   record.

### What this does not prove

Execution authenticity does not prove that a check is semantically correct.
Calibration, mutation testing, red-team coverage, and human review remain
necessary. The controller and supervisor can prove that a check ran and what it
returned; they cannot prove that the check tests the claim.

### Consequences

- The runner split is an interim isolation measure, not the final architecture.
- The PR workflow's evidence is diagnostic only.
- The controller's required check is the only green path; removing or changing
  the triggering workflow blocks the merge.
- A1/A2/A3, #72, and 0.13.7 remain outside this change.

## 12. Deployment target

**Status:** accepted 2026-12-10.

The controller and worker run on GitHub-hosted x86_64 Linux, pinned to
`ubuntu-24.04` rather than `ubuntu-latest`. This is an ephemeral runner; no
persistent self-hosted runner is required.

The job must perform a preflight:

1. Require `/dev/kvm` to be a character device.
2. Apply the documented udev rule so the runner user can open it:

   ```bash
   echo 'KERNEL=="kvm", GROUP="kvm", MODE="0666", OPTIONS+="static_node=kvm"' \
     | sudo tee /etc/udev/rules.d/99-kvm4all.rules
   sudo udevadm control --reload-rules
   sudo udevadm trigger --name-match=kvm
   ```

3. Open `/dev/kvm` and require `KVM_GET_API_VERSION` to return `12`.
4. Fail closed if any step fails. Do not fall back to a non-isolated worker.

The hosted path uses bubblewrap as the rootless runner. Jailer remains the
runner for a dedicated root/KVM host and is not required on the hosted path.

A live check on `ubuntu-latest` (Ubuntu 26.04, 4 vCPU) and `ubuntu-24.04`
(x86_64) found `/dev/kvm` as `root:kvm` mode `660`; after the udev rule it was
`0666` and `KVM_GET_API_VERSION` returned `12`. The full prototype matrix then
passed on hosted `ubuntu-latest` with bubblewrap in
[run 48460563310](https://github.com/OctavioRodriguezPaseyro/vouch-gate/actions/runs/48460563310).

GitHub documents nested virtualization as technically possible but
**experimental and not officially supported**. The hosted ARM64 fleet does not
expose KVM. This deployment is accepted with that risk: pin the runner image,
run the preflight, and treat a missing or changed `/dev/kvm` as a gate failure.
The controller must remain worker-agnostic: if an officially supported worker is
required, it must be able to target an external or ephemeral KVM worker without
changing the evidence protocol.

## References

- [#101](https://github.com/OctavioRodriguezPaseyro/vouch-gate/pull/101) —
  trusted self-gate release resolution.
- [#103](https://github.com/OctavioRodriguezPaseyro/vouch-gate/issues/103) —
  reproduced runner poisoning and acceptance criteria.
- [#104](https://github.com/OctavioRodriguezPaseyro/vouch-gate/pull/104) —
  corrected self-gate guarantee.
- [A1/A2 advisory](https://github.com/OctavioRodriguezPaseyro/vouch-gate/security/advisories/GHSA-8q6g-5qp7-8wp2)
  — why signing keys must not be exposed to PR code.
- [#72](https://github.com/OctavioRodriguezPaseyro/vouch-gate/issues/72) —
  Sigstore, key rotation, and signed attestations.
- [`trust-boundary.md`](trust-boundary.md) and
  [`release-consistency.md`](release-consistency.md) — current documented
  boundaries.

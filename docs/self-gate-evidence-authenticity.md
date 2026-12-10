# Self-gate evidence authenticity — design note

**Status:** draft for owner review. This note does not change `.vouch/**`, the
workflows, the evidence schema, the policy, the trust base, or any release. It
records the problem, the threat model, the options, and the decision that is
still open. No option is selected here.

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

| Component               | Executes                                                      | Trust                                 | Allowed                                                                                                                          | Must not                                                                                                              |
| ----------------------- | ------------------------------------------------------------- | ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `checks` job            | PR code, `npm ci`, build, checks                              | untrusted                             | read the repo; write its workspace and temp; upload transported evidence                                                         | receive secrets or signing keys; define the gate policy; produce authorized evidence; affect `gate` or the supervisor |
| Untrusted check process | PR check code inside the sandbox                              | untrusted                             | read-only inputs; write sandbox scratch; use the sandbox network policy                                                          | access runner environment or credentials; write to the supervisor; mount the host; use a Docker socket                |
| Trusted supervisor      | Base trust-base config, sandbox lifecycle, result observation | trusted                               | read the base trust base; prepare the sandbox; start execution; capture exit codes, output, artifacts; write authorized evidence | execute the check in its own process; treat PR files as supervisor instructions; expose secrets or host paths         |
| `gate`                  | Verified CLI only                                             | trusted process reading hostile input | download and verify authorized evidence; evaluate the base policy                                                                | execute PR scripts, PR checks, or PR-controlled config commands; accept transported evidence as authorized            |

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

### 3.1 Workflow trust boundary

The `pull_request` workflow definition is still under PR influence. The scope
gate detects a workflow change; it does not prevent the modified workflow from
running or from removing the supervisor job.

A supervisor inside the same workflow (D1) is therefore **not an independent
trust root** by itself. It provides execution authenticity only under an
explicit external condition: the workflow definition and trigger that
instantiate the supervisor must come from a ref the PR cannot write, and the
required check must be enforced by branch protection or a ruleset so the PR
cannot remove or replace it. Examples to evaluate later include a protected
`workflow_run` workflow from the default branch, an organization-required
workflow, or an equivalent externally protected workflow. The specific
mechanism is part of the pending decision.

If that condition is absent, D1 can still isolate the check environment, but it
does not establish that a compromised PR could not have replaced the supervisor.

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

| Option                                          | What it proves                                                                                     | What it does not prove                                                       | Main risk                                                                                                  | Verdict for the criterion |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------- |
| A. Unsigned bundle plus hashes                  | Internal consistency and binding to files and commit                                               | Who produced the evidence; that checks ran; that results are honest          | Compromised `checks` can fabricate and rehash                                                              | Insufficient              |
| B. Sign inside `checks`                         | The key was used                                                                                   | That the signer observed honest results; that the checks ran correctly       | Key is exposed to PR code; a compromised job signs its own fabrication; A1-class exposure                  | Insufficient and unsafe   |
| C. `workflow_run` plus download and hash checks | The workflow definition came from the default branch; the artifact was transported                 | That the artifact was produced by a trusted process; that checks were honest | Artifact is still from untrusted `checks`; elevated permissions and secrets; untrusted checkout of PR code | Insufficient alone        |
| D. Trusted supervisor with isolated execution   | A trusted harness controlled execution, observed exit codes and outputs, and produced the evidence | That the check semantics are correct; that the sandbox cannot be escaped     | Sandbox escape; harness complexity; operational cost; workflow-definition trust                            | Candidate                 |
| E. Split only, narrower guarantee               | The gate runner was not directly poisoned                                                          | Any of the authenticity properties                                           | Fabricated evidence remains accepted; fails the #103 criterion                                             | Does not satisfy #103     |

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

- **D1 — supervisor in the same workflow.** The `gate` job hosts a trusted
  supervisor process that launches each check in a disposable sandbox; the
  supervisor, not the check, writes authorized evidence. D1 requires the
  workflow-trust condition in section 3.1; without it, D1 is an execution
  isolation mechanism inside a PR-influenced workflow, not an independent root.
- **D2 — external trusted runner or service.** A separate protected workflow or
  service executes the checks in a disposable environment and produces the
  authorized evidence. The PR cannot access its signing or attestation
  authority. D2 needs its own protected definition and authority model; being
  external is not automatically trustworthy.
- **D3 — `workflow_run` plus trusted re-execution.** The default-branch workflow
  starts a clean job that re-executes the checks in disposable sandboxes or
  verifies results from another trusted source. Downloading the `checks`
  artifact from `workflow_run` is not enough.

All three require a sandbox boundary and a trusted harness. If the check can
escape the sandbox and modify the harness, the authenticity guarantee collapses.
The design must state the isolation primitive, its limitations, and how the
harness is protected.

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

## 7. Acceptance matrix

| Case                                     | Expected result                                                                               | Satisfied by           |
| ---------------------------------------- | --------------------------------------------------------------------------------------------- | ---------------------- |
| Original `preinstall -> BASH_ENV` PoC    | `checks` may be poisoned; `gate` is unaffected and does not go green                          | Runner split           |
| Clean control                            | Normal PR passes                                                                              | Runner split           |
| Fabricated all-pass bundle from `checks` | `gate` rejects it; a compromised `checks` cannot produce an accepted approval                 | Supervisor             |
| Rehashed bundle                          | `gate` rejects it because the producer is not authorized, even when `bundle_id` is recomputed | Supervisor             |
| Replay from another run/commit/attempt   | `gate` rejects it through binding and API/event cross-check                                   | Supervisor + binding   |
| Missing artifact                         | `gate` fails closed                                                                           | Gate                   |
| Artifact digest or bundle hash mismatch  | `gate` fails closed                                                                           | Gate                   |
| Environment contamination in `checks`    | `gate` and supervisor are unaffected                                                          | Runner split           |
| Gate/supervisor execute no PR code       | Audit shows no `npm ci`, build, `vouch run`, or PR config command                             | Runner split           |
| Trust-base change                        | `gate` rejects it using the base policy                                                       | Gate + base trust base |
| Forged run metadata                      | `gate` rejects it through API/event cross-check                                               | Supervisor + binding   |
| Workflow definition change               | Out of scope for the split; requires the workflow-trust stage                                 | Workflow trust         |
| CLI tarball/CLI/dist hash mismatch       | `gate` fails closed                                                                           | Gate                   |

The runner-split stage demonstrates environment isolation. It does **not**
demonstrate authenticity. The fabricated-bundle and rehashed-bundle cases are
satisfied only when a trusted supervisor or an equivalent trusted producer is
in place. #103 is not complete at the split stage.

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

| Stage              | Guarantee                                                         | Satisfies #103?                                              | Condition                                                                                    |
| ------------------ | ----------------------------------------------------------------- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| Runner split       | Isolates the gate environment from `checks` poisoning             | No; interim hardening only                                   | Must not be described as completing the authenticity criterion                               |
| Trusted supervisor | Establishes authorized evidence from isolated execution           | Yes for fabricated/rehashed evidence, subject to the sandbox | Supervisor contract, sandbox isolation, base trust base, and workflow-trust condition for D1 |
| Workflow trust     | Protects the workflow definition and trigger from PR modification | Adds workflow trust; not authenticity by itself              | Protected workflow, least privilege, no untrusted checkout, re-execution or trusted source   |

The split can be an interim step, but it is not a partial implementation that
already meets #103. The gate cannot accept evidence produced exclusively by
`checks` as authentic. `workflow_run` is a second-stage workflow improvement,
not a substitute for evidence authenticity, and D3 must re-execute checks under
trusted supervision or verify results from another trusted source.

## 10. Out of scope

- No decision between `workflow_run`, a trusted supervisor, or an external
  runner.
- No signing keys in `checks`; no change to the general signing scope of #72.
- No workflow, schema, policy, `.vouch/**`, or release change in this note.
- No release, tag, npm, advisory, A1, A2, or A3 change.
- No claim that the job split alone is an independent trust root.

## 11. Pending architecture decision

**Decision required:** how to establish evidence authenticity so that a
compromised `checks` job cannot make `gate` accept a fabricated or rehashed
approval, without exposing signing material to PR code.

Options to decide:

1. **D1 — trusted supervisor in the same workflow.** Smallest operational
   change, but requires a credible sandbox, the supervisor contract, and the
   workflow-trust condition. Without external workflow protection, D1 is not an
   independent root.
2. **D2 — external trusted runner or service.** Stronger separation and
   authority isolation, but more infrastructure, its own protected definition,
   and possibly overlap with #72.
3. **D3 — `workflow_run` plus trusted re-execution.** Strongest workflow and
   execution boundary, but the largest and riskiest change; it must re-execute
   or verify from a trusted source, not just download the `checks` artifact.
4. **E — narrower guarantee.** Split only and explicitly document that
   fabricated evidence is out of scope. This does not satisfy the #103
   criterion and should be a conscious product decision, not an accident.

Decision criteria:

- no secrets or signing keys in `checks`;
- no PR code or PR config command in `gate` or the supervisor;
- the supervisor's instructions come from the base trust base;
- evidence bound to repository, PR, head, base, run, and attempt;
- replay resistance;
- sandbox escape resistance and a stated isolation primitive;
- workflow-definition protection when the supervisor shares the workflow;
- compatibility with #72 and the zero-runtime-dependency constraint;
- operational cost, latency, and auditability;
- fail-closed behavior for every missing or mismatched field.

**No option is selected in this note.** The runner split is an interim
environment-isolation step. The authenticity criterion is not complete until a
trusted producer or an equivalent trusted mechanism is approved and the
acceptance matrix can be demonstrated.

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

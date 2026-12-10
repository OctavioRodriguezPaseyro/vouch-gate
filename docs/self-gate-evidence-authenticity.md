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

## 2. Threat model

The attacker controls everything the PR is allowed to change: `package.json`,
`package-lock.json`, check scripts, fixtures, tests, and source. The attacker
does not control GitHub, npm, the release tag, or the gate runner.

In the current `pull_request` workflow, assume the PR can also influence the
workflow definition until the second stage in section 9. The scope gate records
that change, but it does not make the workflow file immutable.

A compromised `checks` job can:

- execute arbitrary code as the runner user;
- read the repository, the base commit, and the PR;
- write files in the workspace and `$RUNNER_TEMP`;
- write `GITHUB_ENV`, `GITHUB_PATH`, and step outputs for later steps in the
  same job;
- use the network unless the job restricts it;
- upload artifacts, including misleading names or contents;
- fabricate check results, artifact hashes, and an internally consistent
  `bundle_id`;
- replay an old bundle or an artifact from another run;
- try to exploit a gate step through PR-controlled configuration.

A compromised `checks` job cannot, by design:

- read the `gate` job's environment or secrets;
- write to the `gate` job's workspace;
- change GitHub's run id, run attempt, head SHA, or base SHA;
- change the published tarball or its `release.json` identity.

The attacker's goal is to make `gate` accept a pass for a PR that should fail,
or to make the gate evaluate a different trust base than the one under review.
This note does not cover compromise of GitHub, npm, the runner image, or the
release pipeline; those are separate trust assumptions covered by release
identity and signing work.

## 3. Trust boundary

| Component | Executes                         | Trust                                 | Allowed                                                                                      | Must not                                                                                                           |
| --------- | -------------------------------- | ------------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `checks`  | PR code, `npm ci`, build, checks | untrusted                             | read the repo; write its workspace and temp; upload an evidence artifact                     | receive secrets or signing keys; define the gate policy; affect `gate`                                             |
| `gate`    | verified CLI only                | trusted process reading hostile input | download the artifact; read the base trust base; verify hashes and metadata; evaluate policy | execute PR scripts, PR checks, or PR-controlled config commands; trust artifact metadata without cross-checking it |

Design rules:

1. `checks` and `gate` run in different jobs on fresh runners. They do not share
   a workspace, environment file, `PATH`, or mutable cache. A cache that can
   carry files from `checks` to `gate` is a violation.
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
| D. Trusted supervisor with isolated execution   | A trusted harness controlled execution, observed exit codes and outputs, and produced the evidence | That the check semantics are correct; that the sandbox cannot be escaped     | Sandbox escape; harness complexity; operational cost                                                       | Candidate                 |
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

- **D1 — supervisor in the same workflow.** The `gate` job launches each check
  in a disposable sandbox with no host environment or secrets, and the trusted
  harness records the result. The check code is still untrusted, but it cannot
  write the final evidence envelope.
- **D2 — external trusted runner or service.** A separate protected workflow or
  service executes the checks in a disposable environment and produces the
  evidence. The PR cannot access its signing or attestation authority.
- **D3 — `workflow_run` plus trusted re-execution.** The default-branch workflow
  starts a clean job that re-executes checks in disposable sandboxes instead of
  trusting the PR workflow's artifact. This combines the workflow-definition
  and execution-isolation improvements, but is the largest change.

All three require a sandbox boundary and a trusted harness. If the check can
escape the sandbox and modify the harness, the authenticity guarantee collapses.
The design must state the isolation primitive (container, VM, or equivalent),
its limitations, and how the harness is protected.

## 6. Evidence binding

The evidence envelope must bind the result to the exact execution and trust
base. The following fields are proposed, not a schema change:

- `schema_version`
- `producer`: `checks` or `trusted-supervisor/v1`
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
- `execution`: for a supervisor, the observed command, exit code, duration,
  sandbox image digest, and output hashes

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
6. Reject a bundle whose `producer` is `checks` when the policy requires a
   trusted producer. The current `WARN UNSIGNED_BUNDLE` is not sufficient for
   this criterion.
7. Fail closed on any missing field. Do not fill defaults from the artifact.

## 7. Acceptance matrix

| Case                                     | Expected result                                                               | Stage  |
| ---------------------------------------- | ----------------------------------------------------------------------------- | ------ |
| Original `preinstall -> BASH_ENV` PoC    | `checks` may be poisoned; `gate` is unaffected and does not go green          | First  |
| Clean control                            | Normal PR passes                                                              | First  |
| Fabricated all-pass bundle from `checks` | `gate` rejects it; a compromised `checks` cannot produce an accepted approval | First  |
| Rehashed bundle                          | `gate` rejects it even when `bundle_id` is recomputed                         | First  |
| Replay from another run/commit/attempt   | `gate` rejects it                                                             | First  |
| Missing artifact                         | `gate` fails closed                                                           | First  |
| Artifact digest or bundle hash mismatch  | `gate` fails closed                                                           | First  |
| Environment contamination in `checks`    | `gate` is unaffected                                                          | First  |
| Gate job executes no PR code             | Audit shows no `npm ci`, build, `vouch run`, or PR config command             | First  |
| Trust-base change                        | `gate` rejects it using the base policy                                       | First  |
| Forged run metadata                      | `gate` rejects it through API/event cross-check                               | First  |
| Workflow definition change               | Out of scope for the split; expected to remain until the second stage         | Second |
| CLI tarball/CLI/dist hash mismatch       | `gate` fails closed                                                           | First  |

A successful first implementation must demonstrate the authenticity cases, not
only that a valid JSON file was accepted. If the design cannot demonstrate the
fabricated-bundle case, the first implementation must not merge.

## 8. Out of scope

- No decision between `workflow_run`, a trusted supervisor, or an external
  runner.
- No signing keys in `checks`; no change to the general signing scope of #72.
- No workflow, schema, policy, `.vouch/**`, or release change in this note.
- No release, tag, npm, advisory, A1, A2, or A3 change.
- No claim that the job split alone is an independent trust root.

## 9. Pending architecture decision

**Decision required:** how to establish evidence authenticity so that a
compromised `checks` job cannot make `gate` accept a fabricated or rehashed
approval, without exposing signing material to PR code.

Options to decide:

1. **D1 — trusted supervisor in the same workflow.** Smallest operational
   change, but requires a credible sandbox and a trusted harness.
2. **D2 — external trusted runner or service.** Stronger separation and
   authority isolation, but more infrastructure and possibly overlap with #72.
3. **D3 — `workflow_run` plus trusted re-execution.** Strongest workflow and
   execution boundary, but the largest and riskiest change.
4. **E — narrower guarantee.** Split only and explicitly document that
   fabricated evidence is out of scope. This does not satisfy the #103
   criterion and should be a conscious product decision, not an accident.

Decision criteria:

- no secrets or signing keys in `checks`;
- no PR code or PR config command in `gate`;
- evidence bound to repository, PR, head, base, run, and attempt;
- replay resistance;
- sandbox escape resistance and a stated isolation primitive;
- compatibility with #72 and the zero-runtime-dependency constraint;
- operational cost, latency, and auditability;
- fail-closed behavior for every missing or mismatched field.

**No option is selected in this note.** The first implementation is the
`checks`/`gate` split only after this decision is approved and the acceptance
matrix can be demonstrated. `workflow_run` is a second stage, not a substitute
for evidence authenticity.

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

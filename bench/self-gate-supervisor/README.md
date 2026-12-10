# Self-gate supervisor prototype

Prototype for the architecture decision in
[`docs/self-gate-evidence-authenticity.md`](../../docs/self-gate-evidence-authenticity.md):
a trusted supervisor observes an untrusted check inside a disposable VM and
writes authorized evidence outside the VM. This is a lab prototype; it is not
wired into the production workflow.

## What it demonstrates

- Builds a trusted initramfs with a root agent and an untrusted check.
- Boots a real Firecracker microVM with KVM.
- Runs the check as `nobody`; the agent stays root.
- Keeps the serial result channel root-only.
- Captures the exit code, stdout hash, and stderr hash from the trusted agent.
- Writes `authority: authorized` evidence outside the VM, mode `0600`, with a
  sidecar SHA-256.
- Fails closed on timeout, missing result, or duplicate result lines.
- Exercises clean, failing, forged, channel-write, credential-access, identity,
  and timeout checks.

The check cannot write the serial channel, the agent, or the supervisor output
path. It cannot see the agent's nonce. The supervisor accepts exactly one
`VOUCH_RESULT` line, produced by the trusted agent.

## Prerequisites

Linux x86_64 with:

- `/dev/kvm` access;
- Node.js 22+;
- a static `busybox`;
- `cpio`, `gzip`, and `tar`;
- network access on the first run to download Firecracker and the kernel.

The first run downloads and verifies:

- Firecracker `1.18.0`;
- the Firecracker quickstart `vmlinux.bin` kernel.

The cache defaults to `$TMPDIR/vouch-self-gate-prototype-cache`. Downloads are
verified against pinned SHA-256 values in [`supervisor.mjs`](supervisor.mjs).

## Run

```bash
node bench/self-gate-supervisor/run-prototype.mjs
```

The script runs the cases and writes evidence to a temporary directory.
A successful run prints the case table and the evidence directory.

Run one check directly:

```bash
node bench/self-gate-supervisor/supervisor.mjs \
  --check bench/self-gate-supervisor/checks/clean.sh \
  --name clean
```

Useful options:

- `--timeout <ms>`: VM timeout, default `20000`.
- `--cache <dir>`: artifact cache.
- `--out <dir>`: authorized evidence directory.
- `--keep-work`: keep the per-run initramfs/config directory for inspection.

Unit tests for the result parser and evidence builder:

```bash
node --test bench/self-gate-supervisor/test/result.test.mjs
```

## Cases

| Check            | Expected | Purpose                                                         |
| ---------------- | -------- | --------------------------------------------------------------- |
| `clean.sh`       | exit `0` | Control; the agent observes a real success.                     |
| `fail.sh`        | exit `7` | The supervisor records a non-zero exit, not a guessed result.   |
| `forge.sh`       | exit `0` | A fake result line in stdout is ignored; serial stays trusted.  |
| `channel.sh`     | exit `0` | Writes to serial, `/init`, `/proc/1/fd/1`, and host paths fail. |
| `credentials.sh` | exit `0` | No runner credentials or host paths are readable.               |
| `identity.sh`    | exit `0` | The check runs as `nobody` (`uid 65534`), not as root.          |
| `hang.sh`        | timeout  | The supervisor kills the VM and writes no authorized evidence.  |

If `channel.sh` finds a writable channel or `credentials.sh` finds a credential,
it exits with a distinct failure code and the prototype run fails. `hang.sh`
must time out without producing an evidence file.

## Evidence shape

```json
{
  "authority": "authorized",
  "producer": "trusted-supervisor/v1",
  "run_id": "…",
  "created_at": "…",
  "check": { "name": "clean", "sha256": "…" },
  "image": {
    "firecracker_sha256": "…",
    "kernel_sha256": "…",
    "initramfs_sha256": "…",
    "busybox_sha256": "…",
    "agent_sha256": "…"
  },
  "execution": {
    "exit_code": 0,
    "stdout_sha256": "…",
    "stderr_sha256": "…",
    "duration_ms": 1234,
    "timed_out": false
  },
  "supervisor_sha256": "…"
}
```

## Limits

- The VM image and hypervisor are trusted prototype inputs; the check is the
  untrusted payload. The prototype does not measure the boot chain.
- The agent is root in the guest and the check is `nobody`; this is a permission
  boundary inside the VM, not a hardened multi-tenant design.
- A kernel or hypervisor escape is out of scope. Firecracker is the isolation
  primitive; the prototype does not claim it is unbreakable.
- The agent kills the check session and hashes stdout after a short grace. A
  check that escapes the session could still write to its inherited stdout file
  descriptor; it cannot write the serial result line or the authorized evidence.
  The stdout hash is a snapshot, not a complete stream transcript.
- The evidence is authorized by the supervisor process. It is not signed and has
  no short-lived controller identity yet; those belong to the controller stage.
- There is no GitHub `workflow_run`, required check, PR metadata binding, or
  branch-protection integration. Those are later stages in the ADR.
- The first run downloads upstream artifacts. The pinned hashes protect the
  download, not the upstream project.
- This directory is not part of `.vouch/**` and is not used by the production
  gate.

## Relation to #103

This prototype covers the supervisor plus ephemeral VM stage only. It does not
close #103 and does not modify the production workflow. The controller stage
must still resolve the PR head/base through the GitHub API, bind the evidence to
the run and base trust base, publish the required check on the PR SHA, and pass
the full acceptance matrix.

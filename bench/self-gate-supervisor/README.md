# Self-gate supervisor prototype

Prototype for the architecture decision in
[`docs/self-gate-evidence-authenticity.md`](../../docs/self-gate-evidence-authenticity.md):
a trusted supervisor observes an untrusted check inside a disposable VM and
writes authorized evidence outside the VM. This is a lab prototype; it is not
wired into the production workflow.

## What it demonstrates

- Boots a real Firecracker microVM with KVM.
- Never executes Firecracker directly. It uses Jailer when running as root and a
  bubblewrap sandbox as the rootless equivalent for local runs.
- Builds a trusted initramfs with a root agent and an untrusted check.
- Runs the check as `nobody`; the agent stays root.
- Keeps the serial result channel root-only and rejects a writable/readable
  channel before running the check.
- Generates a per-run challenge in the supervisor, delivers it through a
  root-only initramfs file, deletes it before the check, and compares the
  returned challenge exactly.
- Parses only the guest serial on stdout; VMM stderr is a separate diagnostics
  channel.
- Caps serial and VMM stderr bytes and kills the VM if the budget is exceeded.
- Uses one deadline policy: the agent reports `VOUCH_TIMEOUT`, and the supervisor
  rejects it without writing evidence. The supervisor's hard timeout is a
  fallback for a wedged VM.
- Confines the check path to an allowed root, rejects symlinks, and enforces a
  size limit before copying it into the initramfs.
- Writes `authority: authorized` evidence outside the VM, mode `0600`, with a
  sidecar SHA-256.
- Exercises clean, failing, forged, channel-write, credential-access, identity,
  timeout, symlink, and size-limit cases.

The check cannot write the serial channel, the agent, the challenge file, or the
supervisor output path. It cannot see the challenge. The supervisor accepts
exactly one `VOUCH_RESULT` line with the expected challenge.

## Trusted computing base

The guest kernel is part of the trusted computing base. Root/nobody separation
is a permission boundary for ordinary check code, not a defense against a guest
kernel privilege escalation. If the check exploits the guest kernel and becomes
root, it can forge the serial result. The VM boundary protects the host; it does
not make the guest kernel trusted because its hash is recorded.

The host kernel/KVM, Firecracker, Jailer or bubblewrap, the trusted agent, and
the supervisor are also trusted inputs. The hash of an image identifies its
bytes; it does not prove the absence of vulnerabilities. A kernel or hypervisor
escape is outside this prototype's claim.

## Prerequisites

Linux x86_64 with:

- `/dev/kvm` access;
- Node.js 22+;
- a static `busybox`;
- `cpio`, `gzip`, and `tar`;
- `prlimit` and `bubblewrap` for the rootless runner;
- root access if you want to exercise the Jailer runner;
- network access on the first run to download Firecracker and the kernel.

The first run downloads and verifies:

- Firecracker `1.18.0`;
- the matching Jailer `1.18.0`;
- the Firecracker quickstart `vmlinux.bin` kernel.

The cache defaults to `$TMPDIR/vouch-self-gate-prototype-cache`. Firecracker,
Jailer, and the kernel are verified against pinned SHA-256 values in
[`supervisor.mjs`](supervisor.mjs). The rootless runner also records the
bubblewrap binary hash.

## Run

```bash
node bench/self-gate-supervisor/run-prototype.mjs
```

The script runs the fast cases and writes evidence to a temporary directory.
On a root host, `--runner auto` selects Jailer; otherwise it selects
bubblewrap. It never falls back to a direct Firecracker process. If neither
runner is available, the prototype fails.

Run one check directly:

```bash
node bench/self-gate-supervisor/supervisor.mjs \
  --check bench/self-gate-supervisor/checks/clean.sh \
  --name clean
```

Useful options:

- `--runner <auto|jailer|bwrap>`: force a runner. `jailer` requires root.
- `--check-root <dir>`: allowed root for the check file.
- `--timeout <ms>`: hard VM timeout, default `20000`. The agent deadline is
  `timeout - 3000ms`; the supervisor hard timeout is the fallback.
- `--cache <dir>`: artifact cache.
- `--out <dir>`: authorized evidence directory.
- `--keep-work`: keep the per-run initramfs/config directory for inspection.

Unit tests for the result parser, challenge, evidence builder, and check
confinement:

```bash
node --test bench/self-gate-supervisor/test/*.test.mjs
```

Slow timeout policy test (a check exceeds the agent deadline with a 30-second
outer timeout; no evidence is written):

```bash
node bench/self-gate-supervisor/run-timeout-policy.mjs
```

## Runner isolation

- **Jailer (root):** dedicated UID/GID `10000`, chroot, new PID namespace,
  cgroup v2 `memory.max` and `pids.max`, `no-file` and `fsize` resource limits,
  a clean environment, and only the jail directory exposed to Firecracker.
- **bubblewrap (rootless):** user, mount, PID, network, IPC, UTS, and cgroup
  namespaces; a minimal read-only root; only Firecracker, the kernel, the
  initramfs, the config, `/dev/kvm`, `/proc`, and a `/tmp` tmpfs; `--clearenv`,
  `--cap-drop ALL`, `--die-with-parent`, and `prlimit` file-size/fd bounds.
  Bubblewrap is an equivalent local sandbox, not a cgroup-based Jailer
  replacement. The production path is Jailer.

Both runners receive no supervisor environment or credentials. The check runs
inside the VM as `nobody`; the VMM runs outside the guest.

## Hosted runner deployment note

A real run on GitHub-hosted `ubuntu-latest` (x86_64, Ubuntu 26.04, 4 vCPU)
confirmed:

- `/dev/kvm` exists as `root:kvm` mode `660`; the `runner` user is not in the
  `kvm` group, so opening it fails with permission denied by default.
- The documented udev rule (`MODE="0666"`, `static_node=kvm`) makes it
  accessible; `KVM_GET_API_VERSION` returns 12.
- The full prototype matrix passed with bubblewrap on that runner:
  [run 48460563310](https://github.com/OctavioRodriguezPaseyro/vouch-gate/actions/runs/48460563310).

This is not an officially supported GitHub feature. The GitHub documentation
describes nested virtualization as technically possible but experimental, with
no stability, performance, or compatibility guarantee. Hosted ARM64 runners do
not expose KVM. If an officially supported worker is required, use an ephemeral
self-hosted KVM host or an external microVM service; the controller must check
for `/dev/kvm` and fail closed when it is absent.

## Cases

| Check            | Expected | Purpose                                                        |
| ---------------- | -------- | -------------------------------------------------------------- |
| `clean.sh`       | exit `0` | Control; the agent observes a real success.                    |
| `fail.sh`        | exit `7` | The supervisor records a non-zero exit, not a guessed result.  |
| `forge.sh`       | exit `0` | A fake result line in stdout is ignored; serial stays trusted. |
| `channel.sh`     | exit `0` | Serial, agent, challenge, and host-path writes fail.           |
| `credentials.sh` | exit `0` | No runner credentials, sentinel env, or sensitive paths.       |
| `identity.sh`    | exit `0` | The check runs as `nobody` (`uid 65534`), not as root.         |
| `hang.sh`        | timeout  | The supervisor kills the VM and writes no authorized evidence. |

If `channel.sh` finds a writable channel or `credentials.sh` finds a credential
or sentinel, it exits with a distinct failure code and the prototype run fails.
`hang.sh` must time out without producing an evidence file.

## Evidence shape

```json
{
  "authority": "authorized",
  "producer": "trusted-supervisor/v1",
  "run_id": "…",
  "created_at": "…",
  "runner": { "type": "bwrap", "sha256": "…", "version": "…" },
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
    "timed_out": false,
    "deadline_ms": 19000,
    "challenge_sha256": "…",
    "serial_bytes": 959
  },
  "supervisor_sha256": "…"
}
```

## Limits

- The guest kernel and the VMM runner are trusted prototype inputs; the boot
  chain is not measured.
- Root/nobody inside the guest is not a boundary against a kernel privilege
  escalation. The guest kernel is in the TCB.
- A kernel or hypervisor escape is out of scope. Firecracker is the isolation
  primitive; the prototype does not claim it is unbreakable.
- Bubblewrap is a rootless local equivalent, not the production Jailer path. It
  has namespaces, a minimal mount set, no environment, and resource limits, but
  no cgroup policy.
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

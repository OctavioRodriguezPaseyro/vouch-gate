import { spawn, spawnSync } from "node:child_process";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import {
  chmodSync,
  closeSync,
  copyFileSync,
  existsSync,
  fstatSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { constants as fsConstants } from "node:fs";
import { tmpdir } from "node:os";
import {
  basename,
  dirname,
  isAbsolute,
  join,
  relative,
  resolve,
} from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const AGENT_PATH = join(HERE, "agent", "init.sh");
const DEFAULT_CACHE = join(tmpdir(), "vouch-self-gate-prototype-cache");

const FIRECRACKER_VERSION = "1.18.0";
const FIRECRACKER_TARBALL_URL =
  `https://github.com/firecracker-microvm/firecracker/releases/download/` +
  `v${FIRECRACKER_VERSION}/firecracker-v${FIRECRACKER_VERSION}-x86_64.tgz`;
const FIRECRACKER_TARBALL_SHA256 =
  "1ac8eec866dd5eea14efecf6323e22b23eea24054545338a5b34bc5bca6623cd";
const FIRECRACKER_BINARY_SHA256 =
  "b33f46cd6d88834cf6a4f8d184f08f219809c636236bffd286d233a60602a2ba";
const JAILER_BINARY_SHA256 =
  "ddadbaa15b5c942271a83b7040ca7259c8ccf92a9e08d44cce0b86fa407ba460";
const KERNEL_URL =
  "https://s3.amazonaws.com/spec.ccfc.min/img/quickstart_guide/x86_64/kernels/vmlinux.bin";
const KERNEL_SHA256 =
  "ea5e7d5cf494a8c4ba043259812fc018b44880d70bcbbfc4d57d2760631b1cd6";

const MAX_CHECK_BYTES = 1_048_576;
const MAX_SERIAL_BYTES = 1_048_576;
const MAX_VM_STDERR_BYTES = 1_048_576;
const JAIL_UID = 10_000;
const JAIL_GID = 10_000;
const TIMEOUT_GRACE_MS = 1_000;

const RESULT_PATTERN =
  /^VOUCH_RESULT ([0-9a-f]{32}) exit=(\d{1,3}) stdout_sha256=([0-9a-f]{64}) stderr_sha256=([0-9a-f]{64})$/;
const TIMEOUT_PATTERN = /^VOUCH_TIMEOUT ([0-9a-f]{32})$/gm;
const AGENT_ERROR_PATTERN = /^VOUCH_AGENT_ERROR (.+)$/m;

export function sha256Bytes(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

export function sha256Text(text) {
  return sha256Bytes(Buffer.from(text, "utf8"));
}

export function sha256File(path) {
  return sha256Bytes(readFileSync(path));
}

function commandPath(name) {
  const result = spawnSync("sh", ["-c", 'command -v "$1"', "sh", name], {
    encoding: "utf8",
  });
  const value = result.stdout.trim();
  if (result.status !== 0 || !value) {
    throw new Error(`required command not found: ${name}`);
  }
  return value;
}

function requireCommand(name) {
  if (!commandPath(name))
    throw new Error(`required command not found: ${name}`);
}

async function download(url, destination) {
  process.stderr.write(`download ${url}\n`);
  const response = await fetch(url, { redirect: "follow" });
  if (!response.ok) {
    throw new Error(`download failed: ${url}: HTTP ${response.status}`);
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  writeFileSync(destination, bytes);
  return bytes;
}

function runChecked(command, args, options = {}) {
  const result = spawnSync(command, args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    ...options,
  });
  if (result.status !== 0) {
    throw new Error(
      `${command} ${args.join(" ")} failed: ${result.stderr || result.stdout}`,
    );
  }
  return result;
}

export async function ensureArtifacts(cacheDir = DEFAULT_CACHE) {
  mkdirSync(cacheDir, { recursive: true });

  const firecrackerPath = join(cacheDir, "firecracker");
  const jailerPath = join(cacheDir, "jailer");
  const needsExtract =
    !existsSync(firecrackerPath) ||
    sha256File(firecrackerPath) !== FIRECRACKER_BINARY_SHA256 ||
    !existsSync(jailerPath) ||
    sha256File(jailerPath) !== JAILER_BINARY_SHA256;

  if (needsExtract) {
    const tarballPath = join(
      cacheDir,
      `firecracker-v${FIRECRACKER_VERSION}-x86_64.tgz`,
    );
    if (
      !existsSync(tarballPath) ||
      sha256File(tarballPath) !== FIRECRACKER_TARBALL_SHA256
    ) {
      await download(FIRECRACKER_TARBALL_URL, tarballPath);
    }
    if (sha256File(tarballPath) !== FIRECRACKER_TARBALL_SHA256) {
      throw new Error("Firecracker tarball SHA-256 mismatch");
    }
    const extractDir = join(cacheDir, `extract-${randomUUID()}`);
    mkdirSync(extractDir, { recursive: true });
    try {
      runChecked("tar", ["-xzf", tarballPath, "-C", extractDir]);
      const releaseDir = join(
        extractDir,
        `release-v${FIRECRACKER_VERSION}-x86_64`,
      );
      const extractedFirecracker = join(
        releaseDir,
        `firecracker-v${FIRECRACKER_VERSION}-x86_64`,
      );
      const extractedJailer = join(
        releaseDir,
        `jailer-v${FIRECRACKER_VERSION}-x86_64`,
      );
      if (!existsSync(extractedFirecracker) || !existsSync(extractedJailer)) {
        throw new Error(
          "Firecracker or Jailer binary missing after extraction",
        );
      }
      copyFileSync(extractedFirecracker, firecrackerPath);
      copyFileSync(extractedJailer, jailerPath);
      chmodSync(firecrackerPath, 0o755);
      chmodSync(jailerPath, 0o755);
    } finally {
      rmSync(extractDir, { recursive: true, force: true });
    }
  }
  if (sha256File(firecrackerPath) !== FIRECRACKER_BINARY_SHA256) {
    throw new Error("Firecracker binary SHA-256 mismatch");
  }
  if (sha256File(jailerPath) !== JAILER_BINARY_SHA256) {
    throw new Error("Jailer binary SHA-256 mismatch");
  }
  const kernelPath = join(cacheDir, "vmlinux.bin");
  if (!existsSync(kernelPath) || sha256File(kernelPath) !== KERNEL_SHA256) {
    await download(KERNEL_URL, kernelPath);
  }
  if (sha256File(kernelPath) !== KERNEL_SHA256) {
    throw new Error("Firecracker kernel SHA-256 mismatch");
  }

  const busyboxPath = commandPath("busybox");
  const bwrapPath = commandPath("bwrap");
  const prlimitPath = commandPath("prlimit");
  requireCommand("cpio");
  requireCommand("gzip");
  requireCommand("tar");

  return {
    firecrackerPath,
    jailerPath,
    kernelPath,
    busyboxPath,
    bwrapPath,
    prlimitPath,
    firecrackerSha256: FIRECRACKER_BINARY_SHA256,
    jailerSha256: JAILER_BINARY_SHA256,
    kernelSha256: KERNEL_SHA256,
    busyboxSha256: sha256File(busyboxPath),
    bwrapSha256: sha256File(bwrapPath),
    bwrapVersion: spawnSync(bwrapPath, ["--version"], {
      encoding: "utf8",
    }).stdout.trim(),
  };
}

export function selectRunner(requested = "auto", artifacts) {
  const root = typeof process.getuid === "function" && process.getuid() === 0;
  if (requested === "jailer" || (requested === "auto" && root)) {
    if (!root) throw new Error("the jailer runner requires root");
    return {
      type: "jailer",
      sha256: artifacts.jailerSha256,
      version: FIRECRACKER_VERSION,
    };
  }
  if (requested === "bwrap" || requested === "auto") {
    if (!artifacts.bwrapPath) {
      throw new Error(
        "no isolated runner available: run as root for Jailer or install bubblewrap",
      );
    }
    return {
      type: "bwrap",
      sha256: artifacts.bwrapSha256,
      version: artifacts.bwrapVersion,
    };
  }
  throw new Error(`unknown runner: ${requested}`);
}

export function readConfinedCheck(checkPath, checkRoot) {
  const root = realpathSync(checkRoot);
  const fd = openSync(checkPath, fsConstants.O_RDONLY | fsConstants.O_NOFOLLOW);
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile()) {
      throw new Error(`check is not a regular file: ${checkPath}`);
    }
    if (stat.size > MAX_CHECK_BYTES) {
      throw new Error(`check exceeds ${MAX_CHECK_BYTES} bytes: ${checkPath}`);
    }
    const real = realpathSync(`/proc/self/fd/${fd}`);
    const rel = relative(root, real);
    if (rel.startsWith("..") || isAbsolute(rel)) {
      throw new Error(`check escapes the allowed root: ${checkPath}`);
    }
    return readFileSync(fd);
  } finally {
    closeSync(fd);
  }
}

function writeAgentFiles(root) {
  const binDir = join(root, "bin");
  const etcDir = join(root, "etc");
  const tmpDir = join(root, "tmp");
  const procDir = join(root, "proc");
  const sysDir = join(root, "sys");
  const devDir = join(root, "dev");
  for (const dir of [binDir, etcDir, tmpDir, procDir, sysDir, devDir]) {
    mkdirSync(dir, { recursive: true });
  }
  chmodSync(tmpDir, 0o755);
  writeFileSync(
    join(etcDir, "passwd"),
    "root:x:0:0:root:/root:/bin/sh\nnobody:x:65534:65534:nobody:/:/bin/sh\n",
  );
  writeFileSync(join(etcDir, "group"), "root:x:0:\nnogroup:x:65534:\n");
}

export function buildInitramfs({
  checkPath,
  checkRoot,
  challenge,
  deadlineMs,
  workDir,
  busyboxPath,
  outPath = join(workDir, "initramfs.cpio.gz"),
}) {
  if (!/^[0-9a-f]{32}$/.test(challenge ?? "")) {
    throw new Error("challenge must be 32 hex characters");
  }
  if (!Number.isInteger(deadlineMs) || deadlineMs <= 0) {
    throw new Error("deadlineMs must be a positive integer");
  }
  const checkBytes = readConfinedCheck(checkPath, checkRoot);
  const root = join(workDir, "initramfs-root");
  rmSync(root, { recursive: true, force: true });
  writeAgentFiles(root);
  copyFileSync(busyboxPath, join(root, "bin", "busybox"));
  chmodSync(join(root, "bin", "busybox"), 0o755);
  copyFileSync(AGENT_PATH, join(root, "init"));
  chmodSync(join(root, "init"), 0o755);
  writeFileSync(join(root, "check.sh"), checkBytes, { mode: 0o755 });
  chmodSync(join(root, "check.sh"), 0o755);
  writeFileSync(join(root, "challenge"), `${challenge}\n`, { mode: 0o600 });
  chmodSync(join(root, "challenge"), 0o600);
  writeFileSync(join(root, "deadline_ms"), `${deadlineMs}\n`, { mode: 0o600 });
  chmodSync(join(root, "deadline_ms"), 0o600);

  runChecked(
    "sh",
    [
      "-c",
      'find . -print0 | cpio --null -o -H newc --owner=0:0 2>/dev/null | gzip -9 > "$OUT"',
    ],
    { cwd: root, env: { ...process.env, OUT: outPath } },
  );

  return {
    initramfsPath: outPath,
    initramfsSha256: sha256File(outPath),
    agentSha256: sha256File(AGENT_PATH),
    checkSha256: sha256Bytes(checkBytes),
    challengeSha256: sha256Text(challenge),
    busyboxSha256: sha256File(busyboxPath),
  };
}

export function writeFirecrackerConfig({
  workDir,
  kernelPath = "/kernel",
  initramfsPath = "/initramfs",
}) {
  const configPath = join(workDir, "firecracker.json");
  const config = {
    "boot-source": {
      kernel_image_path: kernelPath,
      initrd_path: initramfsPath,
      boot_args:
        "console=ttyS0 reboot=k panic=1 pci=off rdinit=/init loglevel=3",
    },
    "machine-config": {
      vcpu_count: 1,
      mem_size_mib: 256,
      smt: false,
    },
    drives: [],
    "network-interfaces": [],
  };
  writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`);
  return configPath;
}

function buildBwrapCommand({ artifacts, configPath, initramfsPath }) {
  const bwrapArgs = [
    "--unshare-all",
    "--die-with-parent",
    "--new-session",
    "--clearenv",
    "--ro-bind",
    artifacts.firecrackerPath,
    "/firecracker",
    "--ro-bind",
    artifacts.kernelPath,
    "/kernel",
    "--ro-bind",
    initramfsPath,
    "/initramfs",
    "--ro-bind",
    configPath,
    "/config.json",
    "--dev",
    "/dev",
    "--dev-bind",
    "/dev/kvm",
    "/dev/kvm",
    "--proc",
    "/proc",
    "--tmpfs",
    "/tmp",
    "--chdir",
    "/",
    "--cap-drop",
    "ALL",
    "/firecracker",
    "--no-api",
    "--config-file",
    "/config.json",
  ];
  return {
    command: artifacts.prlimitPath,
    args: [
      "--nofile=256:256",
      "--fsize=67108864:67108864",
      "--",
      artifacts.bwrapPath,
      ...bwrapArgs,
    ],
    env: { PATH: "/usr/bin:/bin" },
  };
}

function buildJailerCommand({ artifacts, configPath, initramfsPath, workDir }) {
  const jailBase = join(workDir, "jailer");
  const jailId = `vouch-${randomUUID()}`;
  const jailRoot = join(jailBase, "firecracker", jailId, "root");
  mkdirSync(jailRoot, { recursive: true });
  copyFileSync(artifacts.kernelPath, join(jailRoot, "kernel"));
  copyFileSync(initramfsPath, join(jailRoot, "initramfs"));
  copyFileSync(configPath, join(jailRoot, "config.json"));
  for (const name of ["kernel", "initramfs", "config.json"]) {
    chmodSync(join(jailRoot, name), 0o644);
  }
  const args = [
    "--id",
    jailId,
    "--exec-file",
    artifacts.firecrackerPath,
    "--uid",
    String(JAIL_UID),
    "--gid",
    String(JAIL_GID),
    "--chroot-base-dir",
    jailBase,
    "--cgroup-version",
    "2",
    "--cgroup",
    "memory.max=268435456",
    "--cgroup",
    "pids.max=64",
    "--resource-limit",
    "no-file=256",
    "--resource-limit",
    "fsize=67108864",
    "--new-pid-ns",
    "--",
    "--no-api",
    "--config-file",
    "/config.json",
  ];
  return {
    command: artifacts.jailerPath,
    args,
    env: { PATH: "/usr/sbin:/usr/bin:/sbin:/bin" },
    cleanupDir: jailBase,
    pidPath: join(jailRoot, "firecracker.pid"),
  };
}

function killProcessGroup(child) {
  if (!child.pid) return;
  try {
    process.kill(-child.pid, "SIGKILL");
  } catch {
    try {
      child.kill("SIGKILL");
    } catch {
      // The process may already be gone.
    }
  }
}

export async function runVm({
  runner,
  artifacts,
  configPath,
  initramfsPath,
  workDir,
  timeoutMs = 20_000,
}) {
  const command =
    runner.type === "jailer"
      ? buildJailerCommand({
          artifacts,
          configPath,
          initramfsPath,
          workDir,
        })
      : buildBwrapCommand({ artifacts, configPath, initramfsPath });

  const startedAt = Date.now();
  const child = spawn(command.command, command.args, {
    detached: true,
    stdio: ["ignore", "pipe", "pipe"],
    env: command.env,
  });

  let serial = "";
  let vmStderr = "";
  let timedOut = false;
  let outputLimitExceeded = false;
  let resultSeenAt = 0;
  let killTimer;

  const killRunner = () => {
    if (command.pidPath && existsSync(command.pidPath)) {
      const pid = Number.parseInt(
        readFileSync(command.pidPath, "utf8").trim(),
        10,
      );
      if (Number.isInteger(pid) && pid > 1) {
        try {
          process.kill(pid, "SIGKILL");
        } catch {
          // The jailed process may already be gone.
        }
      }
    }
    killProcessGroup(child);
  };

  const stop = () => {
    if (!killTimer) {
      killTimer = setTimeout(killRunner, 500);
    }
  };

  child.stdout.on("data", (chunk) => {
    serial += chunk.toString();
    if (Buffer.byteLength(serial, "utf8") > MAX_SERIAL_BYTES) {
      outputLimitExceeded = true;
      killRunner();
      return;
    }
    if (
      !resultSeenAt &&
      (serial.includes("VOUCH_RESULT ") ||
        serial.includes("VOUCH_TIMEOUT ") ||
        serial.includes("VOUCH_AGENT_ERROR "))
    ) {
      resultSeenAt = Date.now();
      stop();
    }
  });
  child.stderr.on("data", (chunk) => {
    vmStderr += chunk.toString();
    if (Buffer.byteLength(vmStderr, "utf8") > MAX_VM_STDERR_BYTES) {
      outputLimitExceeded = true;
      killRunner();
    }
  });

  const timeout = setTimeout(() => {
    timedOut = true;
    killRunner();
  }, timeoutMs + TIMEOUT_GRACE_MS);

  try {
    await new Promise((resolvePromise, rejectPromise) => {
      child.once("error", rejectPromise);
      child.once("close", resolvePromise);
    });
  } finally {
    clearTimeout(timeout);
    if (killTimer) clearTimeout(killTimer);
    if (command.cleanupDir) {
      rmSync(command.cleanupDir, { recursive: true, force: true });
    }
  }

  return {
    serial,
    vmStderr,
    timedOut,
    outputLimitExceeded,
    durationMs: (resultSeenAt || Date.now()) - startedAt,
  };
}

export function parseAgentResult(serial, expectedChallenge) {
  const normalized = serial.replace(/\r/g, "");
  const agentError = AGENT_ERROR_PATTERN.exec(normalized);
  if (agentError) {
    throw new Error(`guest agent error: ${agentError[1].slice(0, 200)}`);
  }
  const timeoutMatches = [...normalized.matchAll(new RegExp(TIMEOUT_PATTERN))];
  if (timeoutMatches.length > 0) {
    if (
      timeoutMatches.length !== 1 ||
      timeoutMatches[0][1] !== expectedChallenge
    ) {
      throw new Error("guest timeout challenge mismatch");
    }
    throw new Error("guest agent reported a timeout; no authorized evidence");
  }
  const matches = [...normalized.matchAll(new RegExp(RESULT_PATTERN, "gm"))];
  if (matches.length !== 1) {
    throw new Error(
      `expected exactly one VOUCH_RESULT line, found ${matches.length}`,
    );
  }
  const [, nonce, exitCodeRaw, stdoutSha256, stderrSha256] = matches[0];
  if (nonce !== expectedChallenge) {
    throw new Error("guest result challenge mismatch");
  }
  const exitCode = Number.parseInt(exitCodeRaw, 10);
  if (!Number.isInteger(exitCode) || exitCode < 0 || exitCode > 255) {
    throw new Error(`invalid exit code: ${exitCodeRaw}`);
  }
  return { nonce, exitCode, stdoutSha256, stderrSha256 };
}

export function createAuthorizedEvidence({
  checkName,
  agentResult,
  execution,
  artifacts,
  runner,
  challengeSha256,
  deadlineMs,
  supervisorSha256,
}) {
  return {
    authority: "authorized",
    producer: "trusted-supervisor/v1",
    run_id: randomUUID(),
    created_at: new Date().toISOString(),
    runner,
    check: {
      name: checkName,
      sha256: artifacts.checkSha256,
    },
    image: {
      firecracker_sha256: artifacts.firecrackerSha256,
      kernel_sha256: artifacts.kernelSha256,
      initramfs_sha256: artifacts.initramfsSha256,
      busybox_sha256: artifacts.busyboxSha256,
      agent_sha256: artifacts.agentSha256,
    },
    execution: {
      exit_code: agentResult.exitCode,
      stdout_sha256: agentResult.stdoutSha256,
      stderr_sha256: agentResult.stderrSha256,
      duration_ms: execution.durationMs,
      timed_out: execution.timedOut,
      deadline_ms: deadlineMs,
      challenge_sha256: challengeSha256,
      serial_bytes: Buffer.byteLength(execution.serial, "utf8"),
    },
    supervisor_sha256: supervisorSha256,
  };
}

export function writeAuthorizedEvidence(evidence, outDir) {
  mkdirSync(outDir, { recursive: true });
  const evidencePath = join(outDir, `authorized-${evidence.run_id}.json`);
  writeFileSync(evidencePath, `${JSON.stringify(evidence, null, 2)}\n`, {
    mode: 0o600,
  });
  chmodSync(evidencePath, 0o600);
  const evidenceSha256 = sha256File(evidencePath);
  const sidecarPath = `${evidencePath}.sha256`;
  writeFileSync(sidecarPath, `${evidenceSha256}  ${basename(evidencePath)}\n`, {
    mode: 0o600,
  });
  chmodSync(sidecarPath, 0o600);
  return { evidencePath, evidenceSha256, sidecarPath };
}

export async function runPrototype({
  checkPath,
  checkName,
  checkRoot,
  timeoutMs = 20_000,
  cacheDir = DEFAULT_CACHE,
  outDir,
  runnerType = "auto",
  keepWork = false,
}) {
  const artifacts = await ensureArtifacts(cacheDir);
  const runner = selectRunner(runnerType, artifacts);
  const workDir = mkdtempSync(join(tmpdir(), "vouch-self-gate-run-"));
  const evidenceOut = outDir ?? join(tmpdir(), "vouch-self-gate-evidence");
  const challenge = randomBytes(16).toString("hex");
  const deadlineMs = Math.max(1_000, timeoutMs - 3_000);

  try {
    const initramfs = buildInitramfs({
      checkPath,
      checkRoot: checkRoot ?? join(HERE, "checks"),
      challenge,
      deadlineMs,
      workDir,
      busyboxPath: artifacts.busyboxPath,
    });
    const configPath = writeFirecrackerConfig({ workDir });
    const execution = await runVm({
      runner,
      artifacts,
      configPath,
      initramfsPath: initramfs.initramfsPath,
      workDir,
      timeoutMs,
    });

    if (execution.timedOut) {
      throw new Error(
        `VM timed out after ${timeoutMs}ms; no authorized evidence written`,
      );
    }
    if (execution.outputLimitExceeded) {
      throw new Error("VM exceeded the serial or stderr budget");
    }
    const agentResult = parseAgentResult(execution.serial, challenge);
    const evidence = createAuthorizedEvidence({
      checkName,
      agentResult,
      execution,
      artifacts: {
        ...artifacts,
        ...initramfs,
      },
      runner,
      challengeSha256: initramfs.challengeSha256,
      deadlineMs,
      supervisorSha256: sha256File(fileURLToPath(import.meta.url)),
    });
    const written = writeAuthorizedEvidence(evidence, evidenceOut);
    return {
      evidence,
      ...written,
      serial: execution.serial,
      vmStderr: execution.vmStderr,
      workDir: keepWork ? workDir : undefined,
    };
  } finally {
    if (!keepWork) {
      rmSync(workDir, { recursive: true, force: true });
    }
  }
}

function parseArgs(argv) {
  const options = {
    checkPath: join(HERE, "checks", "clean.sh"),
    checkName: "clean",
    checkRoot: join(HERE, "checks"),
    timeoutMs: 20_000,
    cacheDir: DEFAULT_CACHE,
    outDir: join(tmpdir(), "vouch-self-gate-evidence"),
    runnerType: "auto",
    keepWork: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--check") {
      options.checkPath = resolve(argv[++index]);
    } else if (arg === "--name") {
      options.checkName = argv[++index];
    } else if (arg === "--check-root") {
      options.checkRoot = resolve(argv[++index]);
    } else if (arg === "--timeout") {
      options.timeoutMs = Number.parseInt(argv[++index], 10);
    } else if (arg === "--cache") {
      options.cacheDir = resolve(argv[++index]);
    } else if (arg === "--out") {
      options.outDir = resolve(argv[++index]);
    } else if (arg === "--runner") {
      options.runnerType = argv[++index];
    } else if (arg === "--keep-work") {
      options.keepWork = true;
    } else {
      throw new Error(`unknown argument: ${arg}`);
    }
  }
  return options;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const result = await runPrototype(options);
  process.stdout.write(`${JSON.stringify(result.evidence, null, 2)}\n`);
  process.stdout.write(`evidence: ${result.evidencePath}\n`);
  process.stdout.write(`evidence sha256: ${result.evidenceSha256}\n`);
  if (result.workDir) process.stdout.write(`work dir: ${result.workDir}\n`);
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main().catch((error) => {
    process.stderr.write(`prototype failed: ${error.message}\n`);
    process.exit(1);
  });
}

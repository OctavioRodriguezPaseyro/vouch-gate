import { spawn, spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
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
const KERNEL_URL =
  "https://s3.amazonaws.com/spec.ccfc.min/img/quickstart_guide/x86_64/kernels/vmlinux.bin";
const KERNEL_SHA256 =
  "ea5e7d5cf494a8c4ba043259812fc018b44880d70bcbbfc4d57d2760631b1cd6";

const RESULT_PATTERN =
  /^VOUCH_RESULT ([0-9a-f]{32}) exit=(\d{1,3}) stdout_sha256=([0-9a-f]{64}) stderr_sha256=([0-9a-f]{64})$/;

export function sha256Bytes(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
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
  if (
    !existsSync(firecrackerPath) ||
    sha256File(firecrackerPath) !== FIRECRACKER_BINARY_SHA256
  ) {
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
      const extracted = join(
        extractDir,
        `release-v${FIRECRACKER_VERSION}-x86_64`,
        `firecracker-v${FIRECRACKER_VERSION}-x86_64`,
      );
      if (!existsSync(extracted)) {
        throw new Error(
          `Firecracker binary missing after extraction: ${extracted}`,
        );
      }
      copyFileSync(extracted, firecrackerPath);
      chmodSync(firecrackerPath, 0o755);
    } finally {
      rmSync(extractDir, { recursive: true, force: true });
    }
  }
  if (sha256File(firecrackerPath) !== FIRECRACKER_BINARY_SHA256) {
    throw new Error("Firecracker binary SHA-256 mismatch");
  }
  runChecked(firecrackerPath, ["--version"]);

  const kernelPath = join(cacheDir, "vmlinux.bin");
  if (!existsSync(kernelPath) || sha256File(kernelPath) !== KERNEL_SHA256) {
    await download(KERNEL_URL, kernelPath);
  }
  if (sha256File(kernelPath) !== KERNEL_SHA256) {
    throw new Error("Firecracker kernel SHA-256 mismatch");
  }

  const busyboxPath = commandPath("busybox");
  requireCommand("cpio");
  requireCommand("gzip");
  requireCommand("tar");

  return {
    firecrackerPath,
    kernelPath,
    busyboxPath,
    firecrackerSha256: FIRECRACKER_BINARY_SHA256,
    kernelSha256: KERNEL_SHA256,
    busyboxSha256: sha256File(busyboxPath),
  };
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
  workDir,
  busyboxPath,
  outPath = join(workDir, "initramfs.cpio.gz"),
}) {
  const root = join(workDir, "initramfs-root");
  rmSync(root, { recursive: true, force: true });
  writeAgentFiles(root);
  copyFileSync(busyboxPath, join(root, "bin", "busybox"));
  chmodSync(join(root, "bin", "busybox"), 0o755);
  copyFileSync(AGENT_PATH, join(root, "init"));
  chmodSync(join(root, "init"), 0o755);
  copyFileSync(checkPath, join(root, "check.sh"));
  chmodSync(join(root, "check.sh"), 0o755);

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
    checkSha256: sha256File(checkPath),
    busyboxSha256: sha256File(busyboxPath),
  };
}

export function writeFirecrackerConfig({
  kernelPath,
  initramfsPath,
  workDir,
  init = "/init",
}) {
  const configPath = join(workDir, "firecracker.json");
  const config = {
    "boot-source": {
      kernel_image_path: kernelPath,
      initrd_path: initramfsPath,
      boot_args: `console=ttyS0 reboot=k panic=1 pci=off rdinit=${init} loglevel=3`,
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

export async function runFirecracker({
  firecrackerPath,
  configPath,
  timeoutMs = 20_000,
}) {
  const startedAt = Date.now();
  const child = spawn(
    firecrackerPath,
    ["--no-api", "--config-file", configPath],
    {
      detached: true,
      stdio: ["ignore", "pipe", "pipe"],
    },
  );

  let output = "";
  let timedOut = false;
  let resultSeenAt = 0;
  let killTimer;

  const append = (chunk) => {
    output += chunk.toString();
    if (!resultSeenAt && output.includes("VOUCH_RESULT ")) {
      resultSeenAt = Date.now();
      killTimer = setTimeout(() => killProcessGroup(child), 500);
    }
  };
  child.stdout.on("data", append);
  child.stderr.on("data", append);

  const timeout = setTimeout(() => {
    timedOut = true;
    killProcessGroup(child);
  }, timeoutMs);

  try {
    await new Promise((resolvePromise, rejectPromise) => {
      child.once("error", rejectPromise);
      child.once("close", resolvePromise);
    });
  } finally {
    clearTimeout(timeout);
    if (killTimer) clearTimeout(killTimer);
  }

  return {
    output,
    timedOut,
    durationMs: (resultSeenAt || Date.now()) - startedAt,
  };
}

export function parseAgentResult(output) {
  const normalized = output.replace(/\r/g, "");
  const matches = [...normalized.matchAll(new RegExp(RESULT_PATTERN, "gm"))];
  if (matches.length !== 1) {
    throw new Error(
      `expected exactly one VOUCH_RESULT line, found ${matches.length}`,
    );
  }
  const [, nonce, exitCodeRaw, stdoutSha256, stderrSha256] = matches[0];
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
  supervisorSha256,
}) {
  return {
    authority: "authorized",
    producer: "trusted-supervisor/v1",
    run_id: randomUUID(),
    created_at: new Date().toISOString(),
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
  timeoutMs = 20_000,
  cacheDir = DEFAULT_CACHE,
  outDir,
  keepWork = false,
}) {
  const artifacts = await ensureArtifacts(cacheDir);
  const workDir = mkdtempSync(join(tmpdir(), "vouch-self-gate-run-"));
  const evidenceOut = outDir ?? join(tmpdir(), "vouch-self-gate-evidence");

  try {
    const initramfs = buildInitramfs({
      checkPath,
      workDir,
      busyboxPath: artifacts.busyboxPath,
    });
    const configPath = writeFirecrackerConfig({
      kernelPath: artifacts.kernelPath,
      initramfsPath: initramfs.initramfsPath,
      workDir,
    });
    const execution = await runFirecracker({
      firecrackerPath: artifacts.firecrackerPath,
      configPath,
      timeoutMs,
    });

    if (execution.timedOut) {
      throw new Error(
        `VM timed out after ${timeoutMs}ms; no authorized evidence written`,
      );
    }
    const agentResult = parseAgentResult(execution.output);
    const evidence = createAuthorizedEvidence({
      checkName,
      agentResult,
      execution,
      artifacts: {
        ...artifacts,
        ...initramfs,
      },
      supervisorSha256: sha256File(fileURLToPath(import.meta.url)),
    });
    const written = writeAuthorizedEvidence(evidence, evidenceOut);
    return {
      evidence,
      ...written,
      serial: execution.output,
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
    timeoutMs: 20_000,
    cacheDir: DEFAULT_CACHE,
    outDir: join(tmpdir(), "vouch-self-gate-evidence"),
    keepWork: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--check") {
      options.checkPath = resolve(argv[++index]);
    } else if (arg === "--name") {
      options.checkName = argv[++index];
    } else if (arg === "--timeout") {
      options.timeoutMs = Number.parseInt(argv[++index], 10);
    } else if (arg === "--cache") {
      options.cacheDir = resolve(argv[++index]);
    } else if (arg === "--out") {
      options.outDir = resolve(argv[++index]);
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

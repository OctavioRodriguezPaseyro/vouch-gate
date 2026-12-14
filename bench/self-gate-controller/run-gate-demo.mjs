import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";
import { runController } from "./controller.mjs";
import { inspectVouchCli, runPublishedGate, runVouchWorker } from "./gate.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(HERE, "../..");

function sha256Text(text) {
  return createHash("sha256").update(text).digest("hex");
}

const git = (...args) =>
  execFileSync("git", args, { cwd: repoRoot, encoding: "utf8" }).trim();

const headSha = git("rev-parse", "HEAD");
let baseSha;
try {
  baseSha = git("rev-parse", "prototype/self-gate-controller");
} catch {
  try {
    baseSha = git("rev-parse", "origin/main");
  } catch {
    baseSha = git("rev-parse", "main");
  }
}
const mergeBaseSha = git("merge-base", headSha, baseSha);
const cliPath = process.env.VOUCH_CLI ?? "/tmp/opencode/vouch-prefix/bin/vouch";

if (!existsSync(cliPath)) {
  console.error(
    `published Vouch CLI not found at ${cliPath}; set VOUCH_CLI to a vouch binary`,
  );
  process.exit(1);
}

const event = {
  action: "completed",
  repository: { full_name: "OctavioRodriguezPaseyro/vouch-gate" },
  workflow_run: {
    id: 999_003,
    run_attempt: 1,
    name: "vouch",
    path: ".github/workflows/vouch.yml",
    event: "pull_request",
    status: "completed",
    head_sha: headSha,
    pull_requests: [{ number: 42 }],
  },
};
const pr = {
  number: 42,
  state: "open",
  head: { sha: headSha },
  base: { sha: baseSha },
};

const cli = inspectVouchCli(cliPath);
const worker = runVouchWorker({
  cli,
  repoRoot,
  headSha,
  baseSha,
  mergeBase: mergeBaseSha,
  timeoutMs: 240_000,
});

try {
  const evidence = {
    authority: "authorized",
    producer: "trusted-supervisor/v1",
    run_id: randomUUID(),
    created_at: new Date().toISOString(),
    runner: {
      type: "host-vouch-integration",
      sha256: cli.sha256,
      version: cli.version,
    },
    check: { name: "vouch-run", sha256: worker.bundleSha256 },
    image: {
      firecracker_sha256: "1".repeat(64),
      kernel_sha256: "2".repeat(64),
      initramfs_sha256: "3".repeat(64),
      busybox_sha256: "4".repeat(64),
      agent_sha256: "5".repeat(64),
    },
    execution: {
      exit_code: 0,
      stdout_sha256: sha256Text(worker.run.stdout),
      stderr_sha256: sha256Text(worker.run.stderr),
      duration_ms: 0,
      timed_out: false,
      challenge_sha256: sha256Text(worker.bundleSha256),
      serial_bytes: 0,
    },
    supervisor_sha256: sha256Text("host-vouch-integration"),
  };

  let lastGate = null;
  const result = await runController({
    event,
    pr,
    repoRoot,
    checkPath: worker.bundlePath,
    checkName: "vouch-run",
    worker: async () => ({ evidence, bundlePath: worker.bundlePath }),
    gate: async ({ bundlePath, mergeBaseSha: gateBase }) => {
      const gateResult = runPublishedGate({
        cli,
        workspace: worker.workspace,
        bundlePath,
        expectBase: gateBase,
        timeoutMs: 240_000,
      });
      lastGate = gateResult;
      return {
        ok: gateResult.exitCode === 0,
        ...gateResult,
      };
    },
    defaultSha: baseSha,
    outDir: "/tmp/vouch-self-gate-controller-gate-demo",
    deps: { hashCheck: () => worker.bundleSha256 },
  });

  console.log(JSON.stringify(result.checkResult, null, 2));
  console.log(`published CLI: ${cli.version} ${cli.sha256}`);
  console.log(`head: ${headSha}`);
  console.log(`base: ${baseSha}`);
  console.log(`merge-base: ${mergeBaseSha}`);
  console.log(`bundle: ${worker.bundlePath}`);
  console.log(`bundle sha256: ${worker.bundleSha256}`);
  if (result.controllerEvidencePath) {
    console.log(`controller evidence: ${result.controllerEvidencePath}`);
  }
  if (result.controllerEvidence?.gate) {
    console.log(`gate: ${JSON.stringify(result.controllerEvidence.gate)}`);
  }
  if (lastGate) {
    console.log(`gate stdout:\n${lastGate.stdout}`);
    console.log(`gate stderr:\n${lastGate.stderr}`);
  }
  if (result.error) console.error(`error: ${result.errorCode}`);
  process.exit(result.ok ? 0 : 1);
} finally {
  worker.cleanup();
}

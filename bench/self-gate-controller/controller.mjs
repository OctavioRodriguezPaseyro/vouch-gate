import { spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import {
  chmodSync,
  closeSync,
  existsSync,
  fstatSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  realpathSync,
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
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const MAX_CHECK_BYTES = 1_048_576;
const TRUST_PATHS = [
  ".vouch/policy.yaml",
  ".vouch/claims.yaml",
  ".vouch/waivers.yaml",
  ".vouch/change.yaml",
];
const CHECK_NAME = "vouch/trusted-gate";
const HASH = /^[0-9a-f]{64}$/;
const SHA = /^[0-9a-f]{40}$/;

export class ControllerError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "ControllerError";
    this.code = code;
  }
}

export function sha256Bytes(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

export function sha256Text(text) {
  return sha256Bytes(Buffer.from(text, "utf8"));
}

function normalize(value) {
  if (Array.isArray(value)) return value.map(normalize);
  if (value && typeof value === "object") {
    const result = {};
    for (const key of Object.keys(value).sort()) {
      if (value[key] !== undefined) result[key] = normalize(value[key]);
    }
    return result;
  }
  return value;
}

export function stableStringify(value) {
  return JSON.stringify(normalize(value));
}

export function sha256ConfinedFile(checkPath, root) {
  const realRoot = realpathSync(root);
  const fd = openSync(checkPath, fsConstants.O_RDONLY | fsConstants.O_NOFOLLOW);
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile()) {
      throw new ControllerError(
        "CHECK_INVALID",
        `check is not a regular file: ${checkPath}`,
      );
    }
    if (stat.size > MAX_CHECK_BYTES) {
      throw new ControllerError(
        "CHECK_INVALID",
        `check exceeds ${MAX_CHECK_BYTES} bytes: ${checkPath}`,
      );
    }
    const real = realpathSync(`/proc/self/fd/${fd}`);
    const rel = relative(realRoot, real);
    if (rel.startsWith("..") || isAbsolute(rel)) {
      throw new ControllerError(
        "CHECK_INVALID",
        `check escapes the repository root: ${checkPath}`,
      );
    }
    return sha256Bytes(readFileSync(fd));
  } finally {
    closeSync(fd);
  }
}

export function validateEvent(event) {
  if (!event || typeof event !== "object") {
    throw new ControllerError("EVENT_INVALID", "missing workflow_run event");
  }
  if (event.action !== "completed") {
    throw new ControllerError(
      "EVENT_INVALID",
      `workflow_run action is not completed: ${event.action}`,
    );
  }
  const run = event.workflow_run;
  if (!run || typeof run !== "object") {
    throw new ControllerError("EVENT_INVALID", "missing workflow_run payload");
  }
  if (run.event !== "pull_request") {
    throw new ControllerError(
      "EVENT_INVALID",
      `trigger event is not pull_request: ${run.event}`,
    );
  }
  if (run.status !== "completed") {
    throw new ControllerError(
      "EVENT_INVALID",
      `trigger run is not completed: ${run.status}`,
    );
  }
  if (!Number.isInteger(run.id) || run.id <= 0) {
    throw new ControllerError("EVENT_INVALID", "invalid workflow_run id");
  }
  if (!Number.isInteger(run.run_attempt) || run.run_attempt <= 0) {
    throw new ControllerError("EVENT_INVALID", "invalid workflow_run attempt");
  }
  if (!SHA.test(run.head_sha ?? "")) {
    throw new ControllerError("EVENT_INVALID", "invalid workflow_run head_sha");
  }
  const prs = run.pull_requests;
  if (!Array.isArray(prs) || prs.length !== 1) {
    throw new ControllerError(
      "EVENT_INVALID",
      "workflow_run must reference exactly one pull request",
    );
  }
  const number = prs[0]?.number;
  if (!Number.isInteger(number) || number <= 0) {
    throw new ControllerError("EVENT_INVALID", "invalid pull request number");
  }
  const repository =
    event.repository?.full_name ?? run.repository?.full_name ?? null;
  if (!repository || !repository.includes("/")) {
    throw new ControllerError("EVENT_INVALID", "invalid repository full name");
  }
  return {
    repository,
    runId: run.id,
    runAttempt: run.run_attempt,
    headSha: run.head_sha,
    prNumber: number,
    workflowName: run.name ?? null,
    workflowPath: run.path ?? null,
  };
}

export function validatePr(pr, eventInfo) {
  if (!pr || typeof pr !== "object") {
    throw new ControllerError("PR_INVALID", "missing pull request metadata");
  }
  if (pr.number !== eventInfo.prNumber) {
    throw new ControllerError(
      "PR_NUMBER_MISMATCH",
      `pull request number ${pr.number} does not match event ${eventInfo.prNumber}`,
    );
  }
  if (pr.state !== "open") {
    throw new ControllerError(
      "PR_INVALID",
      `pull request is not open: ${pr.state}`,
    );
  }
  if (!SHA.test(pr.head?.sha ?? "") || !SHA.test(pr.base?.sha ?? "")) {
    throw new ControllerError("PR_INVALID", "invalid PR head or base SHA");
  }
  if (pr.head.sha !== eventInfo.headSha) {
    throw new ControllerError(
      "PR_HEAD_MISMATCH",
      `event head ${eventInfo.headSha} does not match PR head ${pr.head.sha}`,
    );
  }
  return {
    number: pr.number,
    headSha: pr.head.sha,
    baseSha: pr.base.sha,
  };
}

function gitShow(repoRoot, sha, path) {
  const result = spawnSync("git", ["-C", repoRoot, "show", `${sha}:${path}`], {
    encoding: null,
    maxBuffer: 16 * 1024 * 1024,
  });
  if (result.status !== 0) return null;
  return Buffer.isBuffer(result.stdout) ? result.stdout : Buffer.from("");
}

export function readTrustBaseAt(repoRoot, sha) {
  if (!SHA.test(sha)) {
    throw new ControllerError("TRUST_BASE_INVALID", `invalid SHA: ${sha}`);
  }
  const trustBase = {};
  for (const path of TRUST_PATHS) {
    const bytes = gitShow(repoRoot, sha, path);
    trustBase[`${basename(path, ".yaml")}_sha256`] = bytes
      ? sha256Bytes(bytes)
      : null;
  }
  return trustBase;
}

export function compareTrustBase(base, head) {
  const changed = [];
  for (const key of Object.keys(base)) {
    if (base[key] !== head[key]) changed.push(key);
  }
  return { ok: changed.length === 0, changed };
}

export function mergeBaseGit(repoRoot, headSha, baseSha) {
  const result = spawnSync(
    "git",
    ["-C", repoRoot, "merge-base", headSha, baseSha],
    { encoding: "utf8" },
  );
  const value = result.stdout.trim();
  if (result.status !== 0 || !SHA.test(value)) {
    throw new ControllerError(
      "MERGE_BASE_FAILED",
      `cannot resolve merge-base for ${headSha} and ${baseSha}`,
    );
  }
  return value;
}

export function validateSupervisorEvidence(evidence, expected) {
  if (!evidence || typeof evidence !== "object") {
    throw new ControllerError("EVIDENCE_MISSING", "missing worker evidence");
  }
  if (
    evidence.authority !== "authorized" ||
    evidence.producer === "checks" ||
    evidence.authority === "transported"
  ) {
    throw new ControllerError(
      "EVIDENCE_TRANSPORTED",
      "checks artifacts are not authorized evidence",
    );
  }
  if (evidence.producer !== "trusted-supervisor/v1") {
    throw new ControllerError(
      "EVIDENCE_UNAUTHORIZED",
      `unexpected evidence producer: ${evidence.producer}`,
    );
  }
  if (
    evidence.check?.name !== expected.checkName ||
    evidence.check?.sha256 !== expected.checkSha256
  ) {
    throw new ControllerError(
      "EVIDENCE_BINDING_MISMATCH",
      "worker evidence is not bound to the requested check",
    );
  }
  const execution = evidence.execution;
  if (
    !execution ||
    !Number.isInteger(execution.exit_code) ||
    execution.exit_code < 0 ||
    execution.exit_code > 255
  ) {
    throw new ControllerError(
      "EVIDENCE_BINDING_MISMATCH",
      "worker evidence has an invalid exit code",
    );
  }
  if (execution.timed_out !== false) {
    throw new ControllerError(
      "EVIDENCE_TIMEOUT",
      "worker evidence reports a timeout",
    );
  }
  for (const key of ["challenge_sha256", "supervisor_sha256"]) {
    if (!HASH.test(execution?.[key] ?? evidence?.[key] ?? "")) {
      throw new ControllerError(
        "EVIDENCE_BINDING_MISMATCH",
        `worker evidence has an invalid ${key}`,
      );
    }
  }
  if (!evidence.runner || typeof evidence.runner.type !== "string") {
    throw new ControllerError(
      "EVIDENCE_BINDING_MISMATCH",
      "worker evidence has no runner identity",
    );
  }
  return evidence;
}

export function bindEvidence({
  eventInfo,
  prInfo,
  mergeBaseSha,
  trustBase,
  checkName,
  checkSha256,
  supervisorEvidence,
  gate,
  controllerSha256,
  createdAt,
}) {
  const supervisorEvidenceSha256 = sha256Text(
    stableStringify(supervisorEvidence),
  );
  return {
    authority: "authorized",
    producer: "trusted-controller/v1",
    repository: eventInfo.repository,
    pull_request: prInfo.number,
    head_sha: prInfo.headSha,
    base_sha: prInfo.baseSha,
    merge_base_sha: mergeBaseSha,
    workflow_run_id: eventInfo.runId,
    workflow_run_attempt: eventInfo.runAttempt,
    trust_base: trustBase,
    check: {
      name: checkName,
      sha256: checkSha256,
      exit_code: supervisorEvidence.execution.exit_code,
    },
    supervisor: {
      authority: supervisorEvidence.authority,
      producer: supervisorEvidence.producer,
      evidence_sha256: supervisorEvidenceSha256,
      run_id: supervisorEvidence.run_id,
      runner: supervisorEvidence.runner,
      challenge_sha256: supervisorEvidence.execution.challenge_sha256,
      supervisor_sha256:
        supervisorEvidence.supervisor_sha256 ??
        supervisorEvidence.execution.supervisor_sha256,
    },
    ...(gate
      ? {
          gate: {
            ok: gate.ok,
            exit_code: gate.exitCode,
            timed_out: gate.timedOut ?? false,
            cli_version: gate.cli?.version ?? null,
            cli_sha256: gate.cli?.sha256 ?? null,
            summary:
              (gate.stderr || gate.stdout || "").trim().slice(0, 500) || null,
          },
        }
      : {}),
    created_at: createdAt,
    controller_sha256: controllerSha256,
  };
}

function writeJson(path, value) {
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 });
  chmodSync(path, 0o600);
  return sha256Text(`${JSON.stringify(value, null, 2)}\n`);
}

export function makeCheckResult({
  headSha,
  conclusion,
  title,
  summary,
  runId,
  controllerEvidenceSha256,
  createdAt,
}) {
  return {
    name: CHECK_NAME,
    head_sha: headSha,
    conclusion,
    title,
    summary,
    external_id: runId == null ? null : String(runId),
    controller_evidence_sha256: controllerEvidenceSha256 ?? null,
    created_at: createdAt,
  };
}

function errorSummary(error) {
  const code =
    error instanceof ControllerError ? error.code : "CONTROLLER_ERROR";
  return `${code}: ${error.message}`;
}

export async function runController({
  event,
  pr,
  repoRoot,
  checkPath,
  checkName,
  worker,
  gate,
  defaultSha,
  outDir,
  deps = {},
}) {
  const readTrustBase = deps.readTrustBaseAt ?? readTrustBaseAt;
  const mergeBase = deps.mergeBase ?? mergeBaseGit;
  const hashCheck = deps.hashCheck ?? sha256ConfinedFile;
  const controllerSha256 =
    deps.controllerSha256 ??
    sha256Bytes(readFileSync(fileURLToPath(import.meta.url)));
  const now = deps.now ?? (() => new Date().toISOString());
  const evidenceOut =
    outDir ?? mkdtempSync(join(tmpdir(), "vouch-self-gate-controller-"));
  const createdAt = now();
  let headSha = pr?.head?.sha ?? event?.workflow_run?.head_sha ?? null;
  let runId = event?.workflow_run?.id ?? null;

  try {
    const eventInfo = validateEvent(event);
    const prInfo = validatePr(pr, eventInfo);
    headSha = prInfo.headSha;
    runId = eventInfo.runId;
    void defaultSha;

    const baseTrust = readTrustBase(repoRoot, prInfo.baseSha);
    const headTrust = readTrustBase(repoRoot, prInfo.headSha);
    const comparison = compareTrustBase(baseTrust, headTrust);
    if (!comparison.ok) {
      throw new ControllerError(
        "TRUST_BASE_CHANGED",
        `trust base differs at ${comparison.changed.join(", ")}`,
      );
    }
    const mergeBaseSha = mergeBase(repoRoot, prInfo.headSha, prInfo.baseSha);
    const checkSha256 = hashCheck(checkPath, repoRoot);
    if (!worker || typeof worker !== "function") {
      throw new ControllerError(
        "WORKER_UNAVAILABLE",
        "no authorized worker is configured",
      );
    }

    let workerOutput;
    try {
      workerOutput = await worker({
        checkName,
        checkPath,
        checkSha256,
        repository: eventInfo.repository,
        pullRequest: prInfo.number,
        headSha: prInfo.headSha,
        baseSha: prInfo.baseSha,
        mergeBaseSha,
        workflowRunId: eventInfo.runId,
        workflowRunAttempt: eventInfo.runAttempt,
      });
    } catch (error) {
      throw new ControllerError(
        "WORKER_UNAVAILABLE",
        `worker failed: ${error.message}`,
      );
    }
    const supervisorEvidence = workerOutput?.evidence ?? workerOutput;
    const bundlePath = workerOutput?.bundlePath ?? null;
    validateSupervisorEvidence(supervisorEvidence, {
      checkName,
      checkSha256,
    });

    let gateResult = null;
    if (gate) {
      if (!bundlePath) {
        throw new ControllerError(
          "EVIDENCE_BUNDLE_MISSING",
          "the gate requires an authorized bundle path",
        );
      }
      try {
        gateResult = await gate({
          bundlePath,
          headSha: prInfo.headSha,
          baseSha: prInfo.baseSha,
          mergeBaseSha,
          checkSha256,
          supervisorEvidence,
        });
      } catch (error) {
        throw new ControllerError(
          "GATE_FAILED",
          `gate failed: ${error.message}`,
        );
      }
      if (!gateResult || typeof gateResult.ok !== "boolean") {
        throw new ControllerError("GATE_FAILED", "gate returned no result");
      }
    }

    const controllerEvidence = bindEvidence({
      eventInfo,
      prInfo,
      mergeBaseSha,
      trustBase: baseTrust,
      checkName,
      checkSha256,
      supervisorEvidence,
      gate: gateResult,
      controllerSha256,
      createdAt,
    });
    const controllerEvidencePath = join(
      evidenceOut,
      `controller-${controllerEvidence.supervisor.evidence_sha256}.json`,
    );
    mkdirSync(evidenceOut, { recursive: true });
    const controllerEvidenceSha256 = writeJson(
      controllerEvidencePath,
      controllerEvidence,
    );
    const checkPassed = supervisorEvidence.execution.exit_code === 0;
    const gatePassed = gateResult ? gateResult.ok : true;
    const passed = checkPassed && gatePassed;
    const gateNote = gateResult
      ? `; gate exit ${gateResult.exitCode ?? "timeout"}`
      : "";
    const checkResult = makeCheckResult({
      headSha: prInfo.headSha,
      conclusion: passed ? "success" : "failure",
      title: passed ? "Trusted gate passed" : "Trusted gate failed",
      summary: `check ${checkName} exited ${supervisorEvidence.execution.exit_code}${gateNote}; authorized evidence ${controllerEvidenceSha256}`,
      runId: eventInfo.runId,
      controllerEvidenceSha256,
      createdAt,
    });
    const checkResultPath = join(evidenceOut, "check-result.json");
    writeJson(checkResultPath, checkResult);
    return {
      ok: checkResult.conclusion === "success",
      checkResult,
      checkResultPath,
      controllerEvidence,
      controllerEvidencePath,
      controllerEvidenceSha256,
      eventInfo,
      prInfo,
      ...(gateResult && !gateResult.ok ? { errorCode: "GATE_FAILED" } : {}),
    };
  } catch (error) {
    const checkResult = makeCheckResult({
      headSha,
      conclusion: "failure",
      title: "Trusted gate could not evaluate",
      summary: errorSummary(error),
      runId,
      controllerEvidenceSha256: null,
      createdAt,
    });
    mkdirSync(evidenceOut, { recursive: true });
    const checkResultPath = join(evidenceOut, "check-result.json");
    writeJson(checkResultPath, checkResult);
    return {
      ok: false,
      error,
      checkResult,
      checkResultPath,
      errorCode:
        error instanceof ControllerError ? error.code : "CONTROLLER_ERROR",
    };
  }
}

export function createFakeWorker({ exitCode = 0 } = {}) {
  return async ({ checkName, checkSha256 }) => ({
    authority: "authorized",
    producer: "trusted-supervisor/v1",
    run_id: randomUUID(),
    created_at: new Date().toISOString(),
    runner: { type: "fake-supervisor", sha256: "f".repeat(64), version: "0" },
    check: { name: checkName, sha256: checkSha256 },
    image: {
      firecracker_sha256: "1".repeat(64),
      kernel_sha256: "2".repeat(64),
      initramfs_sha256: "3".repeat(64),
      busybox_sha256: "4".repeat(64),
      agent_sha256: "5".repeat(64),
    },
    execution: {
      exit_code: exitCode,
      stdout_sha256: "6".repeat(64),
      stderr_sha256: "7".repeat(64),
      duration_ms: 1,
      timed_out: false,
      challenge_sha256: "8".repeat(64),
      serial_bytes: 1,
    },
    supervisor_sha256: "9".repeat(64),
  });
}

export async function createSupervisorWorker({
  modulePath,
  checkRoot,
  timeoutMs = 20_000,
  cacheDir,
}) {
  if (!modulePath) {
    throw new ControllerError(
      "WORKER_UNAVAILABLE",
      "set VOUCH_SUPERVISOR_MODULE or --supervisor-module",
    );
  }
  if (!existsSync(modulePath)) {
    throw new ControllerError(
      "WORKER_UNAVAILABLE",
      `supervisor module not found: ${modulePath}`,
    );
  }
  const module = await import(pathToFileURL(resolve(modulePath)).href);
  if (typeof module.runPrototype !== "function") {
    throw new ControllerError(
      "WORKER_UNAVAILABLE",
      "supervisor module does not export runPrototype",
    );
  }
  return async ({ checkPath, checkName }) => {
    const result = await module.runPrototype({
      checkPath,
      checkName,
      checkRoot,
      timeoutMs,
      cacheDir,
    });
    return result.evidence;
  };
}

function parseArgs(argv) {
  const options = {
    event: null,
    prFixture: null,
    repoRoot: process.cwd(),
    checkPath: join(HERE, "fixtures", "demo-check.sh"),
    checkName: "demo",
    outDir: join(tmpdir(), "vouch-self-gate-controller"),
    defaultSha: process.env.GITHUB_SHA ?? null,
    worker: "fake",
    supervisorModule: process.env.VOUCH_SUPERVISOR_MODULE ?? null,
    checkRoot: null,
    timeoutMs: 20_000,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--event") options.event = resolve(argv[++index]);
    else if (arg === "--pr-fixture") options.prFixture = resolve(argv[++index]);
    else if (arg === "--repo") options.repoRoot = resolve(argv[++index]);
    else if (arg === "--check") options.checkPath = resolve(argv[++index]);
    else if (arg === "--check-name") options.checkName = argv[++index];
    else if (arg === "--out") options.outDir = resolve(argv[++index]);
    else if (arg === "--default-sha") options.defaultSha = argv[++index];
    else if (arg === "--worker") options.worker = argv[++index];
    else if (arg === "--supervisor-module") {
      options.supervisorModule = resolve(argv[++index]);
    } else if (arg === "--check-root") {
      options.checkRoot = resolve(argv[++index]);
    } else if (arg === "--timeout") {
      options.timeoutMs = Number.parseInt(argv[++index], 10);
    } else {
      throw new Error(`unknown argument: ${arg}`);
    }
  }
  return options;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (!options.event || !options.prFixture) {
    throw new Error("--event and --pr-fixture are required");
  }
  const event = JSON.parse(readFileSync(options.event, "utf8"));
  const pr = JSON.parse(readFileSync(options.prFixture, "utf8"));
  const worker =
    options.worker === "supervisor"
      ? await createSupervisorWorker({
          modulePath: options.supervisorModule,
          checkRoot: options.checkRoot ?? dirname(options.checkPath),
          timeoutMs: options.timeoutMs,
        })
      : createFakeWorker();

  const result = await runController({
    event,
    pr,
    repoRoot: options.repoRoot,
    checkPath: options.checkPath,
    checkName: options.checkName,
    worker,
    defaultSha: options.defaultSha,
    outDir: options.outDir,
  });

  process.stdout.write(`${JSON.stringify(result.checkResult, null, 2)}\n`);
  process.stdout.write(`check result: ${result.checkResultPath}\n`);
  if (result.controllerEvidencePath) {
    process.stdout.write(
      `controller evidence: ${result.controllerEvidencePath}\n`,
    );
    process.stdout.write(
      `controller evidence sha256: ${result.controllerEvidenceSha256}\n`,
    );
  }
  if (result.error) process.stderr.write(`${errorSummary(result.error)}\n`);
  process.exit(result.ok ? 0 : 1);
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main().catch((error) => {
    process.stderr.write(`controller failed: ${error.message}\n`);
    process.exit(1);
  });
}

import {
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { isAbsolute, relative, resolve } from "node:path";
import { runProcess } from "./process.js";
import type {
  CheckAttempt,
  CheckStatus,
  Claim,
  EvidenceArtifact,
  EvidenceClaim,
} from "../schema/index.js";
import { sha256File } from "./hash.js";
import { toPosix } from "./paths.js";

export interface RunContext {
  repoRoot: string;
  vouchDir: string;
  commit: string;
  base: string;
  artifactRoot: string;
  changedFilesPath?: string;
}

export interface RunCheckOptions {
  mode?:
    "normal" | "calibration_good" | "calibration_bad" | "calibration_mutant";
  fixture?: string;
  mutant?: string;
  artifactDir?: string;
}

const MAX_RESULT_BYTES = 2 * 1024 * 1024;

interface ParsedResult {
  status: CheckStatus;
  code?: string;
  summary: string;
  details?: unknown;
  artifacts?: string[];
  metrics?: Record<string, number>;
  failing?: string[];
}

const STATUS_BY_EXIT: Record<number, CheckStatus> = {
  0: "pass",
  1: "fail",
  2: "error",
  3: "not_applicable",
};

export async function runCheck(
  claim: Claim,
  context: RunContext,
  options: RunCheckOptions = {},
): Promise<EvidenceClaim> {
  const artifactDir =
    options.artifactDir ??
    resolve(context.artifactRoot, safeArtifactName(claim.id));
  mkdirSync(artifactDir, { recursive: true });

  const resultFile = resolve(artifactDir, "result.json");
  const stdoutFile = resolve(artifactDir, "stdout.log");
  const stderrFile = resolve(artifactDir, "stderr.log");
  const started = Date.now();

  const claimEnv: NodeJS.ProcessEnv = {};
  for (const [key, value] of Object.entries(claim.env ?? {})) {
    claimEnv[key] = expandEnv(value);
  }

  const env: NodeJS.ProcessEnv = {
    ...process.env,
    ...claimEnv,
    VOUCH_CLAIM_ID: claim.id,
    VOUCH_COMMIT: context.commit,
    VOUCH_BASE: context.base,
    VOUCH_REPO_ROOT: context.repoRoot,
    VOUCH_ARTIFACT_DIR: artifactDir,
    VOUCH_RESULT_FILE: resultFile,
    VOUCH_MODE: options.mode ?? "normal",
    ...(claim.requires_services?.length
      ? { VOUCH_REQUIRES_SERVICES: claim.requires_services.join(",") }
      : {}),
    ...(context.changedFilesPath
      ? { VOUCH_CHANGED_FILES: context.changedFilesPath }
      : {}),
  };
  if (options.fixture) {
    env.VOUCH_FIXTURE = options.fixture;
  }
  if (options.mutant) {
    env.VOUCH_MUTANT = options.mutant;
  }

  let stdout = "";
  let stderr = "";
  let exitCode: number | null = null;
  let launchError: string | undefined;

  const result = await runProcess(claim.check, [], {
    shell: true,
    cwd: context.repoRoot,
    env,
    timeoutMs: claim.timeout_seconds * 1000,
  });
  stdout = result.stdout;
  stderr = result.stderr;
  exitCode = result.exitCode;
  if (result.error) {
    launchError = result.error;
  } else if (result.timedOut) {
    launchError = `timed out after ${claim.timeout_seconds}s`;
  }

  writeFileSync(stdoutFile, stdout);
  writeFileSync(stderrFile, stderr);

  if (launchError) {
    return {
      id: claim.id,
      statement: claim.statement,
      severity: claim.severity,
      owner: claim.owner,
      status: "error",
      code: "CHECK_LAUNCH_ERROR",
      summary: `check failed to run: ${launchError}`,
      duration_ms: Date.now() - started,
      artifacts: collectExisting(context, artifactDir, [
        stdoutFile,
        stderrFile,
      ]),
      missing_artifacts: [],
      ...(claim.source ? { source: claim.source } : {}),
      ...(claim.statement_source
        ? { statement_source: claim.statement_source }
        : {}),
    };
  }

  const parsed = readResult(resultFile, stdout, stderr, exitCode);
  const statusMismatch =
    parsed.fromJson &&
    parsed.status !== "error" &&
    exitCode !== null &&
    STATUS_BY_EXIT[exitCode] !== undefined &&
    STATUS_BY_EXIT[exitCode] !== parsed.status;

  const status: CheckStatus = statusMismatch ? "error" : parsed.status;
  const code = statusMismatch
    ? "CHECK_RESULT_MISMATCH"
    : (parsed.code ?? (status === "error" ? "CHECK_ERROR" : undefined));
  const summary = statusMismatch
    ? `check reported "${parsed.status}" but exited ${exitCode}; treat as error: ${parsed.summary}`
    : parsed.summary;

  const declaredArtifacts = [...(parsed.artifacts ?? []), ...claim.artifacts];
  const { artifacts, missing } = collectArtifacts(
    context,
    artifactDir,
    declaredArtifacts,
  );

  const logArtifacts = collectExisting(context, artifactDir, [
    stdoutFile,
    stderrFile,
    ...(existsSync(resultFile) ? [resultFile] : []),
  ]);

  return {
    id: claim.id,
    statement: claim.statement,
    severity: claim.severity,
    owner: claim.owner,
    status,
    ...(code ? { code } : {}),
    summary,
    details: parsed.details,
    metrics: parsed.metrics,
    ...(parsed.failing ? { failing: parsed.failing } : {}),
    duration_ms: Date.now() - started,
    artifacts: dedupeArtifacts([...logArtifacts, ...artifacts]),
    missing_artifacts: missing,
    ...(claim.source ? { source: claim.source } : {}),
    ...(claim.statement_source
      ? { statement_source: claim.statement_source }
      : {}),
  };
}

export async function runCheckWithRetry(
  claim: Claim,
  context: RunContext,
): Promise<EvidenceClaim> {
  const retry = claim.retry;
  if (!retry) return runCheck(claim, context);

  const baseDir = resolve(context.artifactRoot, safeArtifactName(claim.id));
  const results: EvidenceClaim[] = [];
  const attempts: CheckAttempt[] = [];
  for (let index = 1; index <= retry.attempts; index++) {
    const result = await runCheck(claim, context, {
      artifactDir: resolve(baseDir, `attempt-${index}`),
    });
    results.push(result);
    attempts.push({
      status: result.status,
      ...(result.code ? { code: result.code } : {}),
      summary: result.summary,
      duration_ms: result.duration_ms,
    });
  }

  const passes = attempts.filter((item) => item.status === "pass").length;
  const fails = attempts.filter((item) => item.status === "fail").length;
  const errors = attempts.filter((item) => item.status === "error").length;
  const retryable = attempts
    .filter((item) => item.status !== "pass")
    .every((item) =>
      item.status === "fail" || item.status === "error"
        ? retry.on.includes(item.status)
        : false,
    );

  let status: CheckStatus;
  let code: string | undefined;
  let flaky = false;
  let summary: string;
  if (passes >= retry.required_passes && retryable) {
    status = "pass";
    flaky = passes < attempts.length;
    summary = `${passes}/${attempts.length} attempts passed (required ${retry.required_passes})`;
  } else if (passes > 0 && (fails > 0 || errors > 0)) {
    status = "error";
    code = "CHECK_FLAKY";
    summary = `flaky across ${attempts.length} attempts: ${attempts
      .map((item) => `${item.status}${item.code ? `/${item.code}` : ""}`)
      .join(", ")}; required ${retry.required_passes} pass`;
  } else if (errors > 0) {
    status = "error";
    code = "CHECK_ERROR";
    summary = `${errors}/${attempts.length} attempts errored`;
  } else if (fails > 0) {
    status = "fail";
    code = "CHECK_FAILED";
    summary = `${fails}/${attempts.length} attempts failed`;
  } else {
    status = "error";
    code = "CHECK_ERROR";
    summary = "no retry attempt produced a result";
  }

  const last = { ...results[results.length - 1]! };
  delete last.code;
  return {
    ...last,
    status,
    ...(code ? { code } : {}),
    summary,
    attempts,
    flaky,
    duration_ms: attempts.reduce((sum, item) => sum + item.duration_ms, 0),
  };
}

function extractJsonObjects(text: string): string[] {
  const objects: string[] = [];
  let depth = 0;
  let start = -1;
  let inString = false;
  let escaped = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (char === "\\") {
        escaped = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }
    if (char === '"') {
      inString = true;
      continue;
    }
    if (char === "{") {
      if (depth === 0) start = index;
      depth += 1;
      continue;
    }
    if (char === "}") {
      if (depth === 0) continue;
      depth -= 1;
      if (depth === 0 && start >= 0) {
        objects.push(text.slice(start, index + 1));
        start = -1;
      }
    }
  }
  return objects;
}

function parseResultObject(
  raw: string,
): ParsedResult | { invalid: string } | { missingStatus: true } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { invalid: "check result is not valid JSON" };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { invalid: "check result is not a JSON object" };
  }
  const record = parsed as Record<string, unknown>;
  if (!("status" in record)) return { missingStatus: true };
  const status = record.status;
  if (
    status !== "pass" &&
    status !== "fail" &&
    status !== "error" &&
    status !== "not_applicable"
  ) {
    return { invalid: `check result has invalid status: ${String(status)}` };
  }
  return {
    status,
    code: typeof record.code === "string" ? record.code : undefined,
    summary:
      typeof record.summary === "string" && record.summary.length > 0
        ? record.summary
        : `check reported ${status}`,
    details: record.details,
    artifacts: Array.isArray(record.artifacts)
      ? record.artifacts.filter(
          (item): item is string => typeof item === "string",
        )
      : undefined,
    metrics: isNumberRecord(record.metrics) ? record.metrics : undefined,
    failing: Array.isArray(record.failing)
      ? record.failing.filter(
          (item): item is string => typeof item === "string",
        )
      : undefined,
  };
}

function readResult(
  resultFile: string,
  stdout: string,
  stderr: string,
  exitCode: number | null,
): ParsedResult & { fromJson: boolean } {
  if (existsSync(resultFile)) {
    try {
      if (statSync(resultFile).size > MAX_RESULT_BYTES) {
        return {
          status: "error",
          code: "CHECK_RESULT_TOO_LARGE",
          summary: `result file exceeds the ${MAX_RESULT_BYTES / 1024 / 1024} MiB limit`,
          fromJson: true,
        };
      }
    } catch {
      return {
        status: "error",
        code: "CHECK_RESULT_INVALID",
        summary: "result file is not readable",
        fromJson: true,
      };
    }
    const parsed = parseResultObject(readFileSync(resultFile, "utf8"));
    if ("invalid" in parsed) {
      return {
        status: "error",
        code: "CHECK_RESULT_INVALID",
        summary: `result file: ${parsed.invalid}`,
        fromJson: true,
      };
    }
    if ("missingStatus" in parsed) {
      return {
        status: "error",
        code: "CHECK_RESULT_INVALID",
        summary: "result file: check result has no status",
        fromJson: true,
      };
    }
    return { ...parsed, fromJson: true };
  }

  const objects = extractJsonObjects(stdout);
  let sawMissingStatus = false;
  for (let index = objects.length - 1; index >= 0; index -= 1) {
    const parsed = parseResultObject(objects[index]!);
    if ("invalid" in parsed) {
      return {
        status: "error",
        code: "CHECK_RESULT_INVALID",
        summary: `stdout: ${parsed.invalid}`,
        fromJson: true,
      };
    }
    if ("missingStatus" in parsed) {
      sawMissingStatus = true;
      continue;
    }
    return { ...parsed, fromJson: true };
  }

  if (sawMissingStatus) {
    return {
      status: "error",
      code: "CHECK_RESULT_INVALID",
      summary: "stdout: check printed JSON without a status",
      fromJson: true,
    };
  }

  if (
    objects.length === 0 &&
    stdout.split("\n").some((line) => line.trimStart().startsWith("{"))
  ) {
    return {
      status: "error",
      code: "CHECK_RESULT_INVALID",
      summary:
        "stdout: check printed malformed JSON; refusing to fall back to exit code",
      fromJson: true,
    };
  }

  const status =
    exitCode === null ? "error" : (STATUS_BY_EXIT[exitCode] ?? "error");
  const base =
    status === "pass"
      ? "exit 0"
      : `exit ${exitCode ?? "unknown"}${status === "error" ? " (unrecognized result)" : ""}`;
  const excerpt =
    status === "pass"
      ? undefined
      : (firstUsefulLine(stderr) ?? firstUsefulLine(stdout));
  return {
    status,
    summary: excerpt ? `${base}: ${excerpt}` : base,
    fromJson: false,
  };
}

function firstUsefulLine(text: string, maxLength = 240): string | undefined {
  const lines = text
    .split(/\r?\n/)
    .map((item) => item.replace(/\u001b\[[0-9;]*m/g, "").trim())
    .filter((item) => item.length > 0);
  const line =
    lines.find((item) =>
      /^(?:[A-Za-z]*Error|error|fatal|Cannot|Failed|FAIL)\b/.test(item),
    ) ??
    lines.find((item) => !/^(?:node:internal\/|throw err;|\^+$)/.test(item)) ??
    lines[0];
  if (!line) return undefined;
  return line.length > maxLength ? `${line.slice(0, maxLength - 3)}...` : line;
}

function expandEnv(value: string): string {
  return value.replace(
    /\$\{([A-Za-z_][A-Za-z0-9_]*)(?::-([^}]*))?\}/g,
    (_, name: string, fallback: string | undefined) => {
      const current = process.env[name];
      if (current !== undefined && current !== "") return current;
      if (fallback !== undefined) return fallback;
      return `\${${name}}`;
    },
  );
}

function isNumberRecord(value: unknown): value is Record<string, number> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  return Object.values(value).every(
    (item) => typeof item === "number" && Number.isFinite(item),
  );
}

function collectArtifacts(
  context: RunContext,
  artifactDir: string,
  declared: string[],
): { artifacts: EvidenceArtifact[]; missing: string[] } {
  const artifacts: EvidenceArtifact[] = [];
  const missing: string[] = [];

  for (const path of declared) {
    const absolute = resolveArtifact(path, artifactDir, context.repoRoot);
    if (!absolute || !existsSync(absolute)) {
      missing.push(path);
      continue;
    }
    artifacts.push(toArtifact(context.repoRoot, absolute));
  }

  return { artifacts: dedupeArtifacts(artifacts), missing };
}

function collectExisting(
  context: RunContext,
  artifactDir: string,
  paths: string[],
): EvidenceArtifact[] {
  return paths
    .filter((path) => existsSync(path))
    .map((path) => toArtifact(context.repoRoot, path));
}

function resolveArtifact(
  path: string,
  artifactDir: string,
  repoRoot: string,
): string | null {
  if (isAbsolute(path)) return null;
  const inArtifacts = resolve(artifactDir, path);
  if (existsSync(inArtifacts)) return inArtifacts;
  const inRepo = resolve(repoRoot, path);
  if (existsSync(inRepo)) return inRepo;
  return null;
}

function toArtifact(repoRoot: string, absolute: string): EvidenceArtifact {
  const relativePath = relative(repoRoot, absolute);
  const display = relativePath.startsWith("..")
    ? toPosix(absolute)
    : toPosix(relativePath);
  const bytes = readFileSync(absolute).byteLength;
  return {
    path: display,
    sha256: `sha256:${sha256File(absolute)}`,
    bytes,
  };
}

function dedupeArtifacts(artifacts: EvidenceArtifact[]): EvidenceArtifact[] {
  const seen = new Map<string, EvidenceArtifact>();
  for (const artifact of artifacts) {
    seen.set(artifact.path, artifact);
  }
  return [...seen.values()].sort((a, b) => a.path.localeCompare(b.path));
}

function safeArtifactName(id: string): string {
  return id.replace(/[^A-Za-z0-9._-]/g, "_");
}

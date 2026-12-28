import { readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { toPosix } from "./paths.js";
import { runProcess } from "./process.js";
import { matchesAny } from "./glob.js";
import { displayPath } from "./paths.js";
import type { BaseConfig } from "./config.js";

export interface DoctorDiagnostic {
  code: string;
  severity: "warning" | "info";
  message: string;
  path?: string;
}

export interface DoctorReport {
  ci_entrypoints: string[];
  protected_entrypoints: string[];
  diagnostics: DoctorDiagnostic[];
}

const VOUCH_COMMAND =
  /\bvouch\s+(?:run|gate|attest|verify|override|sign|check)\b/;
const MAX_SCAN_BYTES = 1024 * 1024;

export async function diagnoseCiTrustBase(
  config: BaseConfig,
): Promise<DoctorReport> {
  const diagnostics: DoctorDiagnostic[] = [];
  const protectedPatterns = config.policy.protected_paths ?? [];
  const vouchDirRel = displayPath(config.repoRoot, config.vouchDir);
  const isTrustBase = (path: string): boolean =>
    path === vouchDirRel || path.startsWith(`${vouchDirRel}/`);

  let tracked: string[] = [];
  const listed = await runProcess("git", ["ls-files", "-z"], {
    cwd: config.repoRoot,
  });
  if (listed.exitCode === 0) {
    tracked = listed.stdout
      .split("\0")
      .map((path) => toPosix(path))
      .filter(Boolean);
  }

  const ciEntrypoints: string[] = [];
  for (const path of tracked) {
    if (isTrustBase(path)) continue;
    if (!/\.(?:sh|bash|zsh|mjs|cjs|js|ts|py|rb|ps1)$/.test(path)) continue;
    const absolute = resolve(config.repoRoot, path);
    let bytes: Buffer;
    try {
      if (statSync(absolute).size > MAX_SCAN_BYTES) continue;
      bytes = readFileSync(absolute);
    } catch {
      continue;
    }
    if (bytes.includes(0)) continue;
    if (!VOUCH_COMMAND.test(bytes.toString("utf8"))) continue;
    ciEntrypoints.push(path);
  }
  ciEntrypoints.sort();

  const protectedEntrypoints = ciEntrypoints.filter((path) =>
    matchesAny(path, protectedPatterns),
  );
  const unprotected = ciEntrypoints.filter(
    (path) => !protectedEntrypoints.includes(path),
  );

  if (protectedPatterns.length === 0) {
    diagnostics.push({
      code: "NO_CI_PROTECTED_PATHS",
      severity: "warning",
      message:
        "policy.protected_paths is empty; declare the local CI entrypoint and deploy verifier so agents cannot edit the runner or verifier",
    });
  }
  for (const path of unprotected) {
    diagnostics.push({
      code: "UNPROTECTED_CI_ENTRYPOINT",
      severity: "warning",
      path,
      message: `${path} invokes vouch but is not covered by policy.protected_paths; add it to protected_paths and protect it with CODEOWNERS/branch rules`,
    });
  }
  if (protectedEntrypoints.length > 0) {
    diagnostics.push({
      code: "PROTECTED_CI_ENTRYPOINTS",
      severity: "info",
      message: `protected CI entrypoints: ${protectedEntrypoints.join(", ")}`,
    });
  }

  const shallow = await runProcess(
    "git",
    ["rev-parse", "--is-shallow-repository"],
    {
      cwd: config.repoRoot,
    },
  );
  if (shallow.exitCode === 0 && shallow.stdout.trim() === "true") {
    diagnostics.push({
      code: "SHALLOW_HISTORY",
      severity: "warning",
      message:
        "shallow git clone detected; `vouch run` and `vouch verify --since` need full history and fail on a shallow clone; run `git fetch --unshallow` or set `fetch-depth: 0`",
    });
  }

  return {
    ci_entrypoints: ciEntrypoints,
    protected_entrypoints: protectedEntrypoints,
    diagnostics,
  };
}

export function formatDoctor(report: DoctorReport): string {
  const lines: string[] = [];
  lines.push("# Vouch doctor");
  lines.push("");
  lines.push(`**CI entrypoints:** ${report.ci_entrypoints.length}`);
  lines.push(
    `**Protected:** ${report.protected_entrypoints.length}/${report.ci_entrypoints.length}`,
  );
  lines.push("");
  lines.push("## Diagnostics");
  lines.push("");
  if (report.diagnostics.length === 0) {
    lines.push("No diagnostics.");
  } else {
    for (const item of report.diagnostics) {
      const label = item.severity === "warning" ? "WARN" : "INFO";
      lines.push(
        `- **${label} ${item.code}:** ${item.message}${item.path ? ` (\`${item.path}\`)` : ""}`,
      );
    }
  }
  lines.push("");
  return `${lines.join("\n")}\n`;
}

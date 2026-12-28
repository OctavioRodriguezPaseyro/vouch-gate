import { existsSync, readdirSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { basename, isAbsolute, join, relative, resolve } from "node:path";
import { isMatch, validatePattern } from "./glob.js";
import {
  ClaimsFileSchema,
  ChangeFileSchema,
  PolicySchema,
  WaiversFileSchema,
  type Claim,
  type ClaimsFile,
  type ChangeFile,
  type Policy,
  type WaiversFile,
} from "../schema/index.js";
import { VouchError } from "./errors.js";
import { displayPath, resolveVouchDir } from "./paths.js";
import { readYamlFile } from "./yaml.js";
import { checkClaimSources } from "./sources.js";
import { calibrationCases } from "./calibration.js";
import { activeWaiversAt, waiverStructureIssues } from "./waivers.js";

export interface BaseConfig {
  vouchDir: string;
  repoRoot: string;
  claimsPath: string;
  changesDir: string;
  policyPath: string;
  waiversPath: string;
  artifactsDir: string;
  bundlePath: string;
  gatePath: string;
  claimsFile: ClaimsFile;
  policy: Policy;
  waiversFile: WaiversFile;
  claimsById: Map<string, Claim>;
}

export interface LoadedConfig extends BaseConfig {
  changePath: string;
  changeFile: ChangeFile;
}

export interface ConfigOptions {
  cwd?: string;
  vouchDir?: string;
  task?: string;
  changeFile?: string;
}

export function configPaths(repoRoot: string, vouchDir: string) {
  return {
    claimsPath: join(vouchDir, "claims.yaml"),
    changesDir: join(vouchDir, "changes"),
    policyPath: join(vouchDir, "policy.yaml"),
    waiversPath: join(vouchDir, "waivers.yaml"),
    artifactsDir: join(vouchDir, "artifacts"),
    bundlePath: join(vouchDir, "evidence.json"),
    gatePath: join(vouchDir, "gate.json"),
  };
}

function currentBranch(repoRoot: string): string | null {
  const symbolic = spawnSync("git", ["symbolic-ref", "--short", "HEAD"], {
    cwd: repoRoot,
    encoding: "utf8",
  });
  const symbolicBranch = symbolic.status === 0 ? symbolic.stdout.trim() : "";
  if (symbolicBranch && symbolicBranch !== "HEAD") return symbolicBranch;

  const result = spawnSync("git", ["rev-parse", "--abbrev-ref", "HEAD"], {
    cwd: repoRoot,
    encoding: "utf8",
  });
  const branch = result.status === 0 ? result.stdout.trim() : "";
  return branch && branch !== "HEAD" ? branch : null;
}

function listChangeFiles(changesDir: string): string[] {
  if (!existsSync(changesDir)) return [];
  const files: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (/\.ya?ml$/.test(entry.name)) files.push(path);
    }
  };
  walk(changesDir);
  return files.sort();
}

function taskStem(changesDir: string, file: string): string {
  return relative(changesDir, file)
    .replace(/\.ya?ml$/, "")
    .split("\\")
    .join("/");
}

function ensureInside(root: string, path: string, label: string): string {
  const absolute = isAbsolute(path) ? path : resolve(root, path);
  const rel = relative(root, absolute);
  if (rel.startsWith("..") || isAbsolute(rel)) {
    throw new VouchError(`${label} escapes ${root}: ${path}`, 2);
  }
  return absolute;
}

export function resolveChangePath(
  options: ConfigOptions,
  vouchDir: string,
  repoRoot: string,
): string {
  const changesDir = join(vouchDir, "changes");
  if (options.changeFile) {
    const absolute = isAbsolute(options.changeFile)
      ? options.changeFile
      : resolve(repoRoot, options.changeFile);
    const rel = relative(vouchDir, absolute);
    if (rel.startsWith("..") || isAbsolute(rel)) {
      throw new VouchError(
        `change file escapes ${vouchDir}: ${options.changeFile}`,
        2,
      );
    }
    if (!existsSync(absolute)) {
      throw new VouchError(
        `Change file not found: ${displayPath(repoRoot, absolute)}`,
        2,
      );
    }
    return absolute;
  }

  if (options.task) {
    const name = /\.ya?ml$/.test(options.task)
      ? options.task
      : `${options.task}.yaml`;
    const path = ensureInside(changesDir, name, "task");
    if (!existsSync(path)) {
      throw new VouchError(
        `Task change file not found: ${displayPath(repoRoot, path)}`,
        2,
      );
    }
    return path;
  }

  const files = listChangeFiles(changesDir);
  if (files.length > 0) {
    if (files.length === 1) return files[0]!;
    const branch = currentBranch(repoRoot);
    const matches = branch
      ? files.filter((file) => {
          const stem = taskStem(changesDir, file);
          return stem === branch || basename(stem) === branch.split("/").pop();
        })
      : [];
    if (matches.length === 1) return matches[0]!;
    throw new VouchError(
      `Ambiguous task selection: ${files.length} files under ${displayPath(repoRoot, changesDir)}. Pass --task <name>.`,
      2,
      matches.length > 1
        ? matches.map((file) => displayPath(repoRoot, file))
        : undefined,
    );
  }

  const fallback = join(vouchDir, "change.yaml");
  if (existsSync(fallback)) return fallback;
  throw new VouchError(
    `No change file found. Add ${displayPath(repoRoot, join(vouchDir, "change.yaml"))} or a task file under ${displayPath(repoRoot, changesDir)}.`,
    2,
  );
}

export function loadBaseConfig(options: ConfigOptions = {}): BaseConfig {
  const { vouchDir, repoRoot } = resolveVouchDir(options);
  const paths = configPaths(repoRoot, vouchDir);

  const missing = [paths.claimsPath, paths.policyPath].filter(
    (path) => !existsSync(path),
  );
  if (missing.length > 0) {
    throw new VouchError(
      "Missing Vouch configuration files.",
      2,
      missing.map((path) => displayPath(repoRoot, path)),
    );
  }

  const claimsFile = readYamlFile(paths.claimsPath, ClaimsFileSchema, repoRoot);
  const policy = readYamlFile(paths.policyPath, PolicySchema, repoRoot);
  if (policy.claim_changes.require_label !== undefined) {
    throw new VouchError(
      "policy.claim_changes.require_label is declared but not enforced by Vouch; the CLI does not read GitHub labels. Remove it and enforce approval outside the gate, or implement approver metadata before enabling it.",
    );
  }
  const waiversFile = existsSync(paths.waiversPath)
    ? readYamlFile(paths.waiversPath, WaiversFileSchema, repoRoot)
    : { version: 1 as const, waivers: [] };

  const claimsById = new Map(
    claimsFile.claims.map((claim) => [claim.id, claim]),
  );
  const vouchDirDisplay = displayPath(repoRoot, vouchDir);
  const protectedPaths = [
    displayPath(repoRoot, paths.claimsPath),
    displayPath(repoRoot, paths.policyPath),
    displayPath(repoRoot, paths.waiversPath),
    `${vouchDirDisplay}/changes/**`,
    `${vouchDirDisplay}/checks/**`,
    `${vouchDirDisplay}/fixtures/**`,
    `${vouchDirDisplay}/mutants/**`,
  ];
  const waiverIssues = waiverStructureIssues(
    waiversFile.waivers,
    claimsFile.claims,
    policy,
    protectedPaths,
  );
  if (waiverIssues.length > 0) {
    throw new VouchError(
      "Invalid waiver configuration.",
      2,
      waiverIssues.map((issue) => issue.message),
    );
  }

  return {
    ...paths,
    vouchDir,
    repoRoot,
    claimsFile,
    policy,
    waiversFile,
    claimsById,
  };
}

export function loadConfig(options: ConfigOptions = {}): LoadedConfig {
  const base = loadBaseConfig(options);
  const changePath = resolveChangePath(options, base.vouchDir, base.repoRoot);
  const changeFile = readYamlFile(changePath, ChangeFileSchema, base.repoRoot);
  const unknownClaims = changeFile.claims.filter(
    (id) => !base.claimsById.has(id),
  );
  if (unknownClaims.length > 0) {
    throw new VouchError(
      `${displayPath(base.repoRoot, changePath)} references claims that are not in the catalog.`,
      2,
      unknownClaims.map((id) => `unknown claim: ${id}`),
    );
  }

  return {
    ...base,
    changePath,
    changeFile,
  };
}

export interface ValidationResult {
  config?: LoadedConfig;
  issues: string[];
}

export function validateConfig(options: ConfigOptions = {}): ValidationResult {
  const issues: string[] = [];
  let config: LoadedConfig | undefined;

  try {
    config = loadConfig(options);
  } catch (error) {
    if (error instanceof VouchError) {
      issues.push(error.message, ...error.details);
    } else {
      issues.push(error instanceof Error ? error.message : String(error));
    }
    return { issues };
  }

  const waiverVouchDir = displayPath(config.repoRoot, config.vouchDir);
  const waiverProtectedPaths = [
    displayPath(config.repoRoot, config.claimsPath),
    displayPath(config.repoRoot, config.changePath),
    `${waiverVouchDir}/changes/**`,
    displayPath(config.repoRoot, config.policyPath),
    displayPath(config.repoRoot, config.waiversPath),
    `${waiverVouchDir}/checks/**`,
    `${waiverVouchDir}/fixtures/**`,
    `${waiverVouchDir}/mutants/**`,
    ...(config.policy.protected_paths ?? []),
  ];
  for (const issue of activeWaiversAt(
    config.waiversFile.waivers,
    config.claimsFile.claims,
    config.policy,
    Date.now(),
    waiverProtectedPaths,
  ).issues) {
    issues.push(issue.message);
  }

  for (const issue of checkClaimSources(
    config.claimsFile.claims,
    config.repoRoot,
  )) {
    issues.push(issue.message);
  }

  for (const claim of config.claimsFile.claims) {
    if (claim.calibration) {
      const fixtures: string[] = claim.calibration.good
        ? [claim.calibration.good]
        : [];
      for (const item of calibrationCases(claim.calibration)) {
        if (item.kind === "fixture" && item.path) {
          fixtures.push(item.path);
        }
        if (item.kind === "mutant" && item.mutant && "patch" in item.mutant) {
          const absolute = isAbsolute(item.mutant.patch)
            ? item.mutant.patch
            : resolve(config.repoRoot, item.mutant.patch);
          const mutantsDir = join(config.vouchDir, "mutants");
          const rel = relative(mutantsDir, absolute);
          if (
            isAbsolute(item.mutant.patch) ||
            rel.startsWith("..") ||
            isAbsolute(rel)
          ) {
            issues.push(
              `${claim.id}: mutant patch must live under ${displayPath(config.repoRoot, mutantsDir)}: ${item.mutant.patch}`,
            );
          } else if (!existsSync(absolute)) {
            issues.push(
              `${claim.id}: mutant patch not found: ${item.mutant.patch}`,
            );
          } else if (!statSync(absolute).isFile()) {
            issues.push(
              `${claim.id}: mutant patch is not a file: ${item.mutant.patch}`,
            );
          }
        }
      }
      for (const fixture of fixtures) {
        const absolute = isAbsolute(fixture)
          ? fixture
          : resolve(config.repoRoot, fixture);
        if (!existsSync(absolute)) {
          issues.push(`${claim.id}: calibration fixture not found: ${fixture}`);
        }
      }
    }

    for (const artifact of claim.artifacts) {
      // Declared artifacts are produced by the check, so they may not exist yet.
      if (artifact.trim() === "") {
        issues.push(`${claim.id}: empty artifact path`);
      }
    }
  }

  for (const claimId of config.changeFile.claims) {
    if (!config.claimsById.has(claimId)) {
      issues.push(`change.yaml: unknown claim ${claimId}`);
    }
  }

  try {
    for (const pattern of [
      ...config.changeFile.scope.allow,
      ...config.changeFile.scope.deny,
    ]) {
      validatePattern(pattern);
    }
  } catch (error) {
    issues.push(
      `scope: invalid glob: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  try {
    for (const pattern of config.policy.limits.exclude) {
      validatePattern(pattern);
    }
  } catch (error) {
    issues.push(
      `limits.exclude: invalid glob: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  for (const [label, category] of [
    ["limits.tests.include", config.policy.limits.tests],
    ["limits.docs.include", config.policy.limits.docs],
  ] as const) {
    if (!category) continue;
    try {
      for (const pattern of category.include) {
        validatePattern(pattern);
      }
    } catch (error) {
      issues.push(
        `${label}: invalid glob: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  for (const pattern of config.policy.protected_paths ?? []) {
    try {
      validatePattern(pattern);
    } catch (error) {
      issues.push(
        `protected_paths: invalid glob: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  const vouchDir = displayPath(config.repoRoot, config.vouchDir);
  const protectedPaths = [
    displayPath(config.repoRoot, config.claimsPath),
    displayPath(config.repoRoot, config.changePath),
    `${vouchDir}/changes/**`,
    displayPath(config.repoRoot, config.policyPath),
    displayPath(config.repoRoot, config.waiversPath),
    `${vouchDir}/checks/**`,
    `${vouchDir}/fixtures/**`,
    `${vouchDir}/mutants/**`,
    ...(config.policy.protected_paths ?? []),
  ];
  for (const protectedPath of protectedPaths) {
    const allowed = config.changeFile.scope.allow.some((pattern) =>
      isMatch(protectedPath, pattern),
    );
    if (allowed) {
      issues.push(
        `scope.allow must not include protected path ${protectedPath}; the trust base is human-owned`,
      );
    }
  }

  const taskLimits = config.policy.task_limits;
  if (taskLimits) {
    const taskFiles = listChangeFiles(config.changesDir);
    if (
      taskLimits.max_tasks !== undefined &&
      taskFiles.length > taskLimits.max_tasks
    ) {
      issues.push(
        `TASK_LIMIT_EXCEEDED: ${taskFiles.length} task files under ${displayPath(config.repoRoot, config.changesDir)}; limit is ${taskLimits.max_tasks}`,
      );
    }
    for (const file of taskFiles) {
      const rel = displayPath(config.repoRoot, file);
      try {
        const task = readYamlFile(file, ChangeFileSchema, config.repoRoot);
        if (task.scope.allow.length > taskLimits.max_scope_patterns) {
          issues.push(
            `TASK_SCOPE_TOO_BROAD: ${rel} has ${task.scope.allow.length} scope patterns; limit is ${taskLimits.max_scope_patterns}`,
          );
        }
        if (task.claims.length > taskLimits.max_claims) {
          issues.push(
            `TASK_TOO_MANY_CLAIMS: ${rel} selects ${task.claims.length} claims; limit is ${taskLimits.max_claims}`,
          );
        }
      } catch (error) {
        issues.push(
          `${rel}: invalid task file: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
  }

  return { config, issues };
}

import { existsSync, statSync } from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";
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

export interface LoadedConfig {
  vouchDir: string;
  repoRoot: string;
  claimsPath: string;
  changePath: string;
  policyPath: string;
  waiversPath: string;
  artifactsDir: string;
  bundlePath: string;
  gatePath: string;
  claimsFile: ClaimsFile;
  changeFile: ChangeFile;
  policy: Policy;
  waiversFile: WaiversFile;
  claimsById: Map<string, Claim>;
}

export interface ConfigOptions {
  cwd?: string;
  vouchDir?: string;
}

export function configPaths(repoRoot: string, vouchDir: string) {
  return {
    claimsPath: join(vouchDir, "claims.yaml"),
    changePath: join(vouchDir, "change.yaml"),
    policyPath: join(vouchDir, "policy.yaml"),
    waiversPath: join(vouchDir, "waivers.yaml"),
    artifactsDir: join(vouchDir, "artifacts"),
    bundlePath: join(vouchDir, "evidence.json"),
    gatePath: join(vouchDir, "gate.json"),
  };
}

export function loadConfig(options: ConfigOptions = {}): LoadedConfig {
  const { vouchDir, repoRoot } = resolveVouchDir(options);
  const paths = configPaths(repoRoot, vouchDir);

  const missing = [paths.claimsPath, paths.changePath, paths.policyPath].filter(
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
  const changeFile = readYamlFile(paths.changePath, ChangeFileSchema, repoRoot);
  const policy = readYamlFile(paths.policyPath, PolicySchema, repoRoot);
  const waiversFile = existsSync(paths.waiversPath)
    ? readYamlFile(paths.waiversPath, WaiversFileSchema, repoRoot)
    : { version: 1 as const, waivers: [] };

  const claimsById = new Map(
    claimsFile.claims.map((claim) => [claim.id, claim]),
  );
  const waiverIssues = waiverStructureIssues(
    waiversFile.waivers,
    claimsFile.claims,
    policy,
  );
  if (waiverIssues.length > 0) {
    throw new VouchError(
      "Invalid waiver configuration.",
      2,
      waiverIssues.map((issue) => issue.message),
    );
  }
  const unknownClaims = changeFile.claims.filter((id) => !claimsById.has(id));
  if (unknownClaims.length > 0) {
    throw new VouchError(
      "change.yaml references claims that are not in the catalog.",
      2,
      unknownClaims.map((id) => `unknown claim: ${id}`),
    );
  }

  return {
    ...paths,
    vouchDir,
    repoRoot,
    claimsFile,
    changeFile,
    policy,
    waiversFile,
    claimsById,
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

  if (config.policy.claim_changes.require_label !== undefined) {
    issues.push(
      "policy.claim_changes.require_label is declared but not enforced by Vouch; the CLI does not read GitHub labels. Remove it and enforce approval outside the gate, or implement approver metadata before enabling it.",
    );
  }

  for (const issue of activeWaiversAt(
    config.waiversFile.waivers,
    config.claimsFile.claims,
    config.policy,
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
  if (config.policy.limits.tests) {
    try {
      for (const pattern of config.policy.limits.tests.include) {
        validatePattern(pattern);
      }
    } catch (error) {
      issues.push(
        `limits.tests.include: invalid glob: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  const vouchDir = displayPath(config.repoRoot, config.vouchDir);
  const protectedPaths = [
    displayPath(config.repoRoot, config.claimsPath),
    displayPath(config.repoRoot, config.changePath),
    displayPath(config.repoRoot, config.policyPath),
    displayPath(config.repoRoot, config.waiversPath),
    `${vouchDir}/checks/**`,
    `${vouchDir}/fixtures/**`,
    `${vouchDir}/mutants/**`,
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

  return { config, issues };
}

import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { isAbsolute, relative, resolve } from "node:path";
import {
  EvidenceBundleSchema,
  type BudgetResult,
  type EvidenceBundle,
  type EvidenceClaim,
  type EvidenceClaimInput,
  type EvidenceWaiver,
  type ScopeResult,
} from "../schema/index.js";
import { VouchError } from "./errors.js";
import { hashObject, sha256File } from "./hash.js";
import { formatSchemaIssues } from "./yaml.js";
import { VERSION } from "../version.js";

export interface BuildBundleInput {
  commit: string;
  base: string;
  branch: string;
  task: string;
  title?: string;
  changeFile?: string;
  catalogHash: string;
  changeHash: string;
  policyHash?: string;
  vouchVersion?: string;
  claims: EvidenceClaim[];
  claimInputs?: EvidenceClaimInput[];
  scope: ScopeResult;
  budget: BudgetResult;
  trustedBase: string[];
  assumptions: string[];
  notCovered: string[];
  rollback?: string;
  waivers?: EvidenceWaiver[];
  waiversHash?: string;
  worktreeDirty: boolean;
  startedAt: string;
  finishedAt: string;
}

export function buildBundle(input: BuildBundleInput): EvidenceBundle {
  const failed = input.claims.some(
    (claim) =>
      claim.status === "fail" ||
      claim.status === "error" ||
      claim.missing_artifacts.length > 0,
  );
  const scopeFailed = input.scope.violations.length > 0;
  const budgetFailed = !input.budget.ok;

  const bundle: EvidenceBundle = {
    schema_version: "1",
    bundle_id: "",
    commit: input.commit,
    base: input.base,
    branch: input.branch,
    task: input.task,
    ...(input.title ? { title: input.title } : {}),
    ...(input.changeFile ? { change_file: input.changeFile } : {}),
    catalog_hash: input.catalogHash,
    change_hash: input.changeHash,
    ...(input.policyHash ? { policy_hash: input.policyHash } : {}),
    vouch_version: input.vouchVersion ?? VERSION,
    ...(input.claimInputs ? { claim_inputs: input.claimInputs } : {}),
    claims: input.claims,
    scope: input.scope,
    budget: input.budget,
    trusted_base: input.trustedBase,
    assumptions: input.assumptions,
    not_covered: input.notCovered,
    ...(input.rollback ? { rollback: input.rollback } : {}),
    waivers: input.waivers ?? [],
    waivers_hash: input.waiversHash ?? hashObject({ version: 1, waivers: [] }),
    worktree_dirty: input.worktreeDirty,
    verdict: failed || scopeFailed || budgetFailed ? "fail" : "pass",
    started_at: input.startedAt,
    finished_at: input.finishedAt,
  };

  bundle.bundle_id = computeBundleId(bundle);
  return bundle;
}

export function computeBundleId(
  bundle: EvidenceBundle | Omit<EvidenceBundle, "bundle_id">,
): string {
  const record = { ...bundle } as Record<string, unknown>;
  delete record.bundle_id;
  return hashObject(record);
}

export function writeBundle(path: string, bundle: EvidenceBundle): void {
  writeFileSync(path, `${JSON.stringify(bundle, null, 2)}\n`);
}

const MAX_BUNDLE_BYTES = 10 * 1024 * 1024;
const MAX_ARTIFACT_BYTES = 50 * 1024 * 1024;

export interface LoadedBundle {
  bundle: EvidenceBundle;
  raw: Record<string, unknown>;
}

export function readBundle(path: string): LoadedBundle {
  if (!existsSync(path)) {
    throw new VouchError(
      `Evidence bundle not found: ${path}. Run \`vouch run\` first.`,
    );
  }

  try {
    if (statSync(path).size > MAX_BUNDLE_BYTES) {
      throw new VouchError(
        `Evidence bundle is too large (limit ${MAX_BUNDLE_BYTES / 1024 / 1024} MiB): ${path}`,
        2,
      );
    }
  } catch (error) {
    if (error instanceof VouchError) throw error;
    throw new VouchError(`Evidence bundle is not readable: ${path}`, 2);
  }

  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new VouchError(
      `Evidence bundle is not valid JSON: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  const parsed = EvidenceBundleSchema.safeParse(raw);
  if (!parsed.success) {
    throw new VouchError(
      "Evidence bundle does not match schema v1.",
      2,
      formatSchemaIssues(parsed.error),
    );
  }

  return {
    bundle: parsed.data,
    raw: raw as Record<string, unknown>,
  };
}

export interface BundleVerification {
  ok: boolean;
  issues: string[];
}

export function verifyBundle(
  bundle: EvidenceBundle,
  raw: Record<string, unknown>,
  repoRoot: string,
): BundleVerification {
  const issues: string[] = [];
  const expected = computeBundleId(raw as unknown as EvidenceBundle);
  if (bundle.bundle_id !== expected) {
    issues.push(
      `bundle_id mismatch: recorded ${bundle.bundle_id}, computed ${expected}`,
    );
  }

  for (const claim of bundle.claims) {
    for (const artifact of claim.artifacts) {
      const absolute = isAbsolute(artifact.path)
        ? artifact.path
        : resolve(repoRoot, artifact.path);
      const relativePath = relative(repoRoot, absolute);
      if (relativePath.startsWith("..") || isAbsolute(relativePath)) {
        issues.push(
          `${claim.id}: artifact path escapes the repository: ${artifact.path}`,
        );
        continue;
      }
      if (!existsSync(absolute)) {
        issues.push(`${claim.id}: artifact missing: ${artifact.path}`);
        continue;
      }
      try {
        if (statSync(absolute).size > MAX_ARTIFACT_BYTES) {
          issues.push(
            `${claim.id}: artifact exceeds the ${MAX_ARTIFACT_BYTES / 1024 / 1024} MiB limit: ${artifact.path}`,
          );
          continue;
        }
      } catch {
        issues.push(`${claim.id}: artifact is not readable: ${artifact.path}`);
        continue;
      }
      const actual = `sha256:${sha256File(absolute)}`;
      if (actual !== artifact.sha256) {
        issues.push(
          `${claim.id}: artifact hash mismatch: ${artifact.path} (recorded ${artifact.sha256}, actual ${actual})`,
        );
      }
    }
  }

  return { ok: issues.length === 0, issues };
}

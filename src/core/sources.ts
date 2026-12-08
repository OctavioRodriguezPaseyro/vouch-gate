import { existsSync, statSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";
import type { Claim, ClaimSource } from "../schema/index.js";
import { sha256File } from "./hash.js";
import { normalizeClaimSources } from "./claim-sources.js";

export interface SourceIssue {
  code:
    | "CLAIM_SOURCE_MISSING"
    | "CLAIM_SOURCE_NOT_FILE"
    | "STALE_CLAIM_SOURCE"
    | "CLAIM_SOURCE_CONFLICT";
  claim_id: string;
  path: string;
  message: string;
}

export function checkClaimSources(
  claims: Claim[],
  repoRoot: string,
): SourceIssue[] {
  const issues: SourceIssue[] = [];
  const seen = new Set<string>();

  for (const claim of claims) {
    const { sources, conflicts } = normalizeClaimSources(claim);
    for (const conflict of conflicts) {
      const key = `${conflict.code}:${claim.id}:${conflict.path ?? ""}`;
      if (seen.has(key)) continue;
      seen.add(key);
      issues.push({
        code: "CLAIM_SOURCE_CONFLICT",
        claim_id: claim.id,
        path: conflict.path ?? "",
        message: conflict.message,
      });
    }

    for (const source of sources) {
      if (!source.hash) continue;
      const issue = checkSource(claim.id, source, repoRoot);
      if (!issue) continue;
      const key = `${issue.code}:${issue.claim_id}:${issue.path}`;
      if (seen.has(key)) continue;
      seen.add(key);
      issues.push(issue);
    }
  }

  return issues;
}

function checkSource(
  claimId: string,
  source: ClaimSource,
  repoRoot: string,
): SourceIssue | null {
  const path = isAbsolute(source.path)
    ? source.path
    : resolve(repoRoot, source.path);

  if (!existsSync(path)) {
    return {
      code: "CLAIM_SOURCE_MISSING",
      claim_id: claimId,
      path: source.path,
      message: `${claimId}: claim source is missing: ${source.path}`,
    };
  }

  try {
    if (!statSync(path).isFile()) {
      return {
        code: "CLAIM_SOURCE_NOT_FILE",
        claim_id: claimId,
        path: source.path,
        message: `${claimId}: claim source is not a file: ${source.path}`,
      };
    }
  } catch {
    return {
      code: "CLAIM_SOURCE_MISSING",
      claim_id: claimId,
      path: source.path,
      message: `${claimId}: claim source is not readable: ${source.path}`,
    };
  }

  let actual: string;
  try {
    actual = `sha256:${sha256File(path)}`;
  } catch {
    return {
      code: "CLAIM_SOURCE_MISSING",
      claim_id: claimId,
      path: source.path,
      message: `${claimId}: claim source is not readable: ${source.path}`,
    };
  }
  if (actual !== source.hash) {
    return {
      code: "STALE_CLAIM_SOURCE",
      claim_id: claimId,
      path: source.path,
      message: `${claimId}: claim source changed since the lock was generated: ${source.path}`,
    };
  }

  return null;
}

import type {
  Claim,
  ClaimEvidenceSource,
  ClaimSource,
  ClaimSourceRelation,
} from "../schema/index.js";

export type ClaimSourceConflictCode =
  "LEGACY_STATEMENT_CONFLICT" | "DUPLICATE_SOURCE_CONFLICT";

export interface ClaimSourceConflict {
  code: ClaimSourceConflictCode;
  message: string;
  path?: string;
  locator?: string;
}

export interface NormalizedClaimSources {
  sources: ClaimEvidenceSource[];
  conflicts: ClaimSourceConflict[];
}

function normalizePath(path: string): string {
  return path.replace(/\\/g, "/");
}

function sourceKey(source: ClaimEvidenceSource): string {
  return [source.relation, source.kind, source.path, source.locator ?? ""].join(
    "\u0000",
  );
}

function asEvidenceSource(
  source: ClaimSource,
  relation: ClaimSourceRelation,
): ClaimEvidenceSource {
  return {
    ...source,
    path: normalizePath(source.path),
    relation,
  };
}

function addSource(
  byKey: Map<string, ClaimEvidenceSource>,
  conflicts: ClaimSourceConflict[],
  source: ClaimEvidenceSource,
  claimId: string,
): void {
  const key = sourceKey(source);
  const existing = byKey.get(key);
  if (!existing) {
    byKey.set(key, source);
    return;
  }

  if (existing.hash !== source.hash) {
    conflicts.push({
      code: "DUPLICATE_SOURCE_CONFLICT",
      message: `${claimId}: duplicate ${source.relation} source ${source.path} has conflicting hashes`,
      path: source.path,
      locator: source.locator,
    });
  }
}

/**
 * Normalize legacy `source`/`statement_source` and explicit `sources[]` into
 * one deterministic relation list. This is an in-memory view only: claim files
 * are never rewritten.
 */
export function normalizeClaimSources(claim: Claim): NormalizedClaimSources {
  const byKey = new Map<string, ClaimEvidenceSource>();
  const conflicts: ClaimSourceConflict[] = [];

  for (const source of claim.sources ?? []) {
    addSource(
      byKey,
      conflicts,
      {
        ...source,
        path: normalizePath(source.path),
      },
      claim.id,
    );
  }

  if (claim.statement_source) {
    const legacy = asEvidenceSource(claim.statement_source, "derived_from");
    const derived = [...byKey.values()].filter(
      (source) => source.relation === "derived_from",
    );
    if (derived.length > 0 && !byKey.has(sourceKey(legacy))) {
      conflicts.push({
        code: "LEGACY_STATEMENT_CONFLICT",
        message: `${claim.id}: legacy statement_source conflicts with explicit derived_from sources`,
        path: legacy.path,
        locator: legacy.locator,
      });
    }
    addSource(byKey, conflicts, legacy, claim.id);
  }

  if (claim.source) {
    const legacy = asEvidenceSource(claim.source, "verified_by");
    addSource(byKey, conflicts, legacy, claim.id);
  }

  const sources = [...byKey.values()].sort((a, b) =>
    sourceKey(a).localeCompare(sourceKey(b)),
  );
  conflicts.sort((a, b) => a.message.localeCompare(b.message));

  return { sources, conflicts };
}

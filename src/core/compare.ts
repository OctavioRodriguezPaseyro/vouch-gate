import type {
  CheckStatus,
  EvidenceBundle,
  EvidenceClaim,
} from "../schema/index.js";

export type ClaimComparisonKind =
  | "unchanged"
  | "pre_existing_failure"
  | "fixed"
  | "new_failure"
  | "changed_failure"
  | "new_claim"
  | "removed_claim";

export interface ClaimSnapshot {
  status: CheckStatus;
  code?: string;
  summary: string;
}

export interface ClaimComparison {
  id: string;
  base?: ClaimSnapshot;
  head?: ClaimSnapshot;
  kind: ClaimComparisonKind;
}

export interface ComparisonSummary {
  new_failures: number;
  changed_failures: number;
  pre_existing_failures: number;
  fixed: number;
  unchanged: number;
  new_claims: number;
  removed_claims: number;
}

export interface BundleComparison {
  base: {
    bundle_id: string;
    commit: string;
    base: string;
    verdict: EvidenceBundle["verdict"];
  };
  head: {
    bundle_id: string;
    commit: string;
    base: string;
    verdict: EvidenceBundle["verdict"];
  };
  claims: ClaimComparison[];
  summary: ComparisonSummary;
  has_new_failures: boolean;
}

function snapshot(claim: EvidenceClaim): ClaimSnapshot {
  return {
    status: claim.status,
    ...(claim.code !== undefined ? { code: claim.code } : {}),
    summary: claim.summary,
  };
}

function isFailure(status: CheckStatus): boolean {
  return status === "fail" || status === "error";
}

function classify(
  base: ClaimSnapshot | undefined,
  head: ClaimSnapshot | undefined,
): ClaimComparisonKind {
  if (!base) return "new_claim";
  if (!head) return "removed_claim";
  if (isFailure(base.status) && isFailure(head.status)) {
    return base.code === head.code ? "pre_existing_failure" : "changed_failure";
  }
  if (!isFailure(base.status) && isFailure(head.status)) return "new_failure";
  if (isFailure(base.status) && !isFailure(head.status)) return "fixed";
  return "unchanged";
}

export function compareBundles(
  baseBundle: EvidenceBundle,
  headBundle: EvidenceBundle,
): BundleComparison {
  const baseClaims = new Map(
    baseBundle.claims.map((claim) => [claim.id, claim]),
  );
  const headClaims = new Map(
    headBundle.claims.map((claim) => [claim.id, claim]),
  );

  const claims: ClaimComparison[] = [];
  for (const [id, headClaim] of headClaims) {
    const baseClaim = baseClaims.get(id);
    const base = baseClaim ? snapshot(baseClaim) : undefined;
    const head = snapshot(headClaim);
    claims.push({
      id,
      ...(base ? { base } : {}),
      head,
      kind: classify(base, head),
    });
  }
  for (const [id, baseClaim] of baseClaims) {
    if (headClaims.has(id)) continue;
    claims.push({ id, base: snapshot(baseClaim), kind: "removed_claim" });
  }

  const summary: ComparisonSummary = {
    new_failures: 0,
    changed_failures: 0,
    pre_existing_failures: 0,
    fixed: 0,
    unchanged: 0,
    new_claims: 0,
    removed_claims: 0,
  };
  for (const claim of claims) {
    switch (claim.kind) {
      case "new_failure":
        summary.new_failures += 1;
        break;
      case "changed_failure":
        summary.changed_failures += 1;
        break;
      case "pre_existing_failure":
        summary.pre_existing_failures += 1;
        break;
      case "fixed":
        summary.fixed += 1;
        break;
      case "unchanged":
        summary.unchanged += 1;
        break;
      case "new_claim":
        summary.new_claims += 1;
        break;
      case "removed_claim":
        summary.removed_claims += 1;
        break;
    }
  }

  return {
    base: {
      bundle_id: baseBundle.bundle_id,
      commit: baseBundle.commit,
      base: baseBundle.base,
      verdict: baseBundle.verdict,
    },
    head: {
      bundle_id: headBundle.bundle_id,
      commit: headBundle.commit,
      base: headBundle.base,
      verdict: headBundle.verdict,
    },
    claims,
    summary,
    has_new_failures: summary.new_failures + summary.changed_failures > 0,
  };
}

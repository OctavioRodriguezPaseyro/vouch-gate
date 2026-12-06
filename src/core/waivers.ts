import type { Claim, Policy, Waiver } from "../schema/index.js";

export interface WaiverIssue {
  code: string;
  message: string;
  waiver_id?: string;
  claim_id?: string;
}

const DAY_MS = 86_400_000;

function parsedTime(value: string): number | null {
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : null;
}

export function waiverStructureIssues(
  waivers: Waiver[],
  claims: Claim[],
  policy: Policy,
): WaiverIssue[] {
  const issues: WaiverIssue[] = [];
  const claimIds = new Set(claims.map((claim) => claim.id));

  if (!policy.waivers.enabled && waivers.length > 0) {
    issues.push({
      code: "WAIVERS_DISABLED",
      message:
        "policy.waivers.enabled is false but .vouch/waivers.yaml contains waivers",
    });
  }

  const seenIds = new Set<string>();
  const seenClaims = new Set<string>();
  for (const waiver of waivers) {
    if (seenIds.has(waiver.id)) {
      issues.push({
        code: "WAIVER_DUPLICATE",
        waiver_id: waiver.id,
        message: `duplicate waiver id: ${waiver.id}`,
      });
    }
    seenIds.add(waiver.id);

    if (seenClaims.has(waiver.claim_id)) {
      issues.push({
        code: "WAIVER_DUPLICATE",
        waiver_id: waiver.id,
        claim_id: waiver.claim_id,
        message: `duplicate waiver for claim: ${waiver.claim_id}`,
      });
    }
    seenClaims.add(waiver.claim_id);

    if (!claimIds.has(waiver.claim_id)) {
      issues.push({
        code: "WAIVER_UNKNOWN_CLAIM",
        waiver_id: waiver.id,
        claim_id: waiver.claim_id,
        message: `waiver ${waiver.id} references unknown claim ${waiver.claim_id}`,
      });
    }

    if (policy.waivers.require_approver && waiver.approver.trim() === "") {
      issues.push({
        code: "WAIVER_MISSING_APPROVER",
        waiver_id: waiver.id,
        claim_id: waiver.claim_id,
        message: `waiver ${waiver.id} needs an approver`,
      });
    }

    const created = parsedTime(waiver.created_at);
    const expires = parsedTime(waiver.expires_at);
    if (created === null || expires === null) {
      issues.push({
        code: "WAIVER_INVALID_DATE",
        waiver_id: waiver.id,
        claim_id: waiver.claim_id,
        message: `waiver ${waiver.id} has an invalid created_at or expires_at`,
      });
      continue;
    }
    if (expires <= created) {
      issues.push({
        code: "WAIVER_INVALID_DATE",
        waiver_id: waiver.id,
        claim_id: waiver.claim_id,
        message: `waiver ${waiver.id} expires_at must be after created_at`,
      });
      continue;
    }
    if (expires - created > policy.waivers.max_days * DAY_MS) {
      issues.push({
        code: "WAIVER_TOO_LONG",
        waiver_id: waiver.id,
        claim_id: waiver.claim_id,
        message: `waiver ${waiver.id} exceeds policy.waivers.max_days (${policy.waivers.max_days})`,
      });
    }
  }

  return issues;
}

export interface ActiveWaivers {
  active: Map<string, Waiver>;
  issues: WaiverIssue[];
}

export function activeWaiversAt(
  waivers: Waiver[],
  claims: Claim[],
  policy: Policy,
  now = Date.now(),
): ActiveWaivers {
  const issues = waiverStructureIssues(waivers, claims, policy);
  if (!policy.waivers.enabled) {
    return { active: new Map(), issues };
  }
  const invalidIds = new Set(
    issues
      .map((issue) => issue.waiver_id)
      .filter((id): id is string => typeof id === "string"),
  );
  const active = new Map<string, Waiver>();

  for (const waiver of waivers) {
    if (invalidIds.has(waiver.id)) continue;
    const created = parsedTime(waiver.created_at);
    const expires = parsedTime(waiver.expires_at);
    if (created === null || expires === null) continue;
    if (created > now) {
      issues.push({
        code: "WAIVER_NOT_YET_VALID",
        waiver_id: waiver.id,
        claim_id: waiver.claim_id,
        message: `waiver ${waiver.id} starts in the future (${waiver.created_at})`,
      });
      continue;
    }
    if (expires <= now) {
      issues.push({
        code: "WAIVER_EXPIRED",
        waiver_id: waiver.id,
        claim_id: waiver.claim_id,
        message: `waiver ${waiver.id} expired at ${waiver.expires_at}`,
      });
      continue;
    }
    active.set(waiver.claim_id, waiver);
  }

  return { active, issues };
}

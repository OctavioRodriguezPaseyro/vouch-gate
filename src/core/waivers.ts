import { isMatch, matchesAny, validatePattern } from "./glob.js";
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

export function waiverKind(waiver: Waiver): "claim" | "scope" | "budget" {
  return waiver.kind ?? "claim";
}

export function waiverStructureIssues(
  waivers: Waiver[],
  claims: Claim[],
  policy: Policy,
  protectedPaths: string[] = [],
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

    const kind = waiverKind(waiver);
    if (kind === "scope") {
      if (waiver.claim_id) {
        issues.push({
          code: "WAIVER_INVALID_SCOPE",
          waiver_id: waiver.id,
          message: `scope waiver ${waiver.id} must not name a claim_id`,
        });
      }
      if (!waiver.paths || waiver.paths.length === 0) {
        issues.push({
          code: "WAIVER_INVALID_SCOPE",
          waiver_id: waiver.id,
          message: `scope waiver ${waiver.id} needs at least one path pattern`,
        });
      } else {
        for (const pattern of waiver.paths) {
          try {
            validatePattern(pattern);
          } catch (error) {
            issues.push({
              code: "WAIVER_INVALID_SCOPE",
              waiver_id: waiver.id,
              message: `scope waiver ${waiver.id} has an invalid glob: ${error instanceof Error ? error.message : String(error)}`,
            });
            continue;
          }
          for (const protectedPath of [".vouch/**", ...protectedPaths]) {
            // Check both directions: a concrete waiver path such as
            // ".vouch/changes/TASK.yaml" must not slip past the ".vouch/**"
            // sentinel, and a broad waiver glob must not cover a concrete
            // protected path such as "tools/ci.sh".
            if (
              isMatch(pattern, protectedPath) ||
              isMatch(protectedPath, pattern)
            ) {
              issues.push({
                code: "WAIVER_PROTECTED_PATH",
                waiver_id: waiver.id,
                message: `scope waiver ${waiver.id} pattern "${pattern}" would cover protected path ${protectedPath}; trust-base changes need explicit human approval`,
              });
              break;
            }
          }
        }
      }
    } else if (kind === "budget") {
      if (waiver.claim_id || waiver.paths) {
        issues.push({
          code: "WAIVER_INVALID_BUDGET",
          waiver_id: waiver.id,
          message: `budget waiver ${waiver.id} must not name a claim_id or paths`,
        });
      }
      if (!waiver.commit) {
        issues.push({
          code: "WAIVER_INVALID_BUDGET",
          waiver_id: waiver.id,
          message: `budget waiver ${waiver.id} must name the exact commit it covers`,
        });
      }
      if (
        waiver.max_files === undefined &&
        waiver.max_changed_lines === undefined
      ) {
        issues.push({
          code: "WAIVER_INVALID_BUDGET",
          waiver_id: waiver.id,
          message: `budget waiver ${waiver.id} needs max_files or max_changed_lines`,
        });
      }
    } else {
      if (seenClaims.has(waiver.claim_id ?? "")) {
        issues.push({
          code: "WAIVER_DUPLICATE",
          waiver_id: waiver.id,
          claim_id: waiver.claim_id,
          message: `duplicate waiver for claim: ${waiver.claim_id}`,
        });
      }
      if (waiver.claim_id) seenClaims.add(waiver.claim_id);

      if (!waiver.claim_id || !claimIds.has(waiver.claim_id)) {
        issues.push({
          code: "WAIVER_UNKNOWN_CLAIM",
          waiver_id: waiver.id,
          claim_id: waiver.claim_id,
          message: `waiver ${waiver.id} references unknown claim ${waiver.claim_id ?? "(missing)"}`,
        });
      }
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
  scope: Waiver[];
  budget: Waiver[];
  issues: WaiverIssue[];
}

export function activeWaiversAt(
  waivers: Waiver[],
  claims: Claim[],
  policy: Policy,
  now = Date.now(),
  protectedPaths: string[] = [],
): ActiveWaivers {
  const issues = waiverStructureIssues(waivers, claims, policy, protectedPaths);
  if (!policy.waivers.enabled) {
    return { active: new Map(), scope: [], budget: [], issues };
  }
  const invalidIds = new Set(
    issues
      .map((issue) => issue.waiver_id)
      .filter((id): id is string => typeof id === "string"),
  );
  const active = new Map<string, Waiver>();
  const scope: Waiver[] = [];
  const budget: Waiver[] = [];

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
    const kind = waiverKind(waiver);
    if (kind === "scope") scope.push(waiver);
    else if (kind === "budget") budget.push(waiver);
    else active.set(waiver.claim_id!, waiver);
  }

  return { active, scope, budget, issues };
}

export function matchingScopeWaiver(
  waivers: Waiver[],
  path: string,
  commit: string,
  protectedPaths: string[] = [],
): Waiver | undefined {
  // Glob-versus-glob overlap cannot be decided when the waiver is validated
  // ("deploy/*/verify.sh" against "deploy/scripts/**"), so the concrete path
  // is checked here as well.
  if (
    path === ".vouch" ||
    path.startsWith(".vouch/") ||
    matchesAny(path, protectedPaths)
  ) {
    return undefined;
  }
  return waivers.find(
    (waiver) =>
      (!waiver.commit || waiver.commit === commit) &&
      (waiver.paths ?? []).some((pattern) => isMatch(path, pattern)),
  );
}

export function matchingBudgetWaiver(
  waivers: Waiver[],
  budget: "code" | "tests" | "docs",
  commit: string,
): Waiver | undefined {
  return waivers.find(
    (waiver) =>
      (waiver.budget ?? "code") === budget &&
      (!waiver.commit || waiver.commit === commit),
  );
}

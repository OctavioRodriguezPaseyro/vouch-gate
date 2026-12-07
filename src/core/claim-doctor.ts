import { existsSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";
import type {
  Claim,
  ClaimApproval,
  ClaimEvidenceSource,
  ClaimOwner,
  Severity,
} from "../schema/index.js";
import { calibrationCases } from "./calibration.js";
import { normalizeClaimSources } from "./claim-sources.js";
import { sha256File } from "./hash.js";

export type SourceHealth =
  "resolved" | "changed" | "missing" | "ambiguous" | "not_declared";
export type CalibrationHealth = "current" | "uncalibrated" | "stale" | "error";
export type LifecycleHealth = "active" | "superseded";
export type ApprovalHealth = "approved" | "pending" | "stale";
export type DoctorSummary =
  "fresh" | "needs-review" | "unsupported" | "superseded" | "pending";

export type DoctorDiagnosticSeverity = "info" | "warning" | "blocker";

export interface DoctorDiagnostic {
  code: string;
  severity: DoctorDiagnosticSeverity;
  message: string;
  claim_id?: string;
  path?: string;
}

export interface SourceDiagnostic {
  kind: string;
  relation: string;
  path: string;
  locator?: string;
  status: SourceHealth;
}

export interface ClaimDoctorReport {
  claim_id: string;
  severity: Severity;
  owner: ClaimOwner;
  source: SourceHealth;
  calibration: CalibrationHealth;
  lifecycle: LifecycleHealth;
  approval: ApprovalHealth;
  approval_tag?: string;
  approver?: string;
  approved_commit?: string;
  approval_reason?: string;
  summary: DoctorSummary;
  sources: SourceDiagnostic[];
  diagnostics: DoctorDiagnostic[];
}

export interface DoctorReport {
  claims: ClaimDoctorReport[];
  diagnostics: DoctorDiagnostic[];
  counts: {
    claims: number;
    fresh: number;
    needs_review: number;
    unsupported: number;
    superseded: number;
    pending: number;
    diagnostics: number;
  };
}

function sourcePath(source: ClaimEvidenceSource, repoRoot: string): string {
  return isAbsolute(source.path) ? source.path : resolve(repoRoot, source.path);
}

function diagnoseSource(
  source: ClaimEvidenceSource,
  repoRoot: string,
): SourceHealth {
  const path = sourcePath(source, repoRoot);
  if (!existsSync(path)) return "missing";
  if (!source.hash) return "ambiguous";
  const actual = `sha256:${sha256File(path)}`;
  return actual === source.hash ? "resolved" : "changed";
}

function aggregateSourceHealth(statuses: SourceHealth[]): SourceHealth {
  if (statuses.length === 0) return "not_declared";
  if (statuses.includes("missing")) return "missing";
  if (statuses.includes("changed")) return "changed";
  if (statuses.includes("ambiguous")) return "ambiguous";
  return "resolved";
}

function diagnoseCalibration(
  claim: Claim,
  source: SourceHealth,
  repoRoot: string,
): { health: CalibrationHealth; diagnostics: DoctorDiagnostic[] } {
  const diagnostics: DoctorDiagnostic[] = [];
  if (!claim.calibration) {
    diagnostics.push({
      code: "CALIBRATION_MISSING",
      severity: "warning",
      message: `${claim.id}: claim has no calibration fixtures`,
      claim_id: claim.id,
    });
    return { health: "uncalibrated", diagnostics };
  }

  const fixtures: string[] = claim.calibration.good
    ? [claim.calibration.good]
    : [];
  for (const item of calibrationCases(claim.calibration)) {
    if (item.path) fixtures.push(item.path);
    if (item.mutant && "patch" in item.mutant) {
      fixtures.push(item.mutant.patch);
    }
  }
  const missing = fixtures.filter((fixture) => {
    const path = isAbsolute(fixture) ? fixture : resolve(repoRoot, fixture);
    return !existsSync(path);
  });
  if (missing.length > 0) {
    for (const fixture of missing) {
      diagnostics.push({
        code: "CALIBRATION_FIXTURE_MISSING",
        severity: "blocker",
        message: `${claim.id}: calibration fixture is missing: ${fixture}`,
        claim_id: claim.id,
        path: fixture,
      });
    }
    return { health: "error", diagnostics };
  }

  if (source === "changed" || source === "ambiguous") {
    diagnostics.push({
      code: "CALIBRATION_STALE",
      severity: "warning",
      message: `${claim.id}: calibration may be stale because a source changed`,
      claim_id: claim.id,
    });
    return { health: "stale", diagnostics };
  }

  return { health: "current", diagnostics };
}

function findSupersedesCycles(claims: Claim[]): Set<string> {
  const byId = new Map(claims.map((claim) => [claim.id, claim]));
  const state = new Map<string, 0 | 1 | 2>();
  const stack: string[] = [];
  const cycles = new Set<string>();

  const visit = (id: string): void => {
    state.set(id, 1);
    stack.push(id);
    const claim = byId.get(id);
    for (const target of claim?.supersedes ?? []) {
      if (!byId.has(target)) continue;
      if (state.get(target) === 1) {
        const start = stack.indexOf(target);
        for (const member of stack.slice(start)) cycles.add(member);
      } else if ((state.get(target) ?? 0) === 0) {
        visit(target);
      }
    }
    stack.pop();
    state.set(id, 2);
  };

  for (const claim of claims) {
    if ((state.get(claim.id) ?? 0) === 0) visit(claim.id);
  }
  return cycles;
}

export function diagnoseClaims(
  claims: Claim[],
  repoRoot: string,
  approvals?: Map<string, ClaimApproval>,
  approvalRequired = approvals !== undefined,
): DoctorReport {
  const sortedClaims = [...claims].sort((a, b) => a.id.localeCompare(b.id));
  const supersededBy = new Map<string, string>();
  const diagnostics: DoctorDiagnostic[] = [];

  for (const claim of sortedClaims) {
    for (const target of claim.supersedes ?? []) {
      if (!claims.some((item) => item.id === target)) {
        diagnostics.push({
          code: "SUPERSEDES_TARGET_MISSING",
          severity: "warning",
          message: `${claim.id}: supersedes unknown claim ${target}`,
          claim_id: claim.id,
        });
        continue;
      }
      supersededBy.set(target, claim.id);
    }
  }

  const cycles = findSupersedesCycles(sortedClaims);
  for (const id of cycles) {
    diagnostics.push({
      code: "SUPERSEDES_CYCLE",
      severity: "blocker",
      message: `${id}: supersedes relationship contains a cycle`,
      claim_id: id,
    });
  }

  const reports: ClaimDoctorReport[] = sortedClaims.map((claim) => {
    const normalized = normalizeClaimSources(claim);
    const claimDiagnostics: DoctorDiagnostic[] = [];

    if (normalized.sources.length === 0) {
      claimDiagnostics.push({
        code: "SOURCE_NOT_DECLARED",
        severity: "warning",
        message: `${claim.id}: no source artifacts are declared`,
        claim_id: claim.id,
      });
    }

    for (const conflict of normalized.conflicts) {
      claimDiagnostics.push({
        code: conflict.code,
        severity: "warning",
        message: conflict.message,
        claim_id: claim.id,
        path: conflict.path,
      });
    }

    const sources: SourceDiagnostic[] = normalized.sources.map((source) => ({
      kind: source.kind,
      relation: source.relation,
      path: source.path,
      locator: source.locator,
      status: diagnoseSource(source, repoRoot),
    }));
    for (const source of sources) {
      if (source.status === "missing") {
        claimDiagnostics.push({
          code: "SOURCE_MISSING",
          severity: "blocker",
          message: `${claim.id}: source is missing: ${source.path}`,
          claim_id: claim.id,
          path: source.path,
        });
      } else if (source.status === "changed") {
        claimDiagnostics.push({
          code: "SOURCE_CHANGED",
          severity: "warning",
          message: `${claim.id}: source changed since the lock: ${source.path}`,
          claim_id: claim.id,
          path: source.path,
        });
      } else if (source.status === "ambiguous") {
        claimDiagnostics.push({
          code: "SOURCE_AMBIGUOUS",
          severity: "warning",
          message: `${claim.id}: source has no hash and cannot be verified: ${source.path}`,
          claim_id: claim.id,
          path: source.path,
        });
      }
    }

    const source = aggregateSourceHealth(sources.map((item) => item.status));
    const calibration = diagnoseCalibration(claim, source, repoRoot);
    claimDiagnostics.push(...calibration.diagnostics);

    const lifecycle: LifecycleHealth = supersededBy.has(claim.id)
      ? "superseded"
      : "active";
    const approvalState = approvals?.get(claim.id);
    const approval: ApprovalHealth =
      approvalState?.status === "approved"
        ? "approved"
        : approvalState?.status === "stale"
          ? "stale"
          : "pending";
    if (approval === "pending") {
      claimDiagnostics.push({
        code: "APPROVAL_PENDING",
        severity: approvalRequired ? "warning" : "info",
        message: `${claim.id}: no verifiable approval tag; owner is ${claim.owner}`,
        claim_id: claim.id,
      });
    } else if (approval === "stale") {
      claimDiagnostics.push({
        code: "APPROVAL_STALE",
        severity: approvalRequired ? "warning" : "info",
        message: `${claim.id}: ${approvalState?.reason ?? "approval is stale"}`,
        claim_id: claim.id,
      });
    }

    let summary: DoctorSummary;
    if (lifecycle === "superseded") {
      summary = "superseded";
    } else if (approval === "pending" && approvalRequired) {
      summary = "pending";
    } else if (approval === "stale" && approvalRequired) {
      summary = "needs-review";
    } else if (source === "missing" || calibration.health === "error") {
      summary = "unsupported";
    } else if (
      source === "changed" ||
      source === "ambiguous" ||
      calibration.health === "stale" ||
      calibration.health === "uncalibrated" ||
      normalized.conflicts.length > 0 ||
      cycles.has(claim.id)
    ) {
      summary = "needs-review";
    } else {
      summary = "fresh";
    }

    return {
      claim_id: claim.id,
      severity: claim.severity,
      owner: claim.owner,
      source,
      calibration: calibration.health,
      lifecycle,
      approval,
      ...(approvalState?.tag ? { approval_tag: approvalState.tag } : {}),
      ...(approvalState?.approver ? { approver: approvalState.approver } : {}),
      ...(approvalState?.approved_commit
        ? { approved_commit: approvalState.approved_commit }
        : {}),
      ...(approvalState?.reason
        ? { approval_reason: approvalState.reason }
        : {}),
      summary,
      sources,
      diagnostics: claimDiagnostics,
    };
  });

  const allDiagnostics = [
    ...diagnostics,
    ...reports.flatMap((report) => report.diagnostics),
  ].sort((a, b) =>
    `${a.claim_id ?? ""}\u0000${a.code}\u0000${a.message}`.localeCompare(
      `${b.claim_id ?? ""}\u0000${b.code}\u0000${b.message}`,
    ),
  );

  const count = (summary: DoctorSummary): number =>
    reports.filter((report) => report.summary === summary).length;

  return {
    claims: reports,
    diagnostics: allDiagnostics,
    counts: {
      claims: reports.length,
      fresh: count("fresh"),
      needs_review: count("needs-review"),
      unsupported: count("unsupported"),
      superseded: count("superseded"),
      pending: count("pending"),
      diagnostics: allDiagnostics.length,
    },
  };
}

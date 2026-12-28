import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { isMatch } from "./glob.js";
import type {
  Claim,
  ClaimApproval,
  EvidenceBundle,
  GateReason,
  GateResult,
  Policy,
  Severity,
  Waiver,
} from "../schema/index.js";
import { calibrationCases } from "./calibration.js";
import {
  analyzeCheckCommand,
  claimApprovalRequired,
  claimInputPathsFor,
  claimInputsFor,
} from "./approvals.js";
import { sha256File } from "./hash.js";
import { hashObject } from "./hash.js";
import { checkClaimSources } from "./sources.js";
import {
  activeWaiversAt,
  matchingBudgetWaiver,
  matchingScopeWaiver,
} from "./waivers.js";

const SEVERITY_RANK: Record<Severity, number> = {
  low: 1,
  medium: 2,
  high: 3,
  blocker: 4,
};

export interface GateInput {
  bundle: EvidenceBundle;
  policy: Policy;
  currentClaims: Claim[];
  baseClaims: Claim[] | null;
  head: string;
  baseIsAncestor: boolean;
  currentCatalogHash: string;
  currentChangeHash: string;
  currentWaivers: Waiver[];
  currentWaiversHash: string;
  baseChangeHash: string | null;
  changeFilePath: string;
  taskFileMissingAtBase: boolean;
  protectedPaths: string[];
  repoRoot: string;
  selectedClaims?: string[];
  changedFiles?: string[];
  expectedBase?: string;
  allowTrivialBase?: boolean;
  claimApprovals?: ClaimApproval[];
  allowDirty?: boolean;
  stackBaseIssues?: string[];
  allowMissingServices?: boolean;
}

export function evaluateGate(input: GateInput): GateResult {
  const reasons: GateReason[] = [];
  const required = new Set(input.policy.require.severities);
  const currentById = new Map(
    input.currentClaims.map((claim) => [claim.id, claim]),
  );
  const resultById = new Map(
    input.bundle.claims.map((claim) => [claim.id, claim]),
  );
  const waiverState = activeWaiversAt(
    input.currentWaivers,
    input.currentClaims,
    input.policy,
    Date.now(),
    input.protectedPaths,
  );
  const usedWaivers = new Set<string>();
  const invalidWaiverIds = new Set(
    waiverState.issues
      .map((issue) => issue.waiver_id)
      .filter((id): id is string => typeof id === "string"),
  );

  const bundleWaiversHash = input.bundle.waivers_hash ?? "";
  if (
    bundleWaiversHash !== input.currentWaiversHash &&
    !(bundleWaiversHash === "" && input.currentWaivers.length === 0)
  ) {
    reasons.push({
      code: "STALE_WAIVERS",
      severity: "blocker",
      message:
        "the waiver declaration changed after the bundle was produced; rerun vouch run",
    });
  }
  for (const issue of waiverState.issues) {
    reasons.push({
      code: issue.code,
      severity: "blocker",
      claim_id: issue.claim_id,
      message: issue.message,
    });
  }

  for (const message of input.stackBaseIssues ?? []) {
    reasons.push({
      code: "UNATTESTED_STACK_BASE",
      severity: "blocker",
      message,
    });
  }

  for (const id of input.selectedClaims ?? []) {
    if (!resultById.has(id)) {
      reasons.push({
        code: "MISSING_SELECTED_CLAIM",
        severity: "blocker",
        claim_id: id,
        message: `${id} is selected by the task change file but has no result in the evidence bundle`,
      });
    }
  }

  for (const claim of input.bundle.claims) {
    const catalogClaim = currentById.get(claim.id);
    if (!catalogClaim) {
      reasons.push({
        code: "UNKNOWN_BUNDLE_CLAIM",
        severity: "blocker",
        claim_id: claim.id,
        message: `${claim.id} is present in the bundle but not in the current claim catalog`,
      });
      continue;
    }
    if (
      claim.statement !== catalogClaim.statement ||
      claim.severity !== catalogClaim.severity ||
      claim.owner !== catalogClaim.owner
    ) {
      reasons.push({
        code: "BUNDLE_CLAIM_MISMATCH",
        severity: "blocker",
        claim_id: claim.id,
        message: `${claim.id} evidence does not match the current catalog statement, severity, or owner`,
      });
    }

    const severity = catalogClaim.severity;
    const alwaysRun = catalogClaim.always_run;
    const unavailableLocal =
      !!input.allowMissingServices &&
      (catalogClaim.requires_services?.length ?? 0) > 0 &&
      claim.status === "not_applicable" &&
      claim.code === "SERVICE_UNAVAILABLE";
    if (unavailableLocal) {
      reasons.push({
        code: "SERVICE_UNAVAILABLE",
        severity: "warning",
        claim_id: claim.id,
        message: `${claim.id} could not run locally without ${catalogClaim.requires_services!.join(", ")}; local-only diagnostic, never valid for merge or deploy: ${claim.summary}`,
      });
    }
    const needsPass =
      (required.has(severity) || alwaysRun) && !unavailableLocal;
    if (needsPass && claim.status !== "pass") {
      const waiver =
        claim.status === "fail" ? waiverState.active.get(claim.id) : undefined;
      if (waiver) {
        usedWaivers.add(waiver.id);
        reasons.push({
          code: "CLAIM_WAIVED",
          severity: "warning",
          claim_id: claim.id,
          message: `${claim.id} failed but is waived by ${waiver.approver || "(no approver)"} until ${waiver.expires_at}: ${waiver.reason}`,
        });
      } else {
        reasons.push({
          code: alwaysRun ? "REGRESSION_FAILED" : "BLOCKER_FAILED",
          severity: "blocker",
          claim_id: claim.id,
          message: `${claim.id} is ${claim.status}: ${claim.summary}`,
        });
      }
    }
    if (claim.missing_artifacts.length > 0) {
      reasons.push({
        code: "ARTIFACT_MISSING",
        severity: "blocker",
        claim_id: claim.id,
        message: `${claim.id} declared artifacts that were not produced: ${claim.missing_artifacts.join(", ")}`,
      });
    }
    if (claim.flaky && claim.status === "pass") {
      reasons.push({
        code: "CHECK_FLAKY",
        severity: "warning",
        claim_id: claim.id,
        message: `${claim.id} passed through an explicit N-of-M retry; attempts: ${claim.attempts?.map((attempt) => attempt.status).join(", ") ?? "unknown"}`,
      });
    }

    if (
      severity === "blocker" &&
      input.policy.require.human_owned_blockers &&
      catalogClaim.owner !== "human"
    ) {
      reasons.push({
        code: "HUMAN_OWNED_BLOCKER",
        severity: "blocker",
        claim_id: claim.id,
        message: `${claim.id} is a blocker but is owned by ${catalogClaim.owner}; blockers must be human-owned`,
      });
    }

    if (
      required.has(severity) &&
      input.policy.require.calibration &&
      !unavailableLocal
    ) {
      if (!catalogClaim.calibration) {
        reasons.push({
          code: "UNCALIBRATED_CHECK",
          severity: "blocker",
          claim_id: claim.id,
          message: `${claim.id} has no calibration fixtures; add a good/bad pair`,
        });
      } else if (claim.calibration?.status !== "calibrated") {
        const issue = claim.calibration?.cases.find(
          (item) => item.status === "error" || !item.reason_verified,
        );
        const detail = issue
          ? `; ${issue.name}${issue.code ? ` ${issue.code}` : ""}: ${issue.summary ?? issue.status}`
          : "";
        reasons.push({
          code: "UNCALIBRATED_CHECK",
          severity: "blocker",
          claim_id: claim.id,
          message: `${claim.id} is not calibrated (${claim.calibration?.status ?? "missing"}): good=${claim.calibration?.good ?? "?"}, bad=${claim.calibration?.bad ?? "?"}${detail}`,
        });
      }
    }
  }

  for (const waiver of input.currentWaivers) {
    if (
      !input.policy.waivers.enabled ||
      usedWaivers.has(waiver.id) ||
      invalidWaiverIds.has(waiver.id)
    ) {
      continue;
    }
    reasons.push({
      code: "WAIVER_UNUSED",
      severity: "warning",
      claim_id: waiver.claim_id,
      message: `waiver ${waiver.id} for ${waiver.claim_id} was not applied; the claim did not fail or was not required`,
    });
  }

  const approvalById = new Map(
    (input.claimApprovals ?? []).map((approval) => [
      approval.claim_id,
      approval,
    ]),
  );
  for (const claim of input.currentClaims) {
    if (!claimApprovalRequired(input.policy, claim)) continue;
    const approval = approvalById.get(claim.id);
    if (!approval || approval.status === "proposed") {
      reasons.push({
        code: "CLAIM_NOT_APPROVED",
        severity: "blocker",
        claim_id: claim.id,
        message: `${claim.id} has no valid approval${approval?.reason ? `: ${approval.reason}` : ""}; run \`vouch claims approve --claim ${claim.id}\``,
      });
    } else if (approval.status === "stale") {
      reasons.push({
        code: "CLAIM_APPROVAL_STALE",
        severity: "blocker",
        claim_id: claim.id,
        message: `${claim.id} approval is stale: ${approval.reason ?? "the approved subject changed"}; reapprove the current subject`,
      });
    }
  }

  const usedIds = new Set(input.bundle.claims.map((claim) => claim.id));
  const sourceIssues = checkClaimSources(
    input.currentClaims.filter((claim) => usedIds.has(claim.id)),
    input.repoRoot,
  );
  for (const issue of sourceIssues) {
    reasons.push({
      code: issue.code,
      severity: "blocker",
      claim_id: issue.claim_id,
      message: issue.message,
    });
  }

  for (const claim of input.currentClaims) {
    const result = resultById.get(claim.id);
    if (!claim.calibration || !result?.calibration) continue;
    const cases = new Map(
      result.calibration.cases.map((item) => [item.name, item]),
    );
    for (const item of calibrationCases(claim.calibration)) {
      if (!item.mutant || !("patch" in item.mutant)) continue;
      const patch = resolve(input.repoRoot, item.mutant.patch);
      const currentHash =
        existsSync(patch) && statSync(patch).isFile()
          ? `sha256:${sha256File(patch)}`
          : "";
      const recorded = cases.get(item.name)?.mutant_hash ?? "";
      if (recorded !== currentHash) {
        reasons.push({
          code: "STALE_MUTANT",
          severity: "blocker",
          claim_id: claim.id,
          message: `mutant patch ${item.mutant.patch} is missing or changed after the bundle was produced; rerun vouch run`,
        });
      }
    }
  }

  // Always-run claims are the regression set. An agent cannot deselect them.
  for (const claim of input.currentClaims) {
    if (claim.always_run && !resultById.has(claim.id)) {
      reasons.push({
        code: "MISSING_REQUIRED_CLAIM",
        severity: "blocker",
        claim_id: claim.id,
        message: `${claim.id} is marked always_run but is missing from the evidence bundle`,
      });
    }
  }

  if (input.bundle.scope.violations.length > 0) {
    for (const violation of input.bundle.scope.violations) {
      const waiver = matchingScopeWaiver(
        waiverState.scope,
        violation.path,
        input.bundle.commit,
        input.protectedPaths,
      );
      if (waiver) {
        usedWaivers.add(waiver.id);
        reasons.push({
          code: "SCOPE_WAIVED",
          severity: "warning",
          message: `${violation.path} is outside the allowed scope but waived by ${waiver.approver || "(no approver)"} until ${waiver.expires_at}: ${waiver.reason}`,
        });
        continue;
      }
      const bootstrap =
        violation.path === ".vouch" || violation.path.startsWith(".vouch/");
      reasons.push({
        code: "SCOPE_VIOLATION",
        severity: "blocker",
        message: `${violation.path}: ${violation.reason}${
          bootstrap
            ? " (trust-base bootstrap: this PR introduces the new authority; review and merge it with explicit human approval, then run vouch run on main)"
            : ""
        }`,
      });
    }
  }

  // The trust base must never be inside the PR's allowed scope. Otherwise an
  // agent can widen its own scope or rewrite the checks that judge it.
  for (const pattern of input.bundle.scope.allowed) {
    for (const protectedPath of input.protectedPaths) {
      if (isMatch(protectedPath, pattern)) {
        reasons.push({
          code: "PROTECTED_SCOPE",
          severity: "blocker",
          message: `scope pattern "${pattern}" would allow changes to protected path ${protectedPath}`,
        });
        break;
      }
    }
  }

  const currentPolicyHash = hashObject(input.policy);
  if (input.bundle.claim_inputs) {
    const currentClaims = input.bundle.claims
      .map((claim) => currentById.get(claim.id))
      .filter((claim): claim is Claim => claim !== undefined);
    const currentInputs = claimInputsFor(
      currentClaims,
      input.policy,
      input.repoRoot,
    );
    if (hashObject(currentInputs) !== hashObject(input.bundle.claim_inputs)) {
      reasons.push({
        code: "CHECK_INPUT_CHANGED",
        severity: "blocker",
        message:
          "a check, fixture, or declared source changed after the bundle was produced; rerun vouch run",
      });
    }
  }

  const selected = new Set(input.selectedClaims);
  const isRequiredClaim = (claim: Claim): boolean =>
    (selected.has(claim.id) || claim.always_run) &&
    (required.has(claim.severity) || claim.always_run);
  const claimInputPaths = new Set(
    claimInputPathsFor(
      [...input.currentClaims, ...(input.baseClaims ?? [])].filter(
        isRequiredClaim,
      ),
      input.policy,
      input.repoRoot,
    ),
  );
  const changedClaimInputs = (input.changedFiles ?? []).filter((path) =>
    claimInputPaths.has(path),
  );
  if (changedClaimInputs.length > 0) {
    reasons.push({
      code: "CLAIM_INPUT_CHANGED_AT_BASE",
      severity: "blocker",
      message: `a required claim input changed in this PR: ${changedClaimInputs.slice(0, 5).join(", ")}; update checks, fixtures, or sources in a separate human-approved change`,
    });
  }
  const unresolvedInputs = new Map<string, Claim>();
  for (const claim of [
    ...input.currentClaims,
    ...(input.baseClaims ?? []),
  ].filter(isRequiredClaim)) {
    if ((claim.sources?.length ?? 0) > 0) continue;
    if (!analyzeCheckCommand(input.repoRoot, claim.check).complete) {
      unresolvedInputs.set(claim.id, claim);
    }
  }
  if (unresolvedInputs.size > 0) {
    reasons.push({
      code: "CLAIM_INPUT_ANALYSIS_INCOMPLETE",
      severity: "blocker",
      message: `a required claim check has dynamic dependencies: ${[...unresolvedInputs.keys()].slice(0, 5).join(", ")}; declare sources[] or replace the dynamic command`,
    });
  }
  if (
    input.bundle.policy_hash &&
    input.bundle.policy_hash !== currentPolicyHash
  ) {
    reasons.push({
      code: "POLICY_MISMATCH",
      severity: "blocker",
      message:
        "the policy changed after the bundle was produced; rerun vouch run",
    });
  }

  const budget = input.bundle.budget;
  const policyLimits = input.policy.limits;
  if (
    budget.max_files !== policyLimits.max_files ||
    budget.max_changed_lines !== policyLimits.max_changed_lines
  ) {
    reasons.push({
      code: "POLICY_MISMATCH",
      severity: "blocker",
      message: `bundle records budget limits ${budget.max_files} files / ${budget.max_changed_lines} lines; current policy requires ${policyLimits.max_files} / ${policyLimits.max_changed_lines}`,
    });
  }
  const codeLimit = budgetLimit(
    waiverState.budget,
    "code",
    "code",
    budget,
    policyLimits,
    input.bundle.commit,
    usedWaivers,
    reasons,
  );
  const codeBudgetOk =
    budget.files <= codeLimit.max_files &&
    budget.changed_lines <= codeLimit.max_changed_lines;
  if (!codeBudgetOk) {
    budgetExceededReason(reasons, "code", codeLimit, budget);
  }

  const testLimits = policyLimits.tests;
  let testBudgetOk = true;
  if (testLimits) {
    if (!budget.tests) {
      testBudgetOk = false;
      reasons.push({
        code: "POLICY_MISMATCH",
        severity: "blocker",
        message:
          "current policy defines a test budget but the bundle has no test budget",
      });
    } else {
      if (
        budget.tests.max_files !== testLimits.max_files ||
        budget.tests.max_changed_lines !== testLimits.max_changed_lines
      ) {
        reasons.push({
          code: "POLICY_MISMATCH",
          severity: "blocker",
          message: `bundle records test limits ${budget.tests.max_files} files / ${budget.tests.max_changed_lines} lines; current policy requires ${testLimits.max_files} / ${testLimits.max_changed_lines}`,
        });
      }
      const effective = budgetLimit(
        waiverState.budget,
        "tests",
        "test",
        budget.tests,
        testLimits,
        input.bundle.commit,
        usedWaivers,
        reasons,
      );
      testBudgetOk =
        budget.tests.files <= effective.max_files &&
        budget.tests.changed_lines <= effective.max_changed_lines;
      if (!testBudgetOk) {
        budgetExceededReason(reasons, "test", effective, budget.tests);
      }
    }
  } else if (budget.tests) {
    testBudgetOk = false;
    reasons.push({
      code: "POLICY_MISMATCH",
      severity: "blocker",
      message:
        "bundle records a test budget but the current policy does not define one",
    });
  }

  const docsLimits = policyLimits.docs;
  let docsBudgetOk = true;
  if (docsLimits) {
    if (!budget.docs) {
      docsBudgetOk = false;
      reasons.push({
        code: "POLICY_MISMATCH",
        severity: "blocker",
        message:
          "current policy defines a docs budget but the bundle has no docs budget",
      });
    } else {
      if (
        budget.docs.max_files !== docsLimits.max_files ||
        budget.docs.max_changed_lines !== docsLimits.max_changed_lines
      ) {
        reasons.push({
          code: "POLICY_MISMATCH",
          severity: "blocker",
          message: `bundle records docs limits ${budget.docs.max_files} files / ${budget.docs.max_changed_lines} lines; current policy requires ${docsLimits.max_files} / ${docsLimits.max_changed_lines}`,
        });
      }
      const effective = budgetLimit(
        waiverState.budget,
        "docs",
        "docs",
        budget.docs,
        docsLimits,
        input.bundle.commit,
        usedWaivers,
        reasons,
      );
      docsBudgetOk =
        budget.docs.files <= effective.max_files &&
        budget.docs.changed_lines <= effective.max_changed_lines;
      if (!docsBudgetOk) {
        budgetExceededReason(reasons, "docs", effective, budget.docs);
      }
    }
  } else if (budget.docs) {
    docsBudgetOk = false;
    reasons.push({
      code: "POLICY_MISMATCH",
      severity: "blocker",
      message:
        "bundle records a docs budget but the current policy does not define one",
    });
  }
  const budgetWaiverApplied = waiverState.budget.some(
    (waiver) =>
      usedWaivers.has(waiver.id) &&
      (!waiver.commit || waiver.commit === input.bundle.commit),
  );
  if (
    !budget.ok &&
    codeBudgetOk &&
    testBudgetOk &&
    docsBudgetOk &&
    !budgetWaiverApplied
  ) {
    reasons.push({
      code: "BUDGET_EXCEEDED",
      severity: "blocker",
      message:
        "budget is marked exceeded but the recorded counts are within the current policy; rerun vouch run",
    });
  }

  if (input.bundle.commit !== input.head) {
    reasons.push({
      code: "STALE_EVIDENCE",
      severity: "blocker",
      message: `bundle is bound to ${input.bundle.commit.slice(0, 12)} but HEAD is ${input.head.slice(0, 12)}; rerun vouch run`,
    });
  }

  if (input.expectedBase && input.bundle.base !== input.expectedBase) {
    reasons.push({
      code: "WRONG_BASE",
      severity: "blocker",
      message: `bundle base ${input.bundle.base.slice(0, 12)} does not match the expected base ${input.expectedBase.slice(0, 12)}`,
    });
  }

  if (!input.baseIsAncestor) {
    reasons.push({
      code: "STALE_BASE",
      severity: "blocker",
      message: `bundle base ${input.bundle.base.slice(0, 12)} is not an ancestor of HEAD; rebase and rerun`,
    });
  }

  if (input.bundle.base === input.bundle.commit) {
    reasons.push({
      code: "TRIVIAL_BASE",
      severity: input.allowTrivialBase ? "warning" : "blocker",
      message: input.allowTrivialBase
        ? "bundle base equals the evidence commit; allowed for local self-validation only"
        : "bundle base equals the evidence commit; no diff, scope, or claim diff was evaluated. Use --allow-trivial-base only for local self-validation",
    });
  }

  if (input.bundle.catalog_hash !== input.currentCatalogHash) {
    reasons.push({
      code: "STALE_CATALOG",
      severity: "blocker",
      message:
        "the claim catalog changed after the bundle was produced; rerun vouch run",
    });
  }

  if (input.bundle.change_hash !== input.currentChangeHash) {
    reasons.push({
      code: "STALE_CHANGE_FILE",
      severity: "blocker",
      message:
        "the task declaration changed after the bundle was produced; rerun vouch run",
    });
  }

  const startedAt = Date.parse(input.bundle.started_at);
  const finishedAt = Date.parse(input.bundle.finished_at);
  if (!Number.isFinite(startedAt) || !Number.isFinite(finishedAt)) {
    reasons.push({
      code: "INVALID_TIMESTAMP",
      severity: "blocker",
      message: "bundle started_at or finished_at is not a valid ISO timestamp",
    });
  } else if (finishedAt < startedAt) {
    reasons.push({
      code: "INVALID_TIMESTAMP",
      severity: "blocker",
      message: "bundle finished_at is earlier than started_at",
    });
  } else if (finishedAt > Date.now() + 5 * 60_000) {
    reasons.push({
      code: "INVALID_TIMESTAMP",
      severity: "blocker",
      message: "bundle finished_at is in the future",
    });
  } else {
    const ageHours = (Date.now() - finishedAt) / 3_600_000;
    if (ageHours > input.policy.limits.max_bundle_age_hours) {
      reasons.push({
        code: "STALE_EVIDENCE",
        severity: "blocker",
        message: `bundle is ${ageHours.toFixed(1)}h old; limit is ${input.policy.limits.max_bundle_age_hours}h`,
      });
    }
  }

  if (input.bundle.worktree_dirty) {
    reasons.push({
      code: "DIRTY_WORKTREE",
      severity: input.allowDirty ? "warning" : "blocker",
      message: input.allowDirty
        ? "evidence was produced from a dirty worktree; allowed for local review only, never for merge or deploy"
        : "evidence was produced from a dirty worktree; commit the change and rerun before merging",
    });
  }

  if (input.baseClaims === null) {
    reasons.push({
      code: "BASE_CATALOG_MISSING",
      severity: "warning",
      message:
        "no claim catalog found at the base commit; claim diff skipped for this run",
    });
  } else {
    reasons.push(
      ...diffCatalogs(input.baseClaims, input.currentClaims, input.policy),
    );
  }

  if (
    input.taskFileMissingAtBase &&
    !input.policy.claim_changes.allow_change_file
  ) {
    reasons.push({
      code: "TASK_FILE_MISSING_AT_BASE",
      severity: "blocker",
      message: `the task change file ${input.changeFilePath} did not exist at the base commit; add it in a separate human-approved commit before the task PR`,
    });
  }
  if (
    input.baseChangeHash !== null &&
    input.baseChangeHash !== input.currentChangeHash &&
    !input.policy.claim_changes.allow_change_file
  ) {
    reasons.push({
      code: "CHANGE_FILE_CHANGED",
      severity: "blocker",
      message: `the human-owned ${input.changeFilePath} changed; task scope and claim selection must be approved separately`,
    });
  }

  return {
    verdict: reasons.some((reason) => reason.severity === "blocker")
      ? "fail"
      : "pass",
    reasons,
    checked_at: new Date().toISOString(),
    bundle_id: input.bundle.bundle_id,
    approvals: input.claimApprovals ?? [],
  };
}

interface EffectiveBudgetLimit {
  max_files: number;
  max_changed_lines: number;
  waiver?: Waiver;
}

function budgetLimit(
  waivers: Waiver[],
  category: "code" | "tests" | "docs",
  label: string,
  recorded: { files: number; changed_lines: number },
  policy: { max_files: number; max_changed_lines: number },
  commit: string,
  usedWaivers: Set<string>,
  reasons: GateReason[],
): EffectiveBudgetLimit {
  const waiver = matchingBudgetWaiver(waivers, category, commit);
  if (!waiver) return policy;
  const effective = {
    max_files: Math.max(policy.max_files, waiver.max_files ?? policy.max_files),
    max_changed_lines: Math.max(
      policy.max_changed_lines,
      waiver.max_changed_lines ?? policy.max_changed_lines,
    ),
    waiver,
  };
  if (
    effective.max_files > policy.max_files ||
    effective.max_changed_lines > policy.max_changed_lines
  ) {
    usedWaivers.add(waiver.id);
    reasons.push({
      code: "BUDGET_WAIVED",
      severity: "warning",
      message: `${label} change has ${recorded.files} files and ${recorded.changed_lines} changed lines; limits are ${effective.max_files} files and ${effective.max_changed_lines} lines, waived by ${waiver.approver || "(no approver)"} until ${waiver.expires_at}: ${waiver.reason}`,
    });
  }
  return effective;
}

function budgetExceededReason(
  reasons: GateReason[],
  label: string,
  effective: EffectiveBudgetLimit,
  recorded: { files: number; changed_lines: number },
): void {
  reasons.push({
    code:
      label === "test"
        ? "TEST_BUDGET_EXCEEDED"
        : label === "docs"
          ? "DOCS_BUDGET_EXCEEDED"
          : "BUDGET_EXCEEDED",
    severity: "blocker",
    message: `${label} change has ${recorded.files} files and ${recorded.changed_lines} changed lines; limits are ${effective.max_files} files and ${effective.max_changed_lines} lines`,
  });
}

function diffCatalogs(
  baseClaims: Claim[],
  currentClaims: Claim[],
  policy: Policy,
): GateReason[] {
  const reasons: GateReason[] = [];
  const currentById = new Map(currentClaims.map((claim) => [claim.id, claim]));

  for (const base of baseClaims) {
    const current = currentById.get(base.id);
    if (!current) {
      if (!policy.claim_changes.allow_remove) {
        reasons.push({
          code: "CLAIM_REMOVED",
          severity: "blocker",
          claim_id: base.id,
          message: `${base.id} existed at the base commit and was removed; set claim_changes.allow_remove only with an explicit waiver`,
        });
      }
      continue;
    }

    if (
      SEVERITY_RANK[current.severity] < SEVERITY_RANK[base.severity] &&
      !policy.claim_changes.allow_downgrade
    ) {
      reasons.push({
        code: "CLAIM_DOWNGRADED",
        severity: "blocker",
        claim_id: base.id,
        message: `${base.id} severity changed from ${base.severity} to ${current.severity}`,
      });
    }

    if (current.statement !== base.statement) {
      reasons.push({
        code: "CLAIM_CHANGED",
        severity: "blocker",
        claim_id: base.id,
        message: `${base.id} statement changed; the theorem changed and needs human review`,
      });
    }

    if (current.check !== base.check && base.severity === "blocker") {
      reasons.push({
        code: "CHECK_CHANGED",
        severity: "blocker",
        claim_id: base.id,
        message: `${base.id} blocker check command changed; checks must be reviewed like code`,
      });
    }

    if (base.calibration && !current.calibration) {
      reasons.push({
        code: "CALIBRATION_REMOVED",
        severity: "blocker",
        claim_id: base.id,
        message: `${base.id} lost its calibration fixtures`,
      });
    }
  }

  return reasons;
}

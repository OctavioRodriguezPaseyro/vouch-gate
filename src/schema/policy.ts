import type { Severity } from "./claims.js";
import {
  ClaimApprovalModeSchema,
  type ClaimApprovalMode,
} from "./approvals.js";
import {
  defineSchema,
  expectArray,
  expectBoolean,
  expectEnum,
  expectLiteral,
  expectNumber,
  expectRecord,
  expectString,
  INVALID,
  optionalField,
  optionalValue,
  parserFor,
  rejectUnknownKeys,
  withDefault,
  type Parser,
} from "./validate.js";

const SEVERITIES = ["blocker", "high", "medium", "low"] as const;

const parseSeverity: Parser<Severity> = (value, path, context) =>
  expectEnum(value, path, context, SEVERITIES);

const parseSeverityArray: Parser<Severity[]> = (value, path, context) =>
  expectArray(value, path, context, parseSeverity);

const parseNonEmptyString: Parser<string> = (value, path, context) =>
  expectString(value, path, context, { min: 1 });

const parseStringArray: Parser<string[]> = (value, path, context) =>
  expectArray(value, path, context, parseNonEmptyString);

export interface PolicyTestLimits {
  include: string[];
  max_files: number;
  max_changed_lines: number;
}

const parseTestLimits: Parser<PolicyTestLimits> = (value, path, context) => {
  const record = expectRecord(value, path, context);
  if (record === INVALID) return INVALID;
  rejectUnknownKeys(
    record,
    ["include", "max_files", "max_changed_lines"],
    path,
    context,
  );

  const include = expectArray(
    record.include,
    [...path, "include"],
    context,
    parseNonEmptyString,
    {
      min: 1,
      minMessage: "tests.include must contain at least one glob",
    },
  );
  const maxFiles = parsePositiveInteger(
    record.max_files,
    [...path, "max_files"],
    context,
  );
  const maxChangedLines = parsePositiveInteger(
    record.max_changed_lines,
    [...path, "max_changed_lines"],
    context,
  );

  if (
    include === INVALID ||
    maxFiles === INVALID ||
    maxChangedLines === INVALID
  ) {
    return INVALID;
  }
  return {
    include,
    max_files: maxFiles,
    max_changed_lines: maxChangedLines,
  };
};

export interface PolicyRequire {
  severities: Severity[];
  human_owned_blockers: boolean;
  calibration: boolean;
  claim_approval?: ClaimApprovalMode;
}

export interface PolicyApprovals {
  verify_command?: string;
  allowed_signers?: string[];
  repository_id?: string;
  subject_paths?: string[];
}

export type PolicyDocsLimits = PolicyTestLimits;

export interface PolicyLimits {
  max_files: number;
  max_changed_lines: number;
  max_bundle_age_hours: number;
  exclude: string[];
  tests?: PolicyTestLimits;
  docs?: PolicyDocsLimits;
}

export interface PolicyTaskLimits {
  max_scope_patterns: number;
  max_claims: number;
  max_tasks?: number;
}

export interface PolicyClaimChanges {
  allow_remove: boolean;
  allow_downgrade: boolean;
  allow_change_file: boolean;
  require_label?: string;
}

export interface PolicyWaivers {
  enabled: boolean;
  max_days: number;
  require_approver: boolean;
}

export interface Policy {
  version: 1;
  require: PolicyRequire;
  limits: PolicyLimits;
  claim_changes: PolicyClaimChanges;
  waivers: PolicyWaivers;
  approvals?: PolicyApprovals;
  protected_paths?: string[];
  integration_branches?: string[];
  task_limits?: PolicyTaskLimits;
}

export const PolicySchema = defineSchema<Policy>((value, path, context) => {
  const record = expectRecord(value, path, context);
  if (record === INVALID) return INVALID;
  rejectUnknownKeys(
    record,
    [
      "version",
      "require",
      "limits",
      "claim_changes",
      "waivers",
      "approvals",
      "protected_paths",
      "integration_branches",
      "task_limits",
    ],
    path,
    context,
  );

  const version = expectLiteral(
    record.version,
    [...path, "version"],
    context,
    1,
  );

  const requireRecord = withDefault<Record<string, unknown>>(
    record.require,
    [...path, "require"],
    context,
    expectRecord,
    () => ({}),
  );
  let requireSection: PolicyRequire | typeof INVALID = INVALID;
  if (requireRecord !== INVALID) {
    rejectUnknownKeys(
      requireRecord,
      ["severities", "human_owned_blockers", "calibration", "claim_approval"],
      [...path, "require"],
      context,
    );
    const severities = withDefault(
      requireRecord.severities,
      [...path, "require", "severities"],
      context,
      parseSeverityArray,
      () => ["blocker"] as Severity[],
    );
    const humanOwned = withDefault(
      requireRecord.human_owned_blockers,
      [...path, "require", "human_owned_blockers"],
      context,
      expectBoolean,
      true,
    );
    const calibration = withDefault(
      requireRecord.calibration,
      [...path, "require", "calibration"],
      context,
      expectBoolean,
      true,
    );
    const claimApproval = withDefault(
      requireRecord.claim_approval,
      [...path, "require", "claim_approval"],
      context,
      parserFor(ClaimApprovalModeSchema),
      "off" as ClaimApprovalMode,
    );
    if (
      severities !== INVALID &&
      humanOwned !== INVALID &&
      calibration !== INVALID &&
      claimApproval !== INVALID
    ) {
      requireSection = {
        severities,
        human_owned_blockers: humanOwned,
        calibration,
        claim_approval: claimApproval,
      };
    }
  }

  const limitsRecord = withDefault<Record<string, unknown>>(
    record.limits,
    [...path, "limits"],
    context,
    expectRecord,
    () => ({}),
  );
  let limitsSection: PolicyLimits | typeof INVALID = INVALID;
  if (limitsRecord !== INVALID) {
    rejectUnknownKeys(
      limitsRecord,
      [
        "max_files",
        "max_changed_lines",
        "max_bundle_age_hours",
        "exclude",
        "tests",
        "docs",
      ],
      [...path, "limits"],
      context,
    );
    const maxFiles = withDefault(
      limitsRecord.max_files,
      [...path, "limits", "max_files"],
      context,
      parsePositiveInteger,
      20,
    );
    const maxChangedLines = withDefault(
      limitsRecord.max_changed_lines,
      [...path, "limits", "max_changed_lines"],
      context,
      parsePositiveInteger,
      600,
    );
    const maxBundleAge = withDefault(
      limitsRecord.max_bundle_age_hours,
      [...path, "limits", "max_bundle_age_hours"],
      context,
      parsePositiveInteger,
      24,
    );
    const exclude = withDefault(
      limitsRecord.exclude,
      [...path, "limits", "exclude"],
      context,
      parseStringArray,
      () => [],
    );
    const tests = optionalValue(
      limitsRecord.tests,
      [...path, "limits", "tests"],
      context,
      parseTestLimits,
    );
    const docs = optionalValue(
      limitsRecord.docs,
      [...path, "limits", "docs"],
      context,
      parseTestLimits,
    );
    if (
      maxFiles !== INVALID &&
      maxChangedLines !== INVALID &&
      maxBundleAge !== INVALID &&
      exclude !== INVALID &&
      tests !== INVALID &&
      docs !== INVALID
    ) {
      limitsSection = {
        max_files: maxFiles,
        max_changed_lines: maxChangedLines,
        max_bundle_age_hours: maxBundleAge,
        exclude,
        ...optionalField("tests", tests),
        ...optionalField("docs", docs),
      };
    }
  }

  const claimChangesRecord = withDefault<Record<string, unknown>>(
    record.claim_changes,
    [...path, "claim_changes"],
    context,
    expectRecord,
    () => ({}),
  );
  let claimChangesSection: PolicyClaimChanges | typeof INVALID = INVALID;
  if (claimChangesRecord !== INVALID) {
    rejectUnknownKeys(
      claimChangesRecord,
      [
        "allow_remove",
        "allow_downgrade",
        "allow_change_file",
        "require_label",
      ],
      [...path, "claim_changes"],
      context,
    );
    const allowRemove = withDefault(
      claimChangesRecord.allow_remove,
      [...path, "claim_changes", "allow_remove"],
      context,
      expectBoolean,
      false,
    );
    const allowDowngrade = withDefault(
      claimChangesRecord.allow_downgrade,
      [...path, "claim_changes", "allow_downgrade"],
      context,
      expectBoolean,
      false,
    );
    const allowChangeFile = withDefault(
      claimChangesRecord.allow_change_file,
      [...path, "claim_changes", "allow_change_file"],
      context,
      expectBoolean,
      false,
    );
    const requireLabel = optionalValue(
      claimChangesRecord.require_label,
      [...path, "claim_changes", "require_label"],
      context,
      (entry, entryPath, entryContext) =>
        expectString(entry, entryPath, entryContext, { min: 1 }),
    );
    if (
      allowRemove !== INVALID &&
      allowDowngrade !== INVALID &&
      allowChangeFile !== INVALID &&
      requireLabel !== INVALID
    ) {
      claimChangesSection = {
        allow_remove: allowRemove,
        allow_downgrade: allowDowngrade,
        allow_change_file: allowChangeFile,
        ...optionalField("require_label", requireLabel),
      };
    }
  }

  const waiversRecord = withDefault<Record<string, unknown>>(
    record.waivers,
    [...path, "waivers"],
    context,
    expectRecord,
    () => ({}),
  );
  let waiversSection: PolicyWaivers | typeof INVALID = INVALID;
  if (waiversRecord !== INVALID) {
    rejectUnknownKeys(
      waiversRecord,
      ["enabled", "max_days", "require_approver"],
      [...path, "waivers"],
      context,
    );
    const enabled = withDefault(
      waiversRecord.enabled,
      [...path, "waivers", "enabled"],
      context,
      expectBoolean,
      true,
    );
    const maxDays = withDefault(
      waiversRecord.max_days,
      [...path, "waivers", "max_days"],
      context,
      parsePositiveInteger,
      7,
    );
    const requireApprover = withDefault(
      waiversRecord.require_approver,
      [...path, "waivers", "require_approver"],
      context,
      expectBoolean,
      true,
    );
    if (enabled !== INVALID && maxDays !== INVALID && requireApprover !== INVALID) {
      waiversSection = {
        enabled,
        max_days: maxDays,
        require_approver: requireApprover,
      };
    }
  }

  const approvalsRecord = withDefault<Record<string, unknown>>(
    record.approvals,
    [...path, "approvals"],
    context,
    expectRecord,
    () => ({}),
  );
  let approvalsSection: PolicyApprovals | typeof INVALID = INVALID;
  if (approvalsRecord !== INVALID) {
    rejectUnknownKeys(
      approvalsRecord,
      [
        "verify_command",
        "allowed_signers",
        "repository_id",
        "subject_paths",
      ],
      [...path, "approvals"],
      context,
    );
    const verifyCommand = optionalValue(
      approvalsRecord.verify_command,
      [...path, "approvals", "verify_command"],
      context,
      (entry, entryPath, entryContext) =>
        expectString(entry, entryPath, entryContext, { min: 1 }),
    );
    const allowedSigners = optionalValue(
      approvalsRecord.allowed_signers,
      [...path, "approvals", "allowed_signers"],
      context,
      (entry, entryPath, entryContext) =>
        expectArray(entry, entryPath, entryContext, parseNonEmptyString),
    );
    const repositoryId = optionalValue(
      approvalsRecord.repository_id,
      [...path, "approvals", "repository_id"],
      context,
      (entry, entryPath, entryContext) =>
        expectString(entry, entryPath, entryContext, { min: 1 }),
    );
    const subjectPaths = optionalValue(
      approvalsRecord.subject_paths,
      [...path, "approvals", "subject_paths"],
      context,
      (entry, entryPath, entryContext) =>
        expectArray(entry, entryPath, entryContext, parseNonEmptyString),
    );
    if (
      verifyCommand !== INVALID &&
      allowedSigners !== INVALID &&
      repositoryId !== INVALID &&
      subjectPaths !== INVALID
    ) {
      approvalsSection = {
        ...optionalField("verify_command", verifyCommand),
        ...optionalField("allowed_signers", allowedSigners),
        ...optionalField("repository_id", repositoryId),
        ...optionalField("subject_paths", subjectPaths),
      };
    }
  }

  const protectedPaths = optionalValue(
    record.protected_paths,
    [...path, "protected_paths"],
    context,
    parseStringArray,
  );

  const integrationBranches = optionalValue(
    record.integration_branches,
    [...path, "integration_branches"],
    context,
    (entry, entryPath, entryContext) =>
      expectArray(entry, entryPath, entryContext, parseNonEmptyString),
  );

  const taskLimits = optionalValue(
    record.task_limits,
    [...path, "task_limits"],
    context,
    (value, taskPath, taskContext) => {
      const taskRecord = expectRecord(value, taskPath, taskContext);
      if (taskRecord === INVALID) return INVALID;
      rejectUnknownKeys(
        taskRecord,
        ["max_scope_patterns", "max_claims", "max_tasks"],
        taskPath,
        taskContext,
      );
      const maxScopePatterns = parsePositiveInteger(
        taskRecord.max_scope_patterns,
        [...taskPath, "max_scope_patterns"],
        taskContext,
      );
      const maxClaims = parsePositiveInteger(
        taskRecord.max_claims,
        [...taskPath, "max_claims"],
        taskContext,
      );
      const maxTasks = optionalValue(
        taskRecord.max_tasks,
        [...taskPath, "max_tasks"],
        taskContext,
        parsePositiveInteger,
      );
      if (
        maxScopePatterns === INVALID ||
        maxClaims === INVALID ||
        maxTasks === INVALID
      ) {
        return INVALID;
      }
      return {
        max_scope_patterns: maxScopePatterns,
        max_claims: maxClaims,
        ...optionalField("max_tasks", maxTasks),
      };
    },
  );

  if (
    version === INVALID ||
    requireSection === INVALID ||
    limitsSection === INVALID ||
    claimChangesSection === INVALID ||
    waiversSection === INVALID ||
    approvalsSection === INVALID ||
    protectedPaths === INVALID ||
    integrationBranches === INVALID ||
    taskLimits === INVALID
  ) {
    return INVALID;
  }

  return {
    version,
    require: requireSection,
    limits: limitsSection,
    claim_changes: claimChangesSection,
    waivers: waiversSection,
    approvals: approvalsSection,
    ...optionalField("protected_paths", protectedPaths),
    ...optionalField("integration_branches", integrationBranches),
    ...optionalField("task_limits", taskLimits),
  };
});

const parsePositiveInteger: Parser<number> = (value, path, context) =>
  expectNumber(value, path, context, { integer: true, min: 1 });

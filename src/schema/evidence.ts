import {
  ClaimOwnerSchema,
  ClaimSourceSchema,
  SeveritySchema,
  type ClaimOwner,
  type ClaimSource,
  type Severity,
} from "./claims.js";
import {
  ClaimApprovalSchema,
  type ClaimApproval,
} from "./approvals.js";
import {
  defineSchema,
  expectArray,
  expectBoolean,
  expectEnum,
  expectLiteral,
  expectNumber,
  expectRecord,
  expectRecordOf,
  expectString,
  INVALID,
  rejectUnknownKeys,
  optionalField,
  optionalValue,
  parserFor,
  parseWithSchema,
  withDefault,
  type Context,
  type Parser,
  type Path,
} from "./validate.js";
import {
  EvidenceWaiverSchema,
  type EvidenceWaiver,
} from "./waivers.js";

export type CheckStatus = "pass" | "fail" | "error" | "not_applicable";
export type CalibrationStatus =
  | "calibrated"
  | "uncalibrated"
  | "unverified"
  | "skipped"
  | "error";

const CHECK_STATUSES = ["pass", "fail", "error", "not_applicable"] as const;
const CALIBRATION_STATUSES = [
  "calibrated",
  "uncalibrated",
  "unverified",
  "skipped",
  "error",
] as const;
const CALIBRATION_CASE_KINDS = ["fixture", "mutant"] as const;

export const CheckStatusSchema = defineSchema<CheckStatus>(
  (value, path, context) =>
    expectEnum(value, path, context, CHECK_STATUSES),
);

export const CalibrationStatusSchema = defineSchema<CalibrationStatus>(
  (value, path, context) =>
    expectEnum(value, path, context, CALIBRATION_STATUSES),
);

export interface CheckAttempt {
  status: CheckStatus;
  code?: string;
  summary: string;
  duration_ms: number;
}

export const CheckAttemptSchema = defineSchema<CheckAttempt>(
  (value, path, context) => {
    const record = expectRecord(value, path, context);
    if (record === INVALID) return INVALID;
    const status = parserFor(CheckStatusSchema)(
      record.status,
      [...path, "status"],
      context,
    );
    const code = optionalValue(
      record.code,
      [...path, "code"],
      context,
      (entry, entryPath, entryContext) =>
        expectString(entry, entryPath, entryContext),
    );
    const summary = expectString(record.summary, [...path, "summary"], context);
    const duration = expectNumber(
      record.duration_ms,
      [...path, "duration_ms"],
      context,
      { integer: true, min: 0 },
    );
    if (
      status === INVALID ||
      code === INVALID ||
      summary === INVALID ||
      duration === INVALID
    ) {
      return INVALID;
    }
    return {
      status,
      ...optionalField("code", code),
      summary,
      duration_ms: duration,
    };
  },
);

export interface EvidenceArtifact {
  path: string;
  sha256: string;
  bytes: number;
}

export const EvidenceArtifactSchema = defineSchema<EvidenceArtifact>(
  (value, path, context) => {
    const record = expectRecord(value, path, context);
    if (record === INVALID) return INVALID;
    rejectUnknownKeys(record, ["path", "sha256", "bytes"], path, context);

    const artifactPath = expectString(
      record.path,
      [...path, "path"],
      context,
    );
    const sha256 = expectString(record.sha256, [...path, "sha256"], context);
    const bytes = expectNumber(record.bytes, [...path, "bytes"], context, {
      integer: true,
      min: 0,
    });

    if (
      artifactPath === INVALID ||
      sha256 === INVALID ||
      bytes === INVALID
    ) {
      return INVALID;
    }
    return { path: artifactPath, sha256, bytes };
  },
);

export type CalibrationCaseKind = "fixture" | "mutant";

export interface CalibrationCaseResult {
  name: string;
  path: string;
  kind?: CalibrationCaseKind;
  mutant?: string;
  mutant_hash?: string;
  status: CheckStatus;
  code?: string;
  expected_code?: string;
  reason_verified: boolean;
  summary?: string;
}

export const CalibrationCaseResultSchema =
  defineSchema<CalibrationCaseResult>((value, path, context) => {
    const record = expectRecord(value, path, context);
    if (record === INVALID) return INVALID;
    rejectUnknownKeys(record, ["name", "path", "kind", "mutant", "mutant_hash", "status", "code", "expected_code", "reason_verified", "summary"], path, context);

    const name = expectString(record.name, [...path, "name"], context);
    const casePath = expectString(record.path, [...path, "path"], context);
    const kind = optionalValue(
      record.kind,
      [...path, "kind"],
      context,
      (entry, entryPath, entryContext) =>
        expectEnum(entry, entryPath, entryContext, CALIBRATION_CASE_KINDS),
    );
    const mutant = optionalValue(
      record.mutant,
      [...path, "mutant"],
      context,
      (entry, entryPath, entryContext) =>
        expectString(entry, entryPath, entryContext),
    );
    const mutantHash = optionalValue(
      record.mutant_hash,
      [...path, "mutant_hash"],
      context,
      (entry, entryPath, entryContext) =>
        expectString(entry, entryPath, entryContext, {
          pattern: /^sha256:[a-f0-9]{64}$/,
          patternMessage: "mutant_hash must be sha256:<hex>",
        }),
    );
    const status = parserFor(CheckStatusSchema)(
      record.status,
      [...path, "status"],
      context,
    );
    const code = optionalValue(
      record.code,
      [...path, "code"],
      context,
      (entry, entryPath, entryContext) =>
        expectString(entry, entryPath, entryContext),
    );
    const expectedCode = optionalValue(
      record.expected_code,
      [...path, "expected_code"],
      context,
      (entry, entryPath, entryContext) =>
        expectString(entry, entryPath, entryContext),
    );
    const reasonVerified = withDefault(
      record.reason_verified,
      [...path, "reason_verified"],
      context,
      expectBoolean,
      false,
    );
    const summary = optionalValue(
      record.summary,
      [...path, "summary"],
      context,
      (entry, entryPath, entryContext) =>
        expectString(entry, entryPath, entryContext),
    );

    if (
      name === INVALID ||
      casePath === INVALID ||
      kind === INVALID ||
      mutant === INVALID ||
      mutantHash === INVALID ||
      status === INVALID ||
      code === INVALID ||
      expectedCode === INVALID ||
      reasonVerified === INVALID ||
      summary === INVALID
    ) {
      return INVALID;
    }

    return {
      name,
      path: casePath,
      ...optionalField("kind", kind),
      ...optionalField("mutant", mutant),
      ...optionalField("mutant_hash", mutantHash),
      status,
      ...optionalField("code", code),
      ...optionalField("expected_code", expectedCode),
      reason_verified: reasonVerified,
      ...optionalField("summary", summary),
    };
  });

export interface CalibrationResult {
  good: CheckStatus;
  bad: CheckStatus;
  status: CalibrationStatus;
  cases: CalibrationCaseResult[];
  good_summary?: string;
  bad_summary?: string;
}

export const CalibrationResultSchema = defineSchema<CalibrationResult>(
  (value, path, context) => {
    const record = expectRecord(value, path, context);
    if (record === INVALID) return INVALID;
    rejectUnknownKeys(record, ["good", "bad", "status", "cases", "good_summary", "bad_summary"], path, context);

    const good = parserFor(CheckStatusSchema)(
      record.good,
      [...path, "good"],
      context,
    );
    const bad = parserFor(CheckStatusSchema)(
      record.bad,
      [...path, "bad"],
      context,
    );
    const status = parserFor(CalibrationStatusSchema)(
      record.status,
      [...path, "status"],
      context,
    );
    const cases = withDefault(
      record.cases,
      [...path, "cases"],
      context,
      (entry, entryPath, entryContext) =>
        expectArray(
          entry,
          entryPath,
          entryContext,
          parserFor(CalibrationCaseResultSchema),
        ),
      () => [],
    );
    const goodSummary = optionalValue(
      record.good_summary,
      [...path, "good_summary"],
      context,
      (entry, entryPath, entryContext) =>
        expectString(entry, entryPath, entryContext),
    );
    const badSummary = optionalValue(
      record.bad_summary,
      [...path, "bad_summary"],
      context,
      (entry, entryPath, entryContext) =>
        expectString(entry, entryPath, entryContext),
    );

    if (
      good === INVALID ||
      bad === INVALID ||
      status === INVALID ||
      cases === INVALID ||
      goodSummary === INVALID ||
      badSummary === INVALID
    ) {
      return INVALID;
    }

    return {
      good,
      bad,
      status,
      cases,
      ...optionalField("good_summary", goodSummary),
      ...optionalField("bad_summary", badSummary),
    };
  },
);

export interface EvidenceClaim {
  id: string;
  statement: string;
  severity: Severity;
  owner: ClaimOwner;
  status: CheckStatus;
  code?: string;
  summary: string;
  details?: unknown;
  metrics?: Record<string, number>;
  failing?: string[];
  attempts?: CheckAttempt[];
  flaky?: boolean;
  duration_ms: number;
  artifacts: EvidenceArtifact[];
  missing_artifacts: string[];
  calibration?: CalibrationResult;
  source?: ClaimSource;
  statement_source?: ClaimSource;
}

const parseNumberRecord: Parser<Record<string, number>> = (
  value,
  path,
  context,
) =>
  expectRecordOf(value, path, context, (entry, entryPath, entryContext) =>
    expectNumber(entry, entryPath, entryContext),
  );

const parseStringArray: Parser<string[]> = (value, path, context) =>
  expectArray(value, path, context, (entry, entryPath, entryContext) =>
    expectString(entry, entryPath, entryContext),
  );

export const EvidenceClaimSchema = defineSchema<EvidenceClaim>(
  (value, path, context) => {
    const record = expectRecord(value, path, context);
    if (record === INVALID) return INVALID;
    rejectUnknownKeys(record, ["id", "statement", "severity", "owner", "status", "code", "summary", "details", "metrics", "failing", "attempts", "flaky", "duration_ms", "artifacts", "missing_artifacts", "calibration", "source", "statement_source"], path, context);

    const id = expectString(record.id, [...path, "id"], context);
    const statement = expectString(
      record.statement,
      [...path, "statement"],
      context,
    );
    const severity = parserFor(SeveritySchema)(
      record.severity,
      [...path, "severity"],
      context,
    );
    const owner = parserFor(ClaimOwnerSchema)(
      record.owner,
      [...path, "owner"],
      context,
    );
    const status = parserFor(CheckStatusSchema)(
      record.status,
      [...path, "status"],
      context,
    );
    const code = optionalValue(
      record.code,
      [...path, "code"],
      context,
      (entry, entryPath, entryContext) =>
        expectString(entry, entryPath, entryContext),
    );
    const summary = expectString(record.summary, [...path, "summary"], context);
    const details = record.details;
    const metrics = optionalValue(
      record.metrics,
      [...path, "metrics"],
      context,
      parseNumberRecord,
    );
    const failing = optionalValue(
      record.failing,
      [...path, "failing"],
      context,
      parseStringArray,
    );
    const attempts = optionalValue(
      record.attempts,
      [...path, "attempts"],
      context,
      (entry, entryPath, entryContext) =>
        expectArray(
          entry,
          entryPath,
          entryContext,
          parserFor(CheckAttemptSchema),
        ),
    );
    const flaky = optionalValue(
      record.flaky,
      [...path, "flaky"],
      context,
      expectBoolean,
    );
    const duration = expectNumber(
      record.duration_ms,
      [...path, "duration_ms"],
      context,
      { integer: true, min: 0 },
    );
    const artifacts = withDefault(
      record.artifacts,
      [...path, "artifacts"],
      context,
      (entry, entryPath, entryContext) =>
        expectArray(
          entry,
          entryPath,
          entryContext,
          parserFor(EvidenceArtifactSchema),
        ),
      () => [],
    );
    const missingArtifacts = withDefault(
      record.missing_artifacts,
      [...path, "missing_artifacts"],
      context,
      parseStringArray,
      () => [],
    );
    const calibration = optionalValue(
      record.calibration,
      [...path, "calibration"],
      context,
      parserFor(CalibrationResultSchema),
    );
    const source = optionalValue(
      record.source,
      [...path, "source"],
      context,
      parserFor(ClaimSourceSchema),
    );
    const statementSource = optionalValue(
      record.statement_source,
      [...path, "statement_source"],
      context,
      parserFor(ClaimSourceSchema),
    );

    if (
      id === INVALID ||
      statement === INVALID ||
      severity === INVALID ||
      owner === INVALID ||
      status === INVALID ||
      code === INVALID ||
      summary === INVALID ||
      metrics === INVALID ||
      failing === INVALID ||
      attempts === INVALID ||
      flaky === INVALID ||
      duration === INVALID ||
      artifacts === INVALID ||
      missingArtifacts === INVALID ||
      calibration === INVALID ||
      source === INVALID ||
      statementSource === INVALID
    ) {
      return INVALID;
    }

    return {
      id,
      statement,
      severity,
      owner,
      status,
      ...optionalField("code", code),
      summary,
      ...optionalField("details", details),
      ...optionalField("metrics", metrics),
      ...optionalField("failing", failing),
      ...optionalField("attempts", attempts),
      ...optionalField("flaky", flaky),
      duration_ms: duration,
      artifacts,
      missing_artifacts: missingArtifacts,
      ...optionalField("calibration", calibration),
      ...optionalField("source", source),
      ...optionalField("statement_source", statementSource),
    };
  },
);

export interface ScopeResult {
  allowed: string[];
  actual: string[];
  violations: Array<{ path: string; reason: string }>;
}

export const ScopeResultSchema = defineSchema<ScopeResult>(
  (value, path, context) => {
    const record = expectRecord(value, path, context);
    if (record === INVALID) return INVALID;
    rejectUnknownKeys(record, ["allowed", "actual", "violations"], path, context);

    const allowed = expectArray(
      record.allowed,
      [...path, "allowed"],
      context,
      (entry, entryPath, entryContext) =>
        expectString(entry, entryPath, entryContext),
    );
    const actual = expectArray(
      record.actual,
      [...path, "actual"],
      context,
      (entry, entryPath, entryContext) =>
        expectString(entry, entryPath, entryContext),
    );
    const violations = expectArray(
      record.violations,
      [...path, "violations"],
      context,
      (entry, entryPath, entryContext) => {
        const violation = expectRecord(entry, entryPath, entryContext);
        if (violation === INVALID) return INVALID;
        const violationPath = expectString(
          violation.path,
          [...entryPath, "path"],
          entryContext,
        );
        const reason = expectString(
          violation.reason,
          [...entryPath, "reason"],
          entryContext,
        );
        if (violationPath === INVALID || reason === INVALID) return INVALID;
        return { path: violationPath, reason };
      },
    );

    if (
      allowed === INVALID ||
      actual === INVALID ||
      violations === INVALID
    ) {
      return INVALID;
    }
    return { allowed, actual, violations };
  },
);

export interface TestBudgetResult {
  max_files: number;
  files: number;
  max_changed_lines: number;
  changed_lines: number;
  ok: boolean;
}

export type DocsBudgetResult = TestBudgetResult;

export interface BudgetResult {
  max_files: number;
  files: number;
  max_changed_lines: number;
  changed_lines: number;
  tests?: TestBudgetResult;
  docs?: DocsBudgetResult;
  excluded_files?: number;
  excluded_lines?: number;
  ok: boolean;
}

const parsePositiveInteger: Parser<number> = (value, path, context) =>
  expectNumber(value, path, context, { integer: true, min: 1 });

const parseNonNegativeInteger: Parser<number> = (value, path, context) =>
  expectNumber(value, path, context, { integer: true, min: 0 });

const TestBudgetResultSchema = defineSchema<TestBudgetResult>(
  (value, path, context) => {
    const record = expectRecord(value, path, context);
    if (record === INVALID) return INVALID;
    rejectUnknownKeys(record, ["max_files", "files", "max_changed_lines", "changed_lines", "ok"], path, context);

    const maxFiles = parsePositiveInteger(
      record.max_files,
      [...path, "max_files"],
      context,
    );
    const files = parseNonNegativeInteger(
      record.files,
      [...path, "files"],
      context,
    );
    const maxChangedLines = parsePositiveInteger(
      record.max_changed_lines,
      [...path, "max_changed_lines"],
      context,
    );
    const changedLines = parseNonNegativeInteger(
      record.changed_lines,
      [...path, "changed_lines"],
      context,
    );
    const ok = expectBoolean(record.ok, [...path, "ok"], context);

    if (
      maxFiles === INVALID ||
      files === INVALID ||
      maxChangedLines === INVALID ||
      changedLines === INVALID ||
      ok === INVALID
    ) {
      return INVALID;
    }
    return {
      max_files: maxFiles,
      files,
      max_changed_lines: maxChangedLines,
      changed_lines: changedLines,
      ok,
    };
  },
);

export const BudgetResultSchema = defineSchema<BudgetResult>(
  (value, path, context) => {
    const record = expectRecord(value, path, context);
    if (record === INVALID) return INVALID;
    rejectUnknownKeys(record, ["max_files", "files", "max_changed_lines", "changed_lines", "tests", "docs", "excluded_files", "excluded_lines", "ok"], path, context);

    const maxFiles = parsePositiveInteger(
      record.max_files,
      [...path, "max_files"],
      context,
    );
    const files = parseNonNegativeInteger(
      record.files,
      [...path, "files"],
      context,
    );
    const maxChangedLines = parsePositiveInteger(
      record.max_changed_lines,
      [...path, "max_changed_lines"],
      context,
    );
    const changedLines = parseNonNegativeInteger(
      record.changed_lines,
      [...path, "changed_lines"],
      context,
    );
    const excludedFiles = optionalValue(
      record.excluded_files,
      [...path, "excluded_files"],
      context,
      parseNonNegativeInteger,
    );
    const excludedLines = optionalValue(
      record.excluded_lines,
      [...path, "excluded_lines"],
      context,
      parseNonNegativeInteger,
    );
    const tests = optionalValue(
      record.tests,
      [...path, "tests"],
      context,
      parserFor(TestBudgetResultSchema),
    );
    const docs = optionalValue(
      record.docs,
      [...path, "docs"],
      context,
      parserFor(TestBudgetResultSchema),
    );
    const ok = expectBoolean(record.ok, [...path, "ok"], context);

    if (
      maxFiles === INVALID ||
      files === INVALID ||
      maxChangedLines === INVALID ||
      changedLines === INVALID ||
      excludedFiles === INVALID ||
      excludedLines === INVALID ||
      tests === INVALID ||
      docs === INVALID ||
      ok === INVALID
    ) {
      return INVALID;
    }
    return {
      max_files: maxFiles,
      files,
      max_changed_lines: maxChangedLines,
      changed_lines: changedLines,
      ...optionalField("tests", tests),
      ...optionalField("docs", docs),
      ...optionalField("excluded_files", excludedFiles),
      ...optionalField("excluded_lines", excludedLines),
      ok,
    };
  },
);

export interface EvidenceClaimInput {
  claim_id: string;
  path: string;
  sha256?: string;
}

export const EvidenceClaimInputSchema = defineSchema<EvidenceClaimInput>(
  (value, path, context) => {
    const record = expectRecord(value, path, context);
    if (record === INVALID) return INVALID;
    rejectUnknownKeys(record, ["claim_id", "path", "sha256"], path, context);
    const claimId = expectString(
      record.claim_id,
      [...path, "claim_id"],
      context,
      { min: 1 },
    );
    const inputPath = expectString(record.path, [...path, "path"], context, {
      min: 1,
    });
    const sha256 = optionalValue(
      record.sha256,
      [...path, "sha256"],
      context,
      (entry, entryPath, entryContext) =>
        expectString(entry, entryPath, entryContext, {
          pattern: /^sha256:[a-f0-9]{64}$/,
          patternMessage: "input hash must be sha256:<hex>",
        }),
    );
    if (claimId === INVALID || inputPath === INVALID || sha256 === INVALID) {
      return INVALID;
    }
    return {
      claim_id: claimId,
      path: inputPath,
      ...optionalField("sha256", sha256),
    };
  },
);

export interface EvidenceBundle {
  schema_version: "1";
  bundle_id: string;
  commit: string;
  base: string;
  branch: string;
  task: string;
  title?: string;
  change_file?: string;
  catalog_hash: string;
  change_hash: string;
  policy_hash?: string;
  vouch_version?: string;
  claims: EvidenceClaim[];
  claim_inputs?: EvidenceClaimInput[];
  scope: ScopeResult;
  budget: BudgetResult;
  trusted_base: string[];
  assumptions: string[];
  not_covered: string[];
  rollback?: string;
  waivers: EvidenceWaiver[];
  waivers_hash?: string;
  worktree_dirty: boolean;
  verdict: "pass" | "fail" | "incomplete";
  started_at: string;
  finished_at: string;
}

const VERDICTS = ["pass", "fail", "incomplete"] as const;

const EVIDENCE_BUNDLE_KEYS = [
  "schema_version",
  "bundle_id",
  "commit",
  "base",
  "branch",
  "task",
  "title",
  "change_file",
  "catalog_hash",
  "change_hash",
  "policy_hash",
  "vouch_version",
  "claim_inputs",
  "claims",
  "scope",
  "budget",
  "trusted_base",
  "assumptions",
  "not_covered",
  "rollback",
  "waivers",
  "waivers_hash",
  "worktree_dirty",
  "verdict",
  "started_at",
  "finished_at",
] as const;

export const EvidenceBundleSchema = defineSchema<EvidenceBundle>(
  (value, path, context) => {
    const record = expectRecord(value, path, context);
    if (record === INVALID) return INVALID;
    rejectUnknownKeys(record, EVIDENCE_BUNDLE_KEYS, path, context);

    const schemaVersion = expectLiteral(
      record.schema_version,
      [...path, "schema_version"],
      context,
      "1",
    );
    const bundleId = expectString(
      record.bundle_id,
      [...path, "bundle_id"],
      context,
    );
    const commit = expectString(record.commit, [...path, "commit"], context);
    const base = expectString(record.base, [...path, "base"], context);
    const branch = expectString(record.branch, [...path, "branch"], context);
    const task = expectString(record.task, [...path, "task"], context);
    const title = optionalValue(
      record.title,
      [...path, "title"],
      context,
      (entry, entryPath, entryContext) =>
        expectString(entry, entryPath, entryContext),
    );
    const changeFile = optionalValue(
      record.change_file,
      [...path, "change_file"],
      context,
      (entry, entryPath, entryContext) =>
        expectString(entry, entryPath, entryContext, { min: 1 }),
    );
    const catalogHash = expectString(
      record.catalog_hash,
      [...path, "catalog_hash"],
      context,
    );
    const changeHash = expectString(
      record.change_hash,
      [...path, "change_hash"],
      context,
    );
    const policyHash = optionalValue(
      record.policy_hash,
      [...path, "policy_hash"],
      context,
      (entry, entryPath, entryContext) =>
        expectString(entry, entryPath, entryContext, { min: 1 }),
    );
    const vouchVersion = optionalValue(
      record.vouch_version,
      [...path, "vouch_version"],
      context,
      (entry, entryPath, entryContext) =>
        expectString(entry, entryPath, entryContext, { min: 1 }),
    );
    const claimInputs = optionalValue(
      record.claim_inputs,
      [...path, "claim_inputs"],
      context,
      (entry, entryPath, entryContext) =>
        expectArray(
          entry,
          entryPath,
          entryContext,
          parserFor(EvidenceClaimInputSchema),
        ),
    );
    const claims = expectArray(
      record.claims,
      [...path, "claims"],
      context,
      parserFor(EvidenceClaimSchema),
    );
    const scope = parseWithSchema(
      ScopeResultSchema,
      record.scope,
      [...path, "scope"],
      context,
    );
    const budget = parseWithSchema(
      BudgetResultSchema,
      record.budget,
      [...path, "budget"],
      context,
    );
    const trustedBase = withDefault(
      record.trusted_base,
      [...path, "trusted_base"],
      context,
      parseStringArray,
      () => [],
    );
    const assumptions = withDefault(
      record.assumptions,
      [...path, "assumptions"],
      context,
      parseStringArray,
      () => [],
    );
    const notCovered = withDefault(
      record.not_covered,
      [...path, "not_covered"],
      context,
      parseStringArray,
      () => [],
    );
    const rollback = optionalValue(
      record.rollback,
      [...path, "rollback"],
      context,
      (entry, entryPath, entryContext) =>
        expectString(entry, entryPath, entryContext),
    );
    const waivers = withDefault(
      record.waivers,
      [...path, "waivers"],
      context,
      (entry, entryPath, entryContext) =>
        expectArray(
          entry,
          entryPath,
          entryContext,
          parserFor(EvidenceWaiverSchema),
        ),
      () => [],
    );
    const waiversHash = withDefault(
      record.waivers_hash,
      [...path, "waivers_hash"],
      context,
      (entry, entryPath, entryContext) =>
        expectString(entry, entryPath, entryContext),
      () => "",
    );
    const worktreeDirty = withDefault(
      record.worktree_dirty,
      [...path, "worktree_dirty"],
      context,
      expectBoolean,
      false,
    );
    const verdict = expectEnum(
      record.verdict,
      [...path, "verdict"],
      context,
      VERDICTS,
    );
    const startedAt = expectString(
      record.started_at,
      [...path, "started_at"],
      context,
    );
    const finishedAt = expectString(
      record.finished_at,
      [...path, "finished_at"],
      context,
    );

    if (
      schemaVersion === INVALID ||
      bundleId === INVALID ||
      commit === INVALID ||
      base === INVALID ||
      branch === INVALID ||
      task === INVALID ||
      title === INVALID ||
      changeFile === INVALID ||
      catalogHash === INVALID ||
      changeHash === INVALID ||
      policyHash === INVALID ||
      vouchVersion === INVALID ||
      claimInputs === INVALID ||
      claims === INVALID ||
      scope === INVALID ||
      budget === INVALID ||
      trustedBase === INVALID ||
      assumptions === INVALID ||
      notCovered === INVALID ||
      rollback === INVALID ||
      waivers === INVALID ||
      waiversHash === INVALID ||
      worktreeDirty === INVALID ||
      verdict === INVALID ||
      startedAt === INVALID ||
      finishedAt === INVALID
    ) {
      return INVALID;
    }

    return {
      schema_version: schemaVersion,
      bundle_id: bundleId,
      commit,
      base,
      branch,
      task,
      ...optionalField("title", title),
      ...optionalField("change_file", changeFile),
      catalog_hash: catalogHash,
      change_hash: changeHash,
      ...optionalField("policy_hash", policyHash),
      ...optionalField("vouch_version", vouchVersion),
      ...optionalField("claim_inputs", claimInputs),
      claims,
      scope,
      budget,
      trusted_base: trustedBase,
      assumptions,
      not_covered: notCovered,
      ...optionalField("rollback", rollback),
      waivers,
      ...(waiversHash ? { waivers_hash: waiversHash } : {}),
      worktree_dirty: worktreeDirty,
      verdict,
      started_at: startedAt,
      finished_at: finishedAt,
    };
  },
);

export interface GateReason {
  code: string;
  severity: "blocker" | "warning";
  message: string;
  claim_id?: string;
}

const GATE_SEVERITIES = ["blocker", "warning"] as const;

export const GateReasonSchema = defineSchema<GateReason>(
  (value, path, context) => {
    const record = expectRecord(value, path, context);
    if (record === INVALID) return INVALID;
    rejectUnknownKeys(record, ["code", "severity", "message", "claim_id"], path, context);

    const code = expectString(record.code, [...path, "code"], context);
    const severity = expectEnum(
      record.severity,
      [...path, "severity"],
      context,
      GATE_SEVERITIES,
    );
    const message = expectString(
      record.message,
      [...path, "message"],
      context,
    );
    const claimId = optionalValue(
      record.claim_id,
      [...path, "claim_id"],
      context,
      (entry, entryPath, entryContext) =>
        expectString(entry, entryPath, entryContext),
    );

    if (
      code === INVALID ||
      severity === INVALID ||
      message === INVALID ||
      claimId === INVALID
    ) {
      return INVALID;
    }
    return {
      code,
      severity,
      message,
      ...optionalField("claim_id", claimId),
    };
  },
);

export interface GateResult {
  verdict: "pass" | "fail";
  reasons: GateReason[];
  checked_at: string;
  bundle_id: string;
  approvals?: ClaimApproval[];
}

const GATE_VERDICTS = ["pass", "fail"] as const;

export const GateResultSchema = defineSchema<GateResult>(
  (value, path, context) => {
    const record = expectRecord(value, path, context);
    if (record === INVALID) return INVALID;
    rejectUnknownKeys(record, ["verdict", "reasons", "checked_at", "bundle_id", "approvals"], path, context);

    const verdict = expectEnum(
      record.verdict,
      [...path, "verdict"],
      context,
      GATE_VERDICTS,
    );
    const reasons = expectArray(
      record.reasons,
      [...path, "reasons"],
      context,
      parserFor(GateReasonSchema),
    );
    const checkedAt = expectString(
      record.checked_at,
      [...path, "checked_at"],
      context,
    );
    const bundleId = expectString(
      record.bundle_id,
      [...path, "bundle_id"],
      context,
    );
    const approvals = withDefault(
      record.approvals,
      [...path, "approvals"],
      context,
      (entry, entryPath, entryContext) =>
        expectArray(
          entry,
          entryPath,
          entryContext,
          parserFor(ClaimApprovalSchema),
        ),
      () => [],
    );

    if (
      verdict === INVALID ||
      reasons === INVALID ||
      checkedAt === INVALID ||
      bundleId === INVALID ||
      approvals === INVALID
    ) {
      return INVALID;
    }
    return {
      verdict,
      reasons,
      checked_at: checkedAt,
      bundle_id: bundleId,
      approvals,
    };
  },
);

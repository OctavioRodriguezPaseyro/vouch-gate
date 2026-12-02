import { z } from "zod";
import {
  ClaimOwnerSchema,
  ClaimSourceSchema,
  SeveritySchema,
} from "./claims.js";

export const CheckStatusSchema = z.enum([
  "pass",
  "fail",
  "error",
  "not_applicable",
]);
export type CheckStatus = z.infer<typeof CheckStatusSchema>;

export const CalibrationStatusSchema = z.enum([
  "calibrated",
  "uncalibrated",
  "unverified",
  "skipped",
  "error",
]);
export type CalibrationStatus = z.infer<typeof CalibrationStatusSchema>;

export const EvidenceArtifactSchema = z.object({
  path: z.string(),
  sha256: z.string(),
  bytes: z.number().int().nonnegative(),
});
export type EvidenceArtifact = z.infer<typeof EvidenceArtifactSchema>;

export const CalibrationCaseResultSchema = z.object({
  name: z.string(),
  path: z.string(),
  status: CheckStatusSchema,
  code: z.string().optional(),
  expected_code: z.string().optional(),
  reason_verified: z.boolean().default(false),
  summary: z.string().optional(),
});
export type CalibrationCaseResult = z.infer<
  typeof CalibrationCaseResultSchema
>;

export const CalibrationResultSchema = z.object({
  good: CheckStatusSchema,
  /** First bad case, kept for compatibility with schema v1. */
  bad: CheckStatusSchema,
  status: CalibrationStatusSchema,
  cases: z.array(CalibrationCaseResultSchema).default([]),
  good_summary: z.string().optional(),
  bad_summary: z.string().optional(),
});
export type CalibrationResult = z.infer<typeof CalibrationResultSchema>;

export const EvidenceClaimSchema = z.object({
  id: z.string(),
  statement: z.string(),
  severity: SeveritySchema,
  owner: ClaimOwnerSchema,
  status: CheckStatusSchema,
  code: z.string().optional(),
  summary: z.string(),
  details: z.unknown().optional(),
  metrics: z.record(z.string(), z.number()).optional(),
  duration_ms: z.number().int().nonnegative(),
  artifacts: z.array(EvidenceArtifactSchema).default([]),
  missing_artifacts: z.array(z.string()).default([]),
  calibration: CalibrationResultSchema.optional(),
  source: ClaimSourceSchema.optional(),
  statement_source: ClaimSourceSchema.optional(),
});
export type EvidenceClaim = z.infer<typeof EvidenceClaimSchema>;

export const ScopeResultSchema = z.object({
  allowed: z.array(z.string()),
  actual: z.array(z.string()),
  violations: z.array(
    z.object({
      path: z.string(),
      reason: z.string(),
    }),
  ),
});
export type ScopeResult = z.infer<typeof ScopeResultSchema>;

export const BudgetResultSchema = z.object({
  max_files: z.number().int().positive(),
  files: z.number().int().nonnegative(),
  max_changed_lines: z.number().int().positive(),
  changed_lines: z.number().int().nonnegative(),
  ok: z.boolean(),
});
export type BudgetResult = z.infer<typeof BudgetResultSchema>;

export const EvidenceBundleSchema = z.object({
  schema_version: z.literal("1"),
  bundle_id: z.string(),
  commit: z.string(),
  base: z.string(),
  branch: z.string(),
  task: z.string(),
  title: z.string().optional(),
  catalog_hash: z.string(),
  change_hash: z.string(),
  claims: z.array(EvidenceClaimSchema),
  scope: ScopeResultSchema,
  budget: BudgetResultSchema,
  trusted_base: z.array(z.string()).default([]),
  assumptions: z.array(z.string()).default([]),
  not_covered: z.array(z.string()).default([]),
  rollback: z.string().optional(),
  waivers: z.array(z.unknown()).default([]),
  worktree_dirty: z.boolean().default(false),
  verdict: z.enum(["pass", "fail", "incomplete"]),
  started_at: z.string(),
  finished_at: z.string(),
});
export type EvidenceBundle = z.infer<typeof EvidenceBundleSchema>;

export const GateReasonSchema = z.object({
  code: z.string(),
  severity: z.enum(["blocker", "warning"]),
  message: z.string(),
  claim_id: z.string().optional(),
});
export type GateReason = z.infer<typeof GateReasonSchema>;

export const GateResultSchema = z.object({
  verdict: z.enum(["pass", "fail"]),
  reasons: z.array(GateReasonSchema),
  checked_at: z.string(),
  bundle_id: z.string(),
});
export type GateResult = z.infer<typeof GateResultSchema>;

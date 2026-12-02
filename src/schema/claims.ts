import { z } from "zod";

export const SeveritySchema = z.enum(["blocker", "high", "medium", "low"]);
export type Severity = z.infer<typeof SeveritySchema>;

export const ClaimOwnerSchema = z.enum(["human", "agent"]);
export type ClaimOwner = z.infer<typeof ClaimOwnerSchema>;

export const CalibrationExpectationSchema = z.object({
  code: z.string().min(1).optional(),
  summary_contains: z.string().min(1).optional(),
});
export type CalibrationExpectation = z.infer<
  typeof CalibrationExpectationSchema
>;

export const CalibrationCaseSchema = z.object({
  name: z.string().min(1, "calibration case name is required"),
  bad: z.string().min(1, "calibration case fixture is required"),
  expect: CalibrationExpectationSchema.optional(),
});
export type CalibrationCase = z.infer<typeof CalibrationCaseSchema>;

export const CalibrationSchema = z
  .object({
    good: z.string().min(1, "calibration.good is required"),
    /** Legacy single bad fixture. Prefer `cases` for new claims. */
    bad: z
      .union([z.string().min(1), z.array(z.string().min(1)).min(1)])
      .optional(),
    cases: z.array(CalibrationCaseSchema).default([]),
    runs: z.number().int().min(1).max(10).default(1),
  })
  .superRefine((value, ctx) => {
    if (!value.bad && value.cases.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["cases"],
        message: "calibration.bad or calibration.cases is required",
      });
    }
  });
export type Calibration = z.infer<typeof CalibrationSchema>;

export const ClaimSourceSchema = z.object({
  kind: z.enum(["catalog", "test", "adr", "manual"]).default("manual"),
  path: z.string().min(1),
  locator: z.string().optional(),
  hash: z
    .string()
    .regex(/^sha256:[a-f0-9]{64}$/, "source hash must be sha256:<hex>")
    .optional(),
});
export type ClaimSource = z.infer<typeof ClaimSourceSchema>;

export const ClaimSchema = z.object({
  id: z
    .string()
    .min(1)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._:/-]*$/, "claim id must be a stable slug"),
  statement: z
    .string()
    .min(10, "statement must be falsifiable and specific (at least 10 characters)"),
  severity: SeveritySchema.default("high"),
  owner: ClaimOwnerSchema.default("human"),
  always_run: z.boolean().default(false),
  check: z.string().min(1, "check command is required"),
  timeout_seconds: z.number().int().min(1).max(3600).default(120),
  calibration: CalibrationSchema.optional(),
  source: ClaimSourceSchema.optional(),
  statement_source: ClaimSourceSchema.optional(),
  artifacts: z.array(z.string().min(1)).default([]),
  tags: z.array(z.string().min(1)).default([]),
});
export type Claim = z.infer<typeof ClaimSchema>;

export const ClaimsFileSchema = z
  .object({
    version: z.literal(1),
    claims: z.array(ClaimSchema).min(1, "at least one claim is required"),
  })
  .superRefine((value, ctx) => {
    const seen = new Set<string>();
    for (const [index, claim] of value.claims.entries()) {
      if (seen.has(claim.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["claims", index, "id"],
          message: `duplicate claim id: ${claim.id}`,
        });
      }
      seen.add(claim.id);
    }
  });
export type ClaimsFile = z.infer<typeof ClaimsFileSchema>;

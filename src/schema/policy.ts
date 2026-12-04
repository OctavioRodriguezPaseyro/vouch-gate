import { z } from "zod";
import { SeveritySchema } from "./claims.js";

export const PolicySchema = z.object({
  version: z.literal(1),
  require: z
    .object({
      severities: z.array(SeveritySchema).default(["blocker"]),
      human_owned_blockers: z.boolean().default(true),
      calibration: z.boolean().default(true),
    })
    .prefault({}),
  limits: z
    .object({
      max_files: z.number().int().min(1).default(20),
      max_changed_lines: z.number().int().min(1).default(600),
      max_bundle_age_hours: z.number().int().min(1).default(24),
    })
    .prefault({}),
  claim_changes: z
    .object({
      allow_remove: z.boolean().default(false),
      allow_downgrade: z.boolean().default(false),
      allow_change_file: z.boolean().default(false),
      // Not enforced: the CLI does not read GitHub labels. Kept optional so
      // `vouch validate` can reject it explicitly instead of silently ignoring it.
      require_label: z.string().min(1).optional(),
    })
    .prefault({}),
  waivers: z
    .object({
      enabled: z.boolean().default(true),
      max_days: z.number().int().min(1).default(7),
      require_approver: z.boolean().default(true),
    })
    .prefault({}),
});
export type Policy = z.infer<typeof PolicySchema>;

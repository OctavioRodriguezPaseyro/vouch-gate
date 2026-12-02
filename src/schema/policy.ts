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
      require_label: z.string().default("vouch/allow-claim-change"),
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

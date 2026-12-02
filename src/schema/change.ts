import { z } from "zod";

export const ScopeSchema = z.object({
  allow: z
    .array(z.string().min(1))
    .min(1, "scope.allow must contain at least one glob"),
  deny: z.array(z.string().min(1)).default([]),
});
export type Scope = z.infer<typeof ScopeSchema>;

export const ChangeFileSchema = z.object({
  version: z.literal(1),
  task: z.string().min(1, "task is required"),
  title: z.string().optional(),
  scope: ScopeSchema,
  claims: z.array(z.string().min(1)).default([]),
  assumptions: z.array(z.string().min(1)).default([]),
  not_covered: z.array(z.string().min(1)).default([]),
  trusted_base: z.array(z.string().min(1)).default([]),
  rollback: z.string().optional(),
});
export type ChangeFile = z.infer<typeof ChangeFileSchema>;

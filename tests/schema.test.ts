import { describe, expect, it } from "vitest";
import {
  ChangeFileSchema,
  BudgetResultSchema,
  ClaimsFileSchema,
  EvidenceBundleSchema,
  EvidenceClaimSchema,
  GateResultSchema,
  ScopeResultSchema,
  PolicySchema,
  WaiversFileSchema,
} from "../src/schema/index.js";

function issueText(result: {
  success: boolean;
  error?: { issues: Array<{ path: Array<string | number>; message: string }> };
}): string {
  return (result.error?.issues ?? [])
    .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
    .join("\n");
}

describe("schema validators", () => {
  it("rejects unknown keys instead of stripping them", () => {
    const parsed = ClaimsFileSchema.safeParse({
      version: 1,
      extra: true,
      claims: [
        {
          id: "DEMO-001",
          statement: "A specific and falsifiable claim.",
          severity: "blocker",
          owner: "human",
          always_run: true,
          check: "true",
          unknown: "ignored",
        },
      ],
    });

    expect(parsed.success).toBe(false);
    const issues = issueText(parsed);
    expect(issues).toContain("extra: unknown key");
    expect(issues).toContain("claims.0.unknown: unknown key");
  });

  it("rejects unknown keys in change, policy, and waiver files", () => {
    const change = ChangeFileSchema.safeParse({
      version: 1,
      task: "demo",
      scope: { allow: ["src/**"], denys: ["secrets/**"] },
    });
    expect(change.success).toBe(false);
    expect(issueText(change)).toContain("scope.denys: unknown key");

    const policy = PolicySchema.safeParse({
      version: 1,
      limits: { max_files: 1, max_change_lines: 2 },
    });
    expect(policy.success).toBe(false);
    expect(issueText(policy)).toContain("limits.max_change_lines: unknown key");

    const waivers = WaiversFileSchema.safeParse({
      version: 1,
      waivers: [
        {
          id: "W1",
          claim_id: "C1",
          reason: "reason",
          approver: "owner",
          created_at: "2026-12-08T00:00:00.000Z",
          expires_at: "2026-12-09T00:00:00.000Z",
          approver_name: "typo",
        },
      ],
    });
    expect(waivers.success).toBe(false);
    expect(issueText(waivers)).toContain(
      "waivers.0.approver_name: unknown key",
    );
  });

  it("rejects unknown keys in nested evidence objects", () => {
    const claim = EvidenceClaimSchema.safeParse({
      id: "C1",
      statement: "A specific and falsifiable claim.",
      severity: "blocker",
      owner: "human",
      status: "pass",
      summary: "ok",
      duration_ms: 1,
      artifacts: [],
      missing_artifacts: [],
      unknown: true,
    });
    expect(claim.success).toBe(false);
    expect(issueText(claim)).toContain("unknown: unknown key");

    const scope = ScopeResultSchema.safeParse({
      allowed: ["src/**"],
      actual: [],
      violations: [],
      unknown: true,
    });
    expect(scope.success).toBe(false);
    expect(issueText(scope)).toContain("unknown: unknown key");

    const budget = BudgetResultSchema.safeParse({
      max_files: 20,
      files: 0,
      max_changed_lines: 600,
      changed_lines: 0,
      ok: true,
      unknown: true,
    });
    expect(budget.success).toBe(false);
    expect(issueText(budget)).toContain("unknown: unknown key");
  });

  it("requires explicit security fields and a source hash", () => {
    const missing = ClaimsFileSchema.safeParse({
      version: 1,
      claims: [
        {
          id: "DEMO-001",
          statement: "A specific and falsifiable claim.",
          check: "true",
        },
      ],
    });
    expect(missing.success).toBe(false);
    const missingIssues = issueText(missing);
    expect(missingIssues).toContain("claims.0.severity");
    expect(missingIssues).toContain("claims.0.owner");
    expect(missingIssues).toContain("claims.0.always_run");

    const source = ClaimsFileSchema.safeParse({
      version: 1,
      claims: [
        {
          id: "DEMO-001",
          statement: "A specific and falsifiable claim.",
          severity: "blocker",
          owner: "human",
          always_run: true,
          check: "true",
          source: { kind: "test", path: "test.js" },
        },
      ],
    });
    expect(source.success).toBe(false);
    expect(issueText(source)).toContain("claims.0.source.hash");
  });

  it("applies defaults only to optional claim fields", () => {
    const parsed = ClaimsFileSchema.safeParse({
      version: 1,
      claims: [
        {
          id: "DEMO-001",
          statement: "A specific and falsifiable claim.",
          severity: "blocker",
          owner: "human",
          always_run: true,
          check: "true",
        },
      ],
    });

    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    const claim = parsed.data.claims[0];
    expect(claim?.timeout_seconds).toBe(120);
    expect(claim?.artifacts).toEqual([]);
    expect(claim?.tags).toEqual([]);
  });

  it("rejects duplicate claim ids and invalid calibration", () => {
    const duplicate = ClaimsFileSchema.safeParse({
      version: 1,
      claims: [
        {
          id: "DEMO-001",
          statement: "A specific and falsifiable claim.",
          severity: "blocker",
          owner: "human",
          always_run: true,
          check: "true",
        },
        {
          id: "DEMO-001",
          statement: "Another specific and falsifiable claim.",
          severity: "blocker",
          owner: "human",
          always_run: false,
          check: "true",
        },
      ],
    });
    expect(duplicate.success).toBe(false);
    expect(issueText(duplicate)).toContain("duplicate claim id: DEMO-001");

    const calibration = ClaimsFileSchema.safeParse({
      version: 1,
      claims: [
        {
          id: "DEMO-001",
          statement: "A specific and falsifiable claim.",
          severity: "blocker",
          owner: "human",
          always_run: true,
          check: "true",
          calibration: { good: "fixture.json" },
        },
      ],
    });
    expect(calibration.success).toBe(false);
    expect(issueText(calibration)).toContain(
      "calibration.bad or calibration.cases is required",
    );
  });

  it("applies change and policy defaults", () => {
    const change = ChangeFileSchema.safeParse({
      version: 1,
      task: "demo",
      scope: { allow: ["src/**"] },
    });
    expect(change.success).toBe(true);
    if (change.success) {
      expect(change.data.scope.deny).toEqual([]);
      expect(change.data.claims).toEqual([]);
    }

    const policy = PolicySchema.safeParse({ version: 1 });
    expect(policy.success).toBe(true);
    if (policy.success) {
      expect(policy.data.require.severities).toEqual(["blocker"]);
      expect(policy.data.limits.max_files).toBe(20);
      expect(policy.data.limits.exclude).toEqual([]);
      expect(policy.data.limits.tests).toBeUndefined();
      expect(policy.data.waivers.max_days).toBe(7);
    }

    const withTests = PolicySchema.safeParse({
      version: 1,
      limits: {
        tests: {
          include: ["tests/**"],
          max_files: 2,
          max_changed_lines: 20,
        },
      },
    });
    expect(withTests.success).toBe(true);
    if (withTests.success) {
      expect(withTests.data.limits.tests).toEqual({
        include: ["tests/**"],
        max_files: 2,
        max_changed_lines: 20,
      });
    }
  });

  it("parses a separate test budget in evidence", () => {
    const result = EvidenceBundleSchema.safeParse({
      schema_version: "1",
      bundle_id: "sha256:demo",
      commit: "abc",
      base: "abc",
      branch: "main",
      task: "demo",
      catalog_hash: "sha256:demo",
      change_hash: "sha256:demo",
      claims: [],
      scope: { allowed: [], actual: [], violations: [] },
      budget: {
        max_files: 20,
        files: 1,
        max_changed_lines: 600,
        changed_lines: 1,
        tests: {
          max_files: 2,
          files: 1,
          max_changed_lines: 20,
          changed_lines: 4,
          ok: true,
        },
        ok: true,
      },
      verdict: "pass",
      started_at: "2026-12-05T00:00:00.000Z",
      finished_at: "2026-12-05T00:00:01.000Z",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.budget.tests?.changed_lines).toBe(4);
    }
  });

  it("rejects a scope with no allowed globs", () => {
    const result = ChangeFileSchema.safeParse({
      version: 1,
      task: "demo",
      scope: { allow: [] },
    });
    expect(result.success).toBe(false);
    expect(issueText(result)).toContain(
      "scope.allow must contain at least one glob",
    );
  });

  it("parses a minimal evidence bundle and gate result", () => {
    const bundle = EvidenceBundleSchema.safeParse({
      schema_version: "1",
      bundle_id: "sha256:demo",
      commit: "abc",
      base: "abc",
      branch: "main",
      task: "demo",
      catalog_hash: "sha256:demo",
      change_hash: "sha256:demo",
      claims: [],
      scope: { allowed: [], actual: [], violations: [] },
      budget: {
        max_files: 1,
        files: 0,
        max_changed_lines: 1,
        changed_lines: 0,
        ok: true,
      },
      verdict: "pass",
      started_at: "2026-12-05T00:00:00.000Z",
      finished_at: "2026-12-05T00:00:01.000Z",
    });

    expect(bundle.success).toBe(true);
    if (bundle.success) {
      expect(bundle.data.trusted_base).toEqual([]);
      expect(bundle.data.waivers).toEqual([]);
      expect(bundle.data.worktree_dirty).toBe(false);
    }

    const gate = GateResultSchema.safeParse({
      verdict: "pass",
      reasons: [],
      checked_at: "2026-12-05T00:00:00.000Z",
      bundle_id: "sha256:demo",
    });
    expect(gate.success).toBe(true);
  });

  it("parses claim env and allow_extra", () => {
    const result = ClaimsFileSchema.safeParse({
      version: 1,
      claims: [
        {
          id: "C1",
          statement: "The check runs with the declared environment.",
          severity: "blocker",
          owner: "human",
          always_run: false,
          check: "node check.mjs",
          env: { NODE_ENV: "test", FROM_PROCESS: "${REDIS_URL}" },
          calibration: {
            cases: [
              {
                name: "bad",
                bad: "bad.json",
                expect: {
                  failing: ["suite > test"],
                  allow_extra: true,
                },
              },
            ],
            good: "good.json",
          },
        },
      ],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.claims[0]?.env?.NODE_ENV).toBe("test");
      expect(
        result.data.claims[0]?.calibration?.cases[0]?.expect?.allow_extra,
      ).toBe(true);
    }
  });

  it("rejects invalid environment variable names", () => {
    const result = ClaimsFileSchema.safeParse({
      version: 1,
      claims: [
        {
          id: "C1",
          statement: "The check runs with the declared environment.",
          severity: "blocker",
          owner: "human",
          always_run: false,
          check: "node check.mjs",
          env: { "1BAD": "x" },
        },
      ],
    });
    expect(result.success).toBe(false);
    expect(issueText(result)).toContain("invalid environment variable name");
  });

  it("rejects missing required fields with a path", () => {
    const result = EvidenceBundleSchema.safeParse({
      schema_version: "1",
    });
    expect(result.success).toBe(false);
    expect(issueText(result)).toContain("commit");
  });
});

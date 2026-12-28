import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { initCommand } from "../src/commands/init.js";
import { loadConfig, validateConfig } from "../src/core/config.js";
import { evaluateGate, type GateInput } from "../src/core/gate.js";
import { renderReview } from "../src/core/review.js";
import { waiverStructureIssues } from "../src/core/waivers.js";
import {
  WaiversFileSchema,
  type Claim,
  type EvidenceBundle,
  type EvidenceClaim,
  type Policy,
  type Waiver,
} from "../src/schema/index.js";

const dirs: string[] = [];

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function tempRepo(): string {
  const dir = mkdtempSync(join(tmpdir(), "vouch-waiver-"));
  dirs.push(dir);
  return dir;
}

function dates() {
  const now = Date.now();
  return {
    created: new Date(now - 86_400_000).toISOString(),
    expires: new Date(now + 5 * 86_400_000).toISOString(),
  };
}

function waiver(overrides: Partial<Waiver> = {}): Waiver {
  const range = dates();
  return {
    id: "W-1",
    claim_id: "EXAMPLE-001",
    reason: "Known provider outage tracked in issue #123.",
    approver: "owner",
    created_at: range.created,
    expires_at: range.expires,
    ...overrides,
  };
}

function policy(overrides: Partial<Policy> = {}): Policy {
  return {
    version: 1,
    require: {
      severities: ["blocker"],
      human_owned_blockers: true,
      calibration: false,
    },
    limits: {
      max_files: 20,
      max_changed_lines: 600,
      max_bundle_age_hours: 24,
      exclude: [],
    },
    claim_changes: {
      allow_remove: false,
      allow_downgrade: false,
      allow_change_file: false,
    },
    waivers: {
      enabled: true,
      max_days: 7,
      require_approver: true,
    },
    ...overrides,
  };
}

const claim: Claim = {
  id: "EXAMPLE-001",
  statement: "Every row has an id.",
  severity: "blocker",
  owner: "human",
  always_run: true,
  check: "node check.mjs",
  timeout_seconds: 60,
  artifacts: [],
  tags: [],
};

function evidenceClaim(
  status: EvidenceClaim["status"],
  overrides: Partial<EvidenceClaim> = {},
): EvidenceClaim {
  return {
    id: claim.id,
    statement: claim.statement,
    severity: "blocker",
    owner: "human",
    status,
    summary: status,
    duration_ms: 1,
    artifacts: [],
    missing_artifacts: [],
    ...overrides,
  };
}

function bundle(overrides: Partial<EvidenceBundle> = {}): EvidenceBundle {
  const now = new Date().toISOString();
  return {
    schema_version: "1",
    bundle_id: "sha256:test",
    commit: "head",
    base: "head",
    branch: "main",
    task: "T1",
    catalog_hash: "sha256:catalog",
    change_hash: "sha256:change",
    claims: [evidenceClaim("fail")],
    scope: { allowed: ["src/**"], actual: [], violations: [] },
    budget: {
      max_files: 20,
      files: 1,
      max_changed_lines: 600,
      changed_lines: 1,
      ok: true,
    },
    trusted_base: [],
    assumptions: [],
    not_covered: [],
    waivers: [],
    waivers_hash: "sha256:waivers",
    worktree_dirty: false,
    verdict: "fail",
    started_at: now,
    finished_at: now,
    ...overrides,
  };
}

function gate(overrides: Partial<GateInput> = {}) {
  return evaluateGate({
    bundle: bundle(),
    policy: policy(),
    currentClaims: [claim],
    baseClaims: [claim],
    head: "head",
    baseIsAncestor: true,
    currentCatalogHash: "sha256:catalog",
    currentChangeHash: "sha256:change",
    currentWaivers: [waiver()],
    currentWaiversHash: "sha256:waivers",
    baseChangeHash: "sha256:change",
    changeFilePath: ".vouch/change.yaml",
    taskFileMissingAtBase: false,
    protectedPaths: [".vouch/waivers.yaml", ".vouch/changes/**"],
    repoRoot: process.cwd(),
    allowTrivialBase: true,
    ...overrides,
  });
}

describe("waiver schema and config", () => {
  it("rejects duplicate waiver ids and claims", () => {
    const result = WaiversFileSchema.safeParse({
      version: 1,
      waivers: [waiver(), waiver({ id: "W-2" })],
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(
        result.error.issues.some((issue) =>
          issue.message.includes("duplicate waiver"),
        ),
      ).toBe(true);
    }
  });

  it("loads a valid waiver file", () => {
    const dir = tempRepo();
    initCommand({ cwd: dir });
    writeFileSync(
      join(dir, ".vouch", "waivers.yaml"),
      `version: 1
waivers:
  - id: W-1
    claim_id: EXAMPLE-001
    reason: Known outage.
    approver: owner
    created_at: "${dates().created}"
    expires_at: "${dates().expires}"
`,
    );
    const { config, issues } = validateConfig({ cwd: dir });
    expect(issues).toEqual([]);
    expect(config?.waiversFile.waivers).toHaveLength(1);
  });

  it("rejects an unknown claim and a missing approver", () => {
    const dir = tempRepo();
    initCommand({ cwd: dir });
    writeFileSync(
      join(dir, ".vouch", "waivers.yaml"),
      `version: 1
waivers:
  - id: W-1
    claim_id: UNKNOWN
    reason: Known outage.
    approver: ""
    created_at: "${dates().created}"
    expires_at: "${dates().expires}"
`,
    );
    const { issues } = validateConfig({ cwd: dir });
    expect(issues.join("\n")).toContain("unknown claim");
    expect(issues.join("\n")).toContain("needs an approver");
  });

  it("reports an expired waiver at validation time", () => {
    const dir = tempRepo();
    initCommand({ cwd: dir });
    writeFileSync(
      join(dir, ".vouch", "waivers.yaml"),
      `version: 1
waivers:
  - id: W-1
    claim_id: EXAMPLE-001
    reason: Known outage.
    approver: owner
    created_at: "2020-01-01T00:00:00.000Z"
    expires_at: "2020-01-02T00:00:00.000Z"
`,
    );
    const { issues } = validateConfig({ cwd: dir });
    expect(issues.join("\n")).toContain("expired");
  });
});

describe("gate waivers", () => {
  it("passes a failed claim with a valid waiver", () => {
    const result = gate();
    expect(result.verdict).toBe("pass");
    expect(
      result.reasons.some((reason) => reason.code === "CLAIM_WAIVED"),
    ).toBe(true);
    expect(
      result.reasons.some((reason) => reason.code === "BLOCKER_FAILED"),
    ).toBe(false);
  });

  it("fails an expired waiver", () => {
    const expired = waiver({
      created_at: "2020-01-01T00:00:00.000Z",
      expires_at: "2020-01-02T00:00:00.000Z",
    });
    const result = gate({
      currentWaivers: [expired],
    });
    expect(result.verdict).toBe("fail");
    expect(
      result.reasons.some((reason) => reason.code === "WAIVER_EXPIRED"),
    ).toBe(true);
    expect(
      result.reasons.some((reason) => reason.code === "REGRESSION_FAILED"),
    ).toBe(true);
  });

  it("does not waive an error claim", () => {
    const result = gate({
      bundle: bundle({ claims: [evidenceClaim("error")] }),
    });
    expect(result.verdict).toBe("fail");
    expect(
      result.reasons.some((reason) => reason.code === "REGRESSION_FAILED"),
    ).toBe(true);
    expect(
      result.reasons.some((reason) => reason.code === "WAIVER_UNUSED"),
    ).toBe(true);
  });

  it("does not waive a missing artifact", () => {
    const result = gate({
      bundle: bundle({
        claims: [evidenceClaim("fail", { missing_artifacts: ["report.json"] })],
      }),
    });
    expect(result.verdict).toBe("fail");
    expect(
      result.reasons.some((reason) => reason.code === "ARTIFACT_MISSING"),
    ).toBe(true);
  });

  it("fails when the waiver file changed after the run", () => {
    const result = gate({ bundle: bundle({ waivers_hash: "sha256:old" }) });
    expect(result.verdict).toBe("fail");
    expect(
      result.reasons.some((reason) => reason.code === "STALE_WAIVERS"),
    ).toBe(true);
  });

  it("warns about an unused waiver", () => {
    const result = gate({
      bundle: bundle({ claims: [evidenceClaim("pass")], verdict: "pass" }),
    });
    expect(result.verdict).toBe("pass");
    expect(
      result.reasons.some((reason) => reason.code === "WAIVER_UNUSED"),
    ).toBe(true);
  });

  it("fails a waiver without an approver", () => {
    const result = gate({
      currentWaivers: [waiver({ approver: "" })],
    });
    expect(result.verdict).toBe("fail");
    expect(
      result.reasons.some(
        (reason) => reason.code === "WAIVER_MISSING_APPROVER",
      ),
    ).toBe(true);
  });

  it("fails a waiver longer than max_days", () => {
    const result = gate({
      currentWaivers: [
        waiver({
          created_at: "2026-01-01T00:00:00.000Z",
          expires_at: "2026-01-20T00:00:00.000Z",
        }),
      ],
    });
    expect(result.verdict).toBe("fail");
    expect(
      result.reasons.some((reason) => reason.code === "WAIVER_TOO_LONG"),
    ).toBe(true);
  });

  it("fails when waivers are disabled by policy", () => {
    const result = gate({
      policy: policy({ waivers: { ...policy().waivers, enabled: false } }),
    });
    expect(result.verdict).toBe("fail");
    expect(
      result.reasons.some((reason) => reason.code === "WAIVERS_DISABLED"),
    ).toBe(true);
  });

  it("shows waivers in the review", () => {
    const applied = {
      ...waiver(),
      status: "applied" as const,
    };
    const b = bundle({ waivers: [applied] });
    const result = gate({ bundle: b });
    const review = renderReview(b, result);
    expect(review).toContain("## Waivers");
    expect(review).toContain("Known provider outage");
    expect(review).toContain("applied");
  });
});

describe("scope and budget waivers", () => {
  function scopeWaiver(overrides: Partial<Waiver> = {}): Waiver {
    return {
      ...waiver({ claim_id: undefined }),
      kind: "scope",
      paths: [".github/**"],
      ...overrides,
    };
  }

  function budgetWaiver(overrides: Partial<Waiver> = {}): Waiver {
    return {
      ...waiver({ claim_id: undefined }),
      kind: "budget",
      commit: "head",
      max_changed_lines: 900,
      ...overrides,
    };
  }

  it("never waives a protected path reached by an overlapping glob", () => {
    const path = "deploy/scripts/verify.sh";
    const result = gate({
      bundle: bundle({
        claims: [evidenceClaim("pass", { status: "pass" })],
        verdict: "pass",
        scope: {
          allowed: ["src/**"],
          actual: [path],
          violations: [{ path, reason: "outside the allowed scope" }],
        },
      }),
      currentWaivers: [scopeWaiver({ paths: ["deploy/*/verify.sh"] })],
      protectedPaths: [".vouch/waivers.yaml", "deploy/scripts/**"],
    });
    const codes = result.reasons.map((reason) => reason.code);
    expect(result.verdict).toBe("fail");
    expect(codes).toContain("SCOPE_VIOLATION");
    expect(codes).not.toContain("SCOPE_WAIVED");
  });

  it("waives a matching scope violation with a warning", () => {
    const b = bundle({
      claims: [evidenceClaim("pass", { status: "pass" })],
      verdict: "pass",
      scope: {
        allowed: ["src/**"],
        actual: [".github/workflows/ci.yml"],
        violations: [
          {
            path: ".github/workflows/ci.yml",
            reason: "outside the allowed scope",
          },
        ],
      },
    });
    const result = gate({
      bundle: b,
      currentWaivers: [scopeWaiver()],
      currentWaiversHash: "sha256:waivers",
    });
    expect(result.verdict).toBe("pass");
    expect(
      result.reasons.some((reason) => reason.code === "SCOPE_WAIVED"),
    ).toBe(true);
    expect(
      result.reasons.some((reason) => reason.code === "SCOPE_VIOLATION"),
    ).toBe(false);
  });

  it("does not waive a scope violation on a different commit", () => {
    const b = bundle({
      claims: [evidenceClaim("pass", { status: "pass" })],
      verdict: "pass",
      scope: {
        allowed: ["src/**"],
        actual: [".github/workflows/ci.yml"],
        violations: [
          {
            path: ".github/workflows/ci.yml",
            reason: "outside the allowed scope",
          },
        ],
      },
    });
    const result = gate({
      bundle: b,
      currentWaivers: [scopeWaiver({ commit: "other-commit" })],
      currentWaiversHash: "sha256:waivers",
    });
    expect(result.verdict).toBe("fail");
    expect(
      result.reasons.some((reason) => reason.code === "SCOPE_VIOLATION"),
    ).toBe(true);
  });

  it("rejects a scope waiver that covers the trust base", () => {
    const result = gate({
      currentWaivers: [scopeWaiver({ paths: [".vouch/**"] })],
      currentWaiversHash: "sha256:waivers",
    });
    expect(result.verdict).toBe("fail");
    expect(
      result.reasons.some((reason) => reason.code === "WAIVER_PROTECTED_PATH"),
    ).toBe(true);
  });

  it("rejects a concrete path under .vouch/ and policy-protected paths", () => {
    const direct = gate({
      currentWaivers: [scopeWaiver({ paths: [".vouch/changes/TASK.yaml"] })],
      currentWaiversHash: "sha256:waivers",
    });
    expect(direct.verdict).toBe("fail");
    expect(
      direct.reasons.some((reason) => reason.code === "WAIVER_PROTECTED_PATH"),
    ).toBe(true);

    const ci = gate({
      currentWaivers: [scopeWaiver({ paths: ["tools/**"] })],
      currentWaiversHash: "sha256:waivers",
      protectedPaths: ["tools/ci.sh"],
    });
    expect(ci.verdict).toBe("fail");
    expect(
      ci.reasons.some((reason) => reason.code === "WAIVER_PROTECTED_PATH"),
    ).toBe(true);
  });

  it("waives a code budget overrun only for the exact commit", () => {
    const b = bundle({
      claims: [evidenceClaim("pass", { status: "pass" })],
      verdict: "fail",
      budget: {
        max_files: 20,
        files: 3,
        max_changed_lines: 600,
        changed_lines: 850,
        ok: false,
      },
    });
    const applied = gate({
      bundle: b,
      currentWaivers: [budgetWaiver()],
      currentWaiversHash: "sha256:waivers",
    });
    expect(applied.verdict).toBe("pass");
    expect(
      applied.reasons.some((reason) => reason.code === "BUDGET_WAIVED"),
    ).toBe(true);

    const other = gate({
      bundle: b,
      currentWaivers: [budgetWaiver({ commit: "other-commit" })],
      currentWaiversHash: "sha256:waivers",
    });
    expect(other.verdict).toBe("fail");
    expect(
      other.reasons.some((reason) => reason.code === "BUDGET_EXCEEDED"),
    ).toBe(true);
  });

  it("gives documentation its own budget and reports DOCS_BUDGET_EXCEEDED", () => {
    const docsPolicy = policy({
      limits: {
        ...policy().limits,
        docs: {
          include: ["**/*.md", "docs/**"],
          max_files: 2,
          max_changed_lines: 500,
        },
      },
    });
    const b = bundle({
      claims: [evidenceClaim("pass", { status: "pass" })],
      verdict: "fail",
      budget: {
        max_files: 20,
        files: 0,
        max_changed_lines: 600,
        changed_lines: 0,
        docs: {
          max_files: 2,
          files: 2,
          max_changed_lines: 500,
          changed_lines: 2074,
          ok: false,
        },
        ok: false,
      },
    });
    const failing = gate({
      bundle: b,
      policy: docsPolicy,
      currentWaivers: [],
    });
    expect(failing.verdict).toBe("fail");
    expect(
      failing.reasons.some((reason) => reason.code === "DOCS_BUDGET_EXCEEDED"),
    ).toBe(true);

    const waived = gate({
      bundle: b,
      policy: docsPolicy,
      currentWaivers: [
        budgetWaiver({
          budget: "docs",
          max_changed_lines: 2600,
        }),
      ],
      currentWaiversHash: "sha256:waivers",
    });
    expect(waived.verdict).toBe("pass");
    expect(
      waived.reasons.some((reason) => reason.code === "BUDGET_WAIVED"),
    ).toBe(true);
  });

  it("rejects malformed scope and budget waivers in the schema", () => {
    const noPaths = WaiversFileSchema.safeParse({
      version: 1,
      waivers: [scopeWaiver({ paths: [] })],
    });
    expect(noPaths.success).toBe(true);
    const issues = waiverStructureIssues(
      noPaths.success ? noPaths.data.waivers : [],
      [claim],
      policy(),
    );
    expect(issues.some((issue) => issue.code === "WAIVER_INVALID_SCOPE")).toBe(
      true,
    );

    const noCommit = WaiversFileSchema.safeParse({
      version: 1,
      waivers: [budgetWaiver({ commit: undefined })],
    });
    expect(noCommit.success).toBe(true);
    const budgetIssues = waiverStructureIssues(
      noCommit.success ? noCommit.data.waivers : [],
      [claim],
      policy(),
    );
    expect(
      budgetIssues.some((issue) => issue.code === "WAIVER_INVALID_BUDGET"),
    ).toBe(true);
  });
});

import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { gateExitCode } from "../src/commands/gate.js";
import { evaluateGate, type GateInput } from "../src/core/gate.js";
import { hashObject, sha256File } from "../src/core/hash.js";
import { renderReview } from "../src/core/review.js";
import type { Claim, EvidenceBundle, Policy } from "../src/schema/index.js";

const policy: Policy = {
  version: 1,
  require: {
    severities: ["blocker"],
    human_owned_blockers: true,
    calibration: true,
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
};

const claim: Claim = {
  id: "C1",
  statement: "Every row has an id.",
  severity: "blocker",
  owner: "human",
  always_run: true,
  check: "node check.mjs",
  timeout_seconds: 60,
  calibration: { good: "good.json", bad: "bad.json", cases: [], runs: 1 },
  artifacts: [],
  tags: [],
};

function bundle(overrides: Partial<EvidenceBundle> = {}): EvidenceBundle {
  return {
    schema_version: "1",
    bundle_id: "sha256:test",
    commit: "head",
    base: "base",
    branch: "main",
    task: "T1",
    catalog_hash: "sha256:catalog",
    change_hash: "sha256:change",
    claims: [
      {
        id: "C1",
        statement: claim.statement,
        severity: "blocker",
        owner: "human",
        status: "pass",
        summary: "1 row checked",
        duration_ms: 1,
        artifacts: [],
        missing_artifacts: [],
        calibration: {
          good: "pass",
          bad: "fail",
          status: "calibrated",
          cases: [],
        },
      },
    ],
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
    verdict: "pass",
    started_at: new Date().toISOString(),
    finished_at: new Date().toISOString(),
    ...overrides,
  };
}

function gate(overrides: Partial<GateInput> = {}) {
  return evaluateGate({
    bundle: bundle(),
    policy,
    currentClaims: [claim],
    baseClaims: [claim],
    head: "head",
    baseIsAncestor: true,
    currentCatalogHash: "sha256:catalog",
    currentChangeHash: "sha256:change",
    currentWaivers: [],
    currentWaiversHash: "sha256:waivers",
    baseChangeHash: "sha256:change",
    changeFilePath: ".vouch/change.yaml",
    taskFileMissingAtBase: false,
    protectedPaths: [
      ".vouch/claims.yaml",
      ".vouch/change.yaml",
      ".vouch/changes/**",
      ".vouch/policy.yaml",
      ".vouch/checks/**",
      ".vouch/fixtures/**",
    ],
    repoRoot: process.cwd(),
    ...overrides,
  });
}

const highClaim: Claim = {
  ...claim,
  id: "H1",
  statement: "The optional quality threshold holds.",
  severity: "high",
  always_run: false,
};

function highBundle(status: "pass" | "fail"): EvidenceBundle {
  const b = bundle();
  b.claims = [
    {
      id: highClaim.id,
      statement: highClaim.statement,
      severity: highClaim.severity,
      owner: "human",
      status,
      summary: status === "pass" ? "within threshold" : "above threshold",
      duration_ms: 1,
      artifacts: [],
      missing_artifacts: [],
      calibration: {
        good: "pass",
        bad: "fail",
        status: "calibrated",
        cases: [],
      },
    },
  ];
  b.verdict = status === "pass" ? "pass" : "fail";
  return b;
}

describe("evaluateGate", () => {
  it("passes a clean bundle", () => {
    expect(gate().verdict).toBe("pass");
  });

  it("fails a blocker claim that did not pass", () => {
    const b = bundle();
    b.claims[0]!.status = "fail";
    expect(gate({ bundle: b }).verdict).toBe("fail");
  });

  it("passes a failed high claim when the policy requires only blockers", () => {
    const result = gate({
      bundle: highBundle("fail"),
      currentClaims: [highClaim],
      baseClaims: [highClaim],
    });
    expect(result.verdict).toBe("pass");
    expect(result.reasons.some((r) => r.code === "BLOCKER_FAILED")).toBe(false);
  });

  it("fails a failed high claim when the policy requires high", () => {
    const highPolicy: Policy = {
      ...policy,
      require: { ...policy.require, severities: ["blocker", "high"] },
    };
    const result = gate({
      bundle: highBundle("fail"),
      policy: highPolicy,
      currentClaims: [highClaim],
      baseClaims: [highClaim],
    });
    expect(result.verdict).toBe("fail");
    expect(
      result.reasons.some(
        (reason) =>
          reason.code === "BLOCKER_FAILED" && reason.claim_id === "H1",
      ),
    ).toBe(true);
  });

  it("fails stale evidence", () => {
    expect(gate({ head: "different" }).verdict).toBe("fail");
  });

  it("fails an uncalibrated blocker", () => {
    const b = bundle();
    b.claims[0]!.calibration = {
      good: "pass",
      bad: "pass",
      status: "uncalibrated",
      cases: [],
    };
    expect(gate({ bundle: b }).verdict).toBe("fail");
  });

  it("fails a claim removed from the catalog", () => {
    const result = gate({ currentClaims: [], baseClaims: [claim] });
    expect(result.verdict).toBe("fail");
    expect(result.reasons.some((r) => r.code === "CLAIM_REMOVED")).toBe(true);
  });

  it("fails a downgraded claim", () => {
    const downgraded = { ...claim, severity: "high" as const };
    const result = gate({ currentClaims: [downgraded], baseClaims: [claim] });
    expect(result.verdict).toBe("fail");
    expect(result.reasons.some((r) => r.code === "CLAIM_DOWNGRADED")).toBe(
      true,
    );
  });

  it("fails a changed statement", () => {
    const changed = { ...claim, statement: "A different theorem." };
    const result = gate({ currentClaims: [changed], baseClaims: [claim] });
    expect(result.verdict).toBe("fail");
    expect(result.reasons.some((r) => r.code === "CLAIM_CHANGED")).toBe(true);
  });

  it("fails a missing always_run claim", () => {
    const b = bundle();
    b.claims = [];
    expect(gate({ bundle: b }).verdict).toBe("fail");
  });

  it("reports a test budget separately from the code budget", () => {
    const b = bundle();
    b.budget.tests = {
      max_files: 1,
      files: 1,
      max_changed_lines: 2,
      changed_lines: 5,
      ok: false,
    };
    b.budget.ok = false;
    const testPolicy: Policy = {
      ...policy,
      limits: {
        ...policy.limits,
        tests: {
          include: ["tests/**"],
          max_files: 1,
          max_changed_lines: 2,
        },
      },
    };

    const result = gate({ bundle: b, policy: testPolicy });
    expect(result.verdict).toBe("fail");
    expect(
      result.reasons.some((reason) => reason.code === "TEST_BUDGET_EXCEEDED"),
    ).toBe(true);
    expect(
      result.reasons.some((reason) => reason.code === "BUDGET_EXCEEDED"),
    ).toBe(false);

    const review = renderReview(b, result);
    expect(review).toContain("within code budget");
    expect(review).toContain("**Tests:**");
    expect(review).toContain("over test budget");
  });

  it("warns when a claim passes through an explicit retry", () => {
    const b = bundle();
    b.claims[0]!.flaky = true;
    b.claims[0]!.attempts = [
      { status: "pass", summary: "ok", duration_ms: 1 },
      { status: "fail", summary: "bad", duration_ms: 1 },
      { status: "pass", summary: "ok", duration_ms: 1 },
    ];
    const result = gate({ bundle: b });
    expect(result.verdict).toBe("pass");
    const reason = result.reasons.find((item) => item.code === "CHECK_FLAKY");
    expect(reason?.severity).toBe("warning");
  });

  it("shows the selected task file in the review", () => {
    const b = bundle({ change_file: ".vouch/changes/PS-1.yaml" });
    const review = renderReview(b, gate({ bundle: b }));
    expect(review).toContain("**Task file:** `.vouch/changes/PS-1.yaml`");
  });

  it("fails a task file that did not exist at the base commit", () => {
    const result = gate({
      taskFileMissingAtBase: true,
      changeFilePath: ".vouch/changes/PS-1.yaml",
    });
    expect(result.verdict).toBe("fail");
    const reason = result.reasons.find(
      (item) => item.code === "TASK_FILE_MISSING_AT_BASE",
    );
    expect(reason?.message).toContain(".vouch/changes/PS-1.yaml");
  });

  it("allows a new task file only when policy allow_change_file is explicit", () => {
    const result = gate({
      policy: {
        ...policy,
        claim_changes: {
          ...policy.claim_changes,
          allow_change_file: true,
        },
      },
      taskFileMissingAtBase: true,
      changeFilePath: ".vouch/changes/PS-1.yaml",
    });
    expect(
      result.reasons.some((item) => item.code === "TASK_FILE_MISSING_AT_BASE"),
    ).toBe(false);
  });

  it("fails when the human-owned change file changes", () => {
    const result = gate({ baseChangeHash: "sha256:old" });
    expect(result.verdict).toBe("fail");
    expect(result.reasons.some((r) => r.code === "CHANGE_FILE_CHANGED")).toBe(
      true,
    );
  });

  it("fails when the allowed scope covers the trust base", () => {
    const b = bundle();
    b.scope.allowed = ["**"];
    const result = gate({ bundle: b });
    expect(result.verdict).toBe("fail");
    expect(result.reasons.some((r) => r.code === "PROTECTED_SCOPE")).toBe(true);
  });

  it("fails when the catalog changed after the run", () => {
    const result = gate({ currentCatalogHash: "sha256:new" });
    expect(result.verdict).toBe("fail");
    expect(result.reasons.some((r) => r.code === "STALE_CATALOG")).toBe(true);
  });

  it("fails when the task declaration changed after the run", () => {
    const result = gate({ currentChangeHash: "sha256:new" });
    expect(result.verdict).toBe("fail");
    expect(result.reasons.some((r) => r.code === "STALE_CHANGE_FILE")).toBe(
      true,
    );
  });

  it("fails when the worktree is dirty", () => {
    const b = bundle();
    b.worktree_dirty = true;
    const result = gate({ bundle: b });
    expect(result.verdict).toBe("fail");
    expect(result.reasons.some((r) => r.code === "DIRTY_WORKTREE")).toBe(true);
  });

  it("downgrades a dirty worktree only with allowDirty", () => {
    const b = bundle();
    b.worktree_dirty = true;
    const result = gate({ bundle: b, allowDirty: true });
    const reason = result.reasons.find((r) => r.code === "DIRTY_WORKTREE");
    expect(result.verdict).toBe("pass");
    expect(reason?.severity).toBe("warning");
  });

  it("fails when a selected claim source changes", () => {
    const dir = mkdtempSync(join(tmpdir(), "vouch-gate-source-"));
    const file = join(dir, "test.js");
    writeFileSync(file, "// one\n");
    const withSource: Claim = {
      ...claim,
      source: {
        kind: "test",
        path: "test.js",
        hash: `sha256:${sha256File(file)}`,
      },
    };

    const clean = gate({
      currentClaims: [withSource],
      baseClaims: [withSource],
      repoRoot: dir,
    });
    expect(clean.verdict).toBe("pass");

    appendFileSync(file, "// two\n");
    const stale = gate({
      currentClaims: [withSource],
      baseClaims: [withSource],
      repoRoot: dir,
    });
    expect(stale.verdict).toBe("fail");
    expect(stale.reasons.some((r) => r.code === "STALE_CLAIM_SOURCE")).toBe(
      true,
    );
    rmSync(dir, { recursive: true, force: true });
  });

  it("explains a trust-base bootstrap scope violation", () => {
    const b = bundle();
    b.scope.violations = [
      { path: ".vouch/claims.yaml", reason: "matches a denied path" },
    ];
    const result = gate({ bundle: b });
    const reason = result.reasons.find(
      (entry) => entry.code === "SCOPE_VIOLATION",
    );
    expect(reason?.message).toContain("trust-base bootstrap");
  });

  it("rejects invalid, reversed, and future timestamps instead of skipping age", () => {
    const invalid = bundle();
    invalid.finished_at = "not-a-date";
    const invalidResult = gate({ bundle: invalid });
    expect(invalidResult.verdict).toBe("fail");
    expect(
      invalidResult.reasons.some((r) => r.code === "INVALID_TIMESTAMP"),
    ).toBe(true);

    const reversed = bundle();
    reversed.finished_at = new Date(
      Date.parse(reversed.started_at) - 60_000,
    ).toISOString();
    expect(
      gate({ bundle: reversed }).reasons.some(
        (r) => r.code === "INVALID_TIMESTAMP",
      ),
    ).toBe(true);

    const future = bundle();
    future.finished_at = new Date(Date.now() + 60 * 60_000).toISOString();
    expect(
      gate({ bundle: future }).reasons.some(
        (r) => r.code === "INVALID_TIMESTAMP",
      ),
    ).toBe(true);
  });

  it("requires the expected base and blocks a trivial base", () => {
    expect(
      gate({ expectedBase: "other" }).reasons.some(
        (r) => r.code === "WRONG_BASE",
      ),
    ).toBe(true);

    const trivial = bundle();
    trivial.base = trivial.commit;
    const blocked = gate({ bundle: trivial });
    expect(blocked.verdict).toBe("fail");
    expect(blocked.reasons.some((r) => r.code === "TRIVIAL_BASE")).toBe(true);
    expect(gate({ bundle: trivial, allowTrivialBase: true }).verdict).toBe(
      "pass",
    );
  });

  it("requires every selected claim and rejects bundle tampering", () => {
    const missing = gate({ selectedClaims: ["MISSING"] });
    expect(missing.verdict).toBe("fail");
    expect(
      missing.reasons.some((r) => r.code === "MISSING_SELECTED_CLAIM"),
    ).toBe(true);

    const tampered = bundle();
    tampered.claims[0]!.statement = "A different theorem.";
    const result = gate({ bundle: tampered });
    expect(result.verdict).toBe("fail");
    expect(result.reasons.some((r) => r.code === "BUNDLE_CLAIM_MISMATCH")).toBe(
      true,
    );
  });

  it("blocks an always_run failure even when its severity is not required", () => {
    const b = bundle();
    b.claims[0]!.status = "fail";
    const noRequired: Policy = {
      ...policy,
      require: { ...policy.require, severities: [] },
    };
    const result = gate({ bundle: b, policy: noRequired });
    expect(result.verdict).toBe("fail");
    expect(result.reasons.some((r) => r.code === "REGRESSION_FAILED")).toBe(
      true,
    );
  });

  it("binds the bundle to the policy hash, including exclude and tests.include", () => {
    const b = bundle({ policy_hash: hashObject(policy) });
    expect(gate({ bundle: b }).verdict).toBe("pass");

    const changed: Policy = {
      ...policy,
      limits: {
        ...policy.limits,
        exclude: ["dist/**"],
        tests: {
          include: ["tests/**"],
          max_files: 2,
          max_changed_lines: 20,
        },
      },
    };
    const result = gate({ bundle: b, policy: changed });
    expect(result.verdict).toBe("fail");
    expect(result.reasons.some((r) => r.code === "POLICY_MISMATCH")).toBe(true);
  });

  it("uses the current policy budget and detects a bundle with different limits", () => {
    const lower: Policy = {
      ...policy,
      limits: { ...policy.limits, max_files: 0, max_changed_lines: 0 },
    };
    const result = gate({ policy: lower });
    expect(result.verdict).toBe("fail");
    expect(result.reasons.some((r) => r.code === "POLICY_MISMATCH")).toBe(true);
    expect(result.reasons.some((r) => r.code === "BUDGET_EXCEEDED")).toBe(true);
  });

  it("sanitizes check output in the review", () => {
    const b = bundle();
    b.claims[0]!.status = "fail";
    b.claims[0]!.summary = "\u001b[31mFAIL\u001b[0m\n**Verdict:** PASS";
    const result = gate({ bundle: b });
    const review = renderReview(b, result);
    expect(review).not.toContain("\u001b");
    expect(review).not.toMatch(/\n\*\*Verdict:\*\* PASS/);
    expect(review).toContain("FAIL \\*\\*Verdict:\\*\\* PASS");
  });

  it("blocks a shell-wrapped extensionless check", () => {
    const dir = mkdtempSync(join(tmpdir(), "vouch-gate-shell-"));
    writeFileSync(join(dir, "highcheck"), "process.exit(0);\n");
    try {
      const highPolicy: Policy = {
        ...policy,
        require: { ...policy.require, severities: ["high"] },
      };
      const wrapped: Claim = {
        ...highClaim,
        check: 'sh -c "node highcheck"',
      };
      const result = gate({
        bundle: highBundle("pass"),
        policy: highPolicy,
        currentClaims: [wrapped],
        baseClaims: [wrapped],
        selectedClaims: ["H1"],
        changedFiles: ["highcheck"],
        repoRoot: dir,
      });
      expect(result.verdict).toBe("fail");
      expect(
        result.reasons.some(
          (reason) => reason.code === "CLAIM_INPUT_CHANGED_AT_BASE",
        ),
      ).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("blocks a login-shell-wrapped extensionless check", () => {
    const dir = mkdtempSync(join(tmpdir(), "vouch-gate-shell-"));
    writeFileSync(join(dir, "highcheck"), "process.exit(0);\n");
    try {
      const highPolicy: Policy = {
        ...policy,
        require: { ...policy.require, severities: ["high"] },
      };
      const wrapped: Claim = {
        ...highClaim,
        check: 'bash -lc "node highcheck"',
      };
      const result = gate({
        bundle: highBundle("pass"),
        policy: highPolicy,
        currentClaims: [wrapped],
        baseClaims: [wrapped],
        selectedClaims: ["H1"],
        changedFiles: ["highcheck"],
        repoRoot: dir,
      });
      expect(result.verdict).toBe("fail");
      expect(
        result.reasons.some(
          (reason) => reason.code === "CLAIM_INPUT_CHANGED_AT_BASE",
        ),
      ).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("does not block an unchanged shell-wrapped check", () => {
    const dir = mkdtempSync(join(tmpdir(), "vouch-gate-shell-"));
    writeFileSync(join(dir, "highcheck"), "process.exit(0);\n");
    try {
      const highPolicy: Policy = {
        ...policy,
        require: { ...policy.require, severities: ["high"] },
      };
      const wrapped: Claim = {
        ...highClaim,
        check: 'sh -c "node highcheck"',
      };
      const result = gate({
        bundle: highBundle("pass"),
        policy: highPolicy,
        currentClaims: [wrapped],
        baseClaims: [wrapped],
        selectedClaims: ["H1"],
        changedFiles: ["src/app.js"],
        repoRoot: dir,
      });
      expect(
        result.reasons.some(
          (reason) => reason.code === "CLAIM_INPUT_CHANGED_AT_BASE",
        ),
      ).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("blocks a shell glob dependency without sources", () => {
    const dir = mkdtempSync(join(tmpdir(), "vouch-gate-glob-"));
    writeFileSync(join(dir, "highcheck.js"), "process.exit(0);\n");
    try {
      const highPolicy: Policy = {
        ...policy,
        require: { ...policy.require, severities: ["high"] },
      };
      const globClaim: Claim = {
        ...highClaim,
        check: 'bash -lc "node high*.js"',
      };
      const result = gate({
        bundle: highBundle("pass"),
        policy: highPolicy,
        currentClaims: [globClaim],
        baseClaims: [globClaim],
        selectedClaims: ["H1"],
        changedFiles: ["highcheck.js"],
        repoRoot: dir,
      });
      expect(result.verdict).toBe("fail");
      expect(
        result.reasons.some(
          (reason) => reason.code === "CLAIM_INPUT_ANALYSIS_INCOMPLETE",
        ),
      ).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("allows a shell glob dependency when sources declare the file", () => {
    const dir = mkdtempSync(join(tmpdir(), "vouch-gate-glob-"));
    const path = join(dir, "highcheck.js");
    writeFileSync(path, "process.exit(0);\n");
    try {
      const highPolicy: Policy = {
        ...policy,
        require: { ...policy.require, severities: ["high"] },
      };
      const globClaim: Claim = {
        ...highClaim,
        check: 'bash -lc "node high*.js"',
        sources: [
          {
            kind: "code",
            path: "highcheck.js",
            relation: "implemented_in",
            hash: `sha256:${sha256File(path)}`,
          },
        ],
      };
      const result = gate({
        bundle: highBundle("pass"),
        policy: highPolicy,
        currentClaims: [globClaim],
        baseClaims: [globClaim],
        selectedClaims: ["H1"],
        changedFiles: ["src/app.js"],
        repoRoot: dir,
      });
      expect(
        result.reasons.some(
          (reason) => reason.code === "CLAIM_INPUT_ANALYSIS_INCOMPLETE",
        ),
      ).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("blocks brace expansion without sources", () => {
    const dir = mkdtempSync(join(tmpdir(), "vouch-gate-brace-"));
    writeFileSync(join(dir, "highcheck.js"), "process.exit(0);\n");
    try {
      const highPolicy: Policy = {
        ...policy,
        require: { ...policy.require, severities: ["high"] },
      };
      const braceClaim: Claim = {
        ...highClaim,
        check: 'bash -lc "node high{check,}.js"',
      };
      const result = gate({
        bundle: highBundle("pass"),
        policy: highPolicy,
        currentClaims: [braceClaim],
        baseClaims: [braceClaim],
        selectedClaims: ["H1"],
        changedFiles: ["highcheck.js"],
        repoRoot: dir,
      });
      expect(result.verdict).toBe("fail");
      expect(
        result.reasons.some(
          (reason) => reason.code === "CLAIM_INPUT_ANALYSIS_INCOMPLETE",
        ),
      ).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("blocks a compound shell command without sources", () => {
    const dir = mkdtempSync(join(tmpdir(), "vouch-gate-compound-"));
    writeFileSync(join(dir, "highcheck.js"), "process.exit(0);\n");
    try {
      const highPolicy: Policy = {
        ...policy,
        require: { ...policy.require, severities: ["high"] },
      };
      const compoundClaim: Claim = {
        ...highClaim,
        check: 'bash -lc "node highcheck.js; echo after-check"',
      };
      const result = gate({
        bundle: highBundle("pass"),
        policy: highPolicy,
        currentClaims: [compoundClaim],
        baseClaims: [compoundClaim],
        selectedClaims: ["H1"],
        changedFiles: ["highcheck.js"],
        repoRoot: dir,
      });
      expect(result.verdict).toBe("fail");
      expect(
        result.reasons.some(
          (reason) => reason.code === "CLAIM_INPUT_ANALYSIS_INCOMPLETE",
        ),
      ).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("allows brace expansion when sources declare the file", () => {
    const dir = mkdtempSync(join(tmpdir(), "vouch-gate-brace-"));
    const path = join(dir, "highcheck.js");
    writeFileSync(path, "process.exit(0);\n");
    try {
      const highPolicy: Policy = {
        ...policy,
        require: { ...policy.require, severities: ["high"] },
      };
      const braceClaim: Claim = {
        ...highClaim,
        check: 'bash -lc "node high{check,}.js"',
        sources: [
          {
            kind: "code",
            path: "highcheck.js",
            relation: "implemented_in",
            hash: `sha256:${sha256File(path)}`,
          },
        ],
      };
      const result = gate({
        bundle: highBundle("pass"),
        policy: highPolicy,
        currentClaims: [braceClaim],
        baseClaims: [braceClaim],
        selectedClaims: ["H1"],
        changedFiles: ["src/app.js"],
        repoRoot: dir,
      });
      expect(
        result.reasons.some(
          (reason) => reason.code === "CLAIM_INPUT_ANALYSIS_INCOMPLETE",
        ),
      ).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("blocks a Windows cmd variable dependency", () => {
    const dir = mkdtempSync(join(tmpdir(), "vouch-gate-cmd-"));
    writeFileSync(join(dir, "highcheck"), "process.exit(0);\n");
    try {
      const highPolicy: Policy = {
        ...policy,
        require: { ...policy.require, severities: ["high"] },
      };
      const cmdClaim: Claim = {
        ...highClaim,
        check: 'cmd /c "node %CHECK_SCRIPT%"',
        env: { CHECK_SCRIPT: "highcheck" },
      };
      const result = gate({
        bundle: highBundle("pass"),
        policy: highPolicy,
        currentClaims: [cmdClaim],
        baseClaims: [cmdClaim],
        selectedClaims: ["H1"],
        changedFiles: ["highcheck"],
        repoRoot: dir,
      });
      expect(result.verdict).toBe("fail");
      expect(
        result.reasons.some(
          (reason) => reason.code === "CLAIM_INPUT_ANALYSIS_INCOMPLETE",
        ),
      ).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("blocks a dynamic check dependency without sources", () => {
    const dir = mkdtempSync(join(tmpdir(), "vouch-gate-dynamic-"));
    writeFileSync(join(dir, "highcheck"), "process.exit(0);\n");
    try {
      const highPolicy: Policy = {
        ...policy,
        require: { ...policy.require, severities: ["high"] },
      };
      const dynamicClaim: Claim = {
        ...highClaim,
        check: 'sh -c "node $CHECK_SCRIPT"',
        env: { CHECK_SCRIPT: "highcheck" },
      };
      const result = gate({
        bundle: highBundle("pass"),
        policy: highPolicy,
        currentClaims: [dynamicClaim],
        baseClaims: [dynamicClaim],
        selectedClaims: ["H1"],
        changedFiles: ["src/app.js"],
        repoRoot: dir,
      });
      expect(result.verdict).toBe("fail");
      expect(
        result.reasons.some(
          (reason) => reason.code === "CLAIM_INPUT_ANALYSIS_INCOMPLETE",
        ),
      ).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("allows a dynamic check dependency when sources declare the implementation", () => {
    const dir = mkdtempSync(join(tmpdir(), "vouch-gate-dynamic-"));
    writeFileSync(join(dir, "highcheck"), "process.exit(0);\n");
    try {
      const highPolicy: Policy = {
        ...policy,
        require: { ...policy.require, severities: ["high"] },
      };
      const dynamicClaim: Claim = {
        ...highClaim,
        check: 'sh -c "node $CHECK_SCRIPT"',
        env: { CHECK_SCRIPT: "highcheck" },
        sources: [
          { kind: "code", path: "highcheck", relation: "implemented_in" },
        ],
      };
      const result = gate({
        bundle: highBundle("pass"),
        policy: highPolicy,
        currentClaims: [dynamicClaim],
        baseClaims: [dynamicClaim],
        selectedClaims: ["H1"],
        changedFiles: ["src/app.js"],
        repoRoot: dir,
      });
      expect(
        result.reasons.some(
          (reason) => reason.code === "CLAIM_INPUT_ANALYSIS_INCOMPLETE",
        ),
      ).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("blocks an extensionless required check input", () => {
    const dir = mkdtempSync(join(tmpdir(), "vouch-gate-ext-"));
    writeFileSync(join(dir, "highcheck"), "process.exit(0);\n");
    try {
      const highPolicy: Policy = {
        ...policy,
        require: { ...policy.require, severities: ["high"] },
      };
      const extensionless: Claim = {
        ...highClaim,
        check: "node highcheck",
      };
      const result = gate({
        bundle: highBundle("pass"),
        policy: highPolicy,
        currentClaims: [extensionless],
        baseClaims: [extensionless],
        selectedClaims: ["H1"],
        changedFiles: ["highcheck"],
        repoRoot: dir,
      });
      expect(result.verdict).toBe("fail");
      expect(
        result.reasons.some(
          (reason) => reason.code === "CLAIM_INPUT_CHANGED_AT_BASE",
        ),
      ).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("does not block an unchanged extensionless check", () => {
    const dir = mkdtempSync(join(tmpdir(), "vouch-gate-ext-"));
    writeFileSync(join(dir, "highcheck"), "process.exit(0);\n");
    try {
      const highPolicy: Policy = {
        ...policy,
        require: { ...policy.require, severities: ["high"] },
      };
      const extensionless: Claim = {
        ...highClaim,
        check: "node highcheck",
      };
      const result = gate({
        bundle: highBundle("pass"),
        policy: highPolicy,
        currentClaims: [extensionless],
        baseClaims: [extensionless],
        selectedClaims: ["H1"],
        changedFiles: ["src/app.js"],
        repoRoot: dir,
      });
      expect(
        result.reasons.some(
          (reason) => reason.code === "CLAIM_INPUT_CHANGED_AT_BASE",
        ),
      ).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("blocks an extensionless check added by the PR", () => {
    const dir = mkdtempSync(join(tmpdir(), "vouch-gate-ext-"));
    writeFileSync(join(dir, "newcheck"), "process.exit(0);\n");
    try {
      const highPolicy: Policy = {
        ...policy,
        require: { ...policy.require, severities: ["high"] },
      };
      const baseClaim: Claim = { ...highClaim, check: "node oldcheck" };
      const currentClaim: Claim = { ...highClaim, check: "node newcheck" };
      const result = gate({
        bundle: highBundle("pass"),
        policy: highPolicy,
        currentClaims: [currentClaim],
        baseClaims: [baseClaim],
        selectedClaims: ["H1"],
        changedFiles: ["newcheck"],
        repoRoot: dir,
      });
      expect(result.verdict).toBe("fail");
      expect(
        result.reasons.some(
          (reason) => reason.code === "CLAIM_INPUT_CHANGED_AT_BASE",
        ),
      ).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("blocks a high claim input when policy requires high", () => {
    const highScriptClaim: Claim = {
      ...highClaim,
      check: "node scripts/high-check.mjs",
    };
    const highPolicy: Policy = {
      ...policy,
      require: { ...policy.require, severities: ["high"] },
    };
    const result = gate({
      bundle: highBundle("pass"),
      policy: highPolicy,
      currentClaims: [highScriptClaim],
      baseClaims: [highScriptClaim],
      selectedClaims: ["H1"],
      changedFiles: ["scripts/high-check.mjs"],
    });
    expect(result.verdict).toBe("fail");
    expect(
      result.reasons.some(
        (reason) => reason.code === "CLAIM_INPUT_CHANGED_AT_BASE",
      ),
    ).toBe(true);
  });

  it("blocks a high always-run claim input even when high is not required", () => {
    const alwaysRunHigh: Claim = {
      ...highClaim,
      check: "node scripts/high-check.mjs",
      always_run: true,
    };
    const result = gate({
      bundle: highBundle("pass"),
      currentClaims: [alwaysRunHigh],
      baseClaims: [alwaysRunHigh],
      selectedClaims: [],
      changedFiles: ["scripts/high-check.mjs"],
    });
    expect(result.verdict).toBe("fail");
    expect(
      result.reasons.some(
        (reason) => reason.code === "CLAIM_INPUT_CHANGED_AT_BASE",
      ),
    ).toBe(true);
  });

  it("does not block a high claim input when high is not required or always-run", () => {
    const highScriptClaim: Claim = {
      ...highClaim,
      check: "node scripts/high-check.mjs",
    };
    const result = gate({
      bundle: highBundle("pass"),
      currentClaims: [highScriptClaim],
      baseClaims: [highScriptClaim],
      selectedClaims: ["H1"],
      changedFiles: ["scripts/high-check.mjs"],
    });
    expect(
      result.reasons.some(
        (reason) => reason.code === "CLAIM_INPUT_CHANGED_AT_BASE",
      ),
    ).toBe(false);
  });

  it("blocks a required claim input changed in the PR diff", () => {
    const scriptClaim: Claim = {
      ...claim,
      check: "node scripts/app-works.mjs",
    };
    const result = gate({
      currentClaims: [scriptClaim],
      baseClaims: [scriptClaim],
      changedFiles: ["scripts/app-works.mjs", "src/app.js"],
    });
    expect(result.verdict).toBe("fail");
    expect(
      result.reasons.some(
        (reason) => reason.code === "CLAIM_INPUT_CHANGED_AT_BASE",
      ),
    ).toBe(true);
  });

  it("does not block an unrelated changed file", () => {
    const scriptClaim: Claim = {
      ...claim,
      check: "node scripts/app-works.mjs",
    };
    const result = gate({
      currentClaims: [scriptClaim],
      baseClaims: [scriptClaim],
      changedFiles: ["src/app.js"],
    });
    expect(result.verdict).toBe("pass");
    expect(
      result.reasons.some(
        (reason) => reason.code === "CLAIM_INPUT_CHANGED_AT_BASE",
      ),
    ).toBe(false);
  });

  it("maps STALE_MUTANT to the stale exit code", () => {
    const result = gate();
    result.reasons = [
      {
        code: "STALE_MUTANT",
        severity: "blocker",
        message: "mutant patch changed",
      },
    ];
    expect(gateExitCode(bundle(), result)).toBe(4);
  });

  it("maps CLI exit codes for pass, fail, check error, and stale evidence", () => {
    const passBundle = bundle();
    expect(gateExitCode(passBundle, gate())).toBe(0);

    const failBundle = bundle();
    failBundle.claims[0]!.status = "fail";
    expect(gateExitCode(failBundle, gate({ bundle: failBundle }))).toBe(1);

    const errorBundle = bundle();
    errorBundle.claims[0]!.status = "error";
    expect(gateExitCode(errorBundle, gate({ bundle: errorBundle }))).toBe(3);

    expect(gateExitCode(passBundle, gate({ head: "different" }))).toBe(4);
  });
});

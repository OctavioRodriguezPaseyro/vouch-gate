import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  computeClaimSubject,
  createApprovalTag,
  evaluateClaimApprovals,
} from "../src/core/approvals.js";
import { claimsApproveCommand } from "../src/commands/claims.js";
import { evaluateGate, type GateInput } from "../src/core/gate.js";
import { renderReview } from "../src/core/review.js";
import { sha256File } from "../src/core/hash.js";
import type { Claim, EvidenceBundle, Policy } from "../src/schema/index.js";

const dirs: string[] = [];

function git(dir: string, args: string[]): string {
  const result = spawnSync("git", args, { cwd: dir, encoding: "utf8" });
  if (result.status !== 0) {
    throw new Error(`git ${args.join(" ")} failed: ${result.stderr}`);
  }
  return result.stdout;
}

function tempRepo(): string {
  const dir = mkdtempSync(join(tmpdir(), "vouch-approval-"));
  dirs.push(dir);
  git(dir, ["init", "-q"]);
  git(dir, ["config", "user.name", "Approver"]);
  git(dir, ["config", "user.email", "approver@example.com"]);
  mkdirSync(join(dir, "fixtures"), { recursive: true });
  writeFileSync(join(dir, "check.mjs"), "process.exit(0);\n");
  writeFileSync(join(dir, "fixtures", "good.json"), "{}\n");
  writeFileSync(join(dir, "fixtures", "bad.json"), "{}\n");
  return dir;
}

function commitAll(dir: string): void {
  git(dir, ["add", "-A"]);
  git(dir, ["commit", "-qm", "fixture"]);
}

function policy(overrides: Partial<Policy> = {}): Policy {
  return {
    version: 1,
    require: {
      severities: ["blocker"],
      human_owned_blockers: true,
      calibration: true,
      claim_approval: "blockers",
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
    approvals: { verify_command: "true" },
    ...overrides,
  };
}

function claim(dir: string, overrides: Partial<Claim> = {}): Claim {
  return {
    id: "AUTH",
    statement: "The auth invariant holds.",
    severity: "blocker",
    owner: "human",
    always_run: true,
    check: "node check.mjs",
    timeout_seconds: 60,
    sources: [
      {
        kind: "code",
        relation: "verified_by",
        path: "check.mjs",
        hash: `sha256:${sha256File(join(dir, "check.mjs"))}`,
      },
    ],
    calibration: {
      good: "fixtures/good.json",
      bad: "fixtures/bad.json",
      cases: [],
      runs: 1,
    },
    artifacts: [],
    tags: [],
    ...overrides,
  };
}

function bundle(claimValue: Claim): EvidenceBundle {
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
        id: claimValue.id,
        statement: claimValue.statement,
        severity: claimValue.severity,
        owner: claimValue.owner,
        status: "pass",
        summary: "ok",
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
  };
}

function gateInput(
  claimValue: Claim,
  policyValue: Policy,
  approvals: ReturnType<typeof evaluateClaimApprovals>["claims"],
): GateInput {
  return {
    bundle: bundle(claimValue),
    policy: policyValue,
    currentClaims: [claimValue],
    baseClaims: [claimValue],
    head: "head",
    baseIsAncestor: true,
    currentCatalogHash: "sha256:catalog",
    currentChangeHash: "sha256:change",
    currentWaivers: [],
    currentWaiversHash: "sha256:waivers",
    baseChangeHash: "sha256:change",
    changeFilePath: ".vouch/change.yaml",
    taskFileMissingAtBase: false,
    protectedPaths: [".vouch/claims.yaml"],
    repoRoot: process.cwd(),
    claimApprovals: approvals,
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("claim approvals", () => {
  it("changes the subject when the check file changes", () => {
    const dir = tempRepo();
    commitAll(dir);
    const value = claim(dir);
    const before = computeClaimSubject(value, policy(), dir);
    writeFileSync(join(dir, "check.mjs"), "process.exit(1);\n");
    const after = computeClaimSubject(value, policy(), dir);

    expect(after.subject_hash).not.toBe(before.subject_hash);
    expect(after.artifacts_hash).not.toBe(before.artifacts_hash);
  });

  it("approves the exact subject and stales it when the check changes", () => {
    const dir = tempRepo();
    commitAll(dir);
    const value = claim(dir);
    const policyValue = policy();
    const created = createApprovalTag(dir, value, policyValue, {
      approver: "Approver <approver@example.com>",
      sign: false,
    });

    const approved = evaluateClaimApprovals([value], policyValue, dir);
    expect(approved.claims[0]).toMatchObject({
      status: "approved",
      tag: created.tag,
      approver: "Approver <approver@example.com>",
    });

    writeFileSync(join(dir, "check.mjs"), "process.exit(1);\n");
    const stale = evaluateClaimApprovals([value], policyValue, dir);
    expect(stale.claims[0]).toMatchObject({
      status: "stale",
      reason: "a check, fixture, or declared source changed after approval",
    });
  });

  it("stales an approval when the policy changes", () => {
    const dir = tempRepo();
    commitAll(dir);
    const value = claim(dir);
    createApprovalTag(dir, value, policy(), {
      approver: "Approver <approver@example.com>",
      sign: false,
    });
    const changed = policy({
      require: {
        ...policy().require,
        severities: ["blocker", "high"],
      },
    });

    const report = evaluateClaimApprovals([value], changed, dir);
    expect(report.claims[0]).toMatchObject({
      status: "stale",
      reason: "the approval-relevant policy changed after approval",
    });
  });

  it("stales an approval when the claim changes", () => {
    const dir = tempRepo();
    commitAll(dir);
    const value = claim(dir);
    createApprovalTag(dir, value, policy(), {
      approver: "Approver <approver@example.com>",
      sign: false,
    });

    const report = evaluateClaimApprovals(
      [{ ...value, statement: "A different invariant holds." }],
      policy(),
      dir,
    );
    expect(report.claims[0]).toMatchObject({
      status: "stale",
      reason: "the claim definition changed after approval",
    });
  });

  it("rejects an unsigned tag with the default git verifier", () => {
    const dir = tempRepo();
    commitAll(dir);
    const value = claim(dir);
    const unsignedPolicy = policy({ approvals: {} });
    createApprovalTag(dir, value, unsignedPolicy, {
      approver: "Approver <approver@example.com>",
      sign: false,
    });

    const report = evaluateClaimApprovals([value], unsignedPolicy, dir);
    expect(report.claims[0]?.status).toBe("stale");
    expect(report.claims[0]?.reason).toContain("approval tag is invalid");
  });

  it("stales an approval when the verifier configuration changes", () => {
    const dir = tempRepo();
    commitAll(dir);
    const value = claim(dir);
    const first = policy({ approvals: { verify_command: "true" } });
    createApprovalTag(dir, value, first, {
      approver: "Approver <approver@example.com>",
      sign: false,
    });
    const changed = policy({ approvals: { verify_command: "/bin/true" } });

    const report = evaluateClaimApprovals([value], changed, dir);
    expect(report.claims[0]).toMatchObject({
      status: "stale",
      reason: "the approval-relevant policy changed after approval",
    });
  });

  it("rejects a tag whose target was rewritten without a new manifest", () => {
    const dir = tempRepo();
    commitAll(dir);
    const value = claim(dir);
    const policyValue = policy();
    const created = createApprovalTag(dir, value, policyValue, {
      approver: "Approver <approver@example.com>",
      sign: false,
    });
    const object = git(dir, ["cat-file", "-p", created.tag]);
    const manifest = object.split("\n\n").slice(1).join("\n\n").trim();
    git(dir, ["commit", "--allow-empty", "-qm", "new head"]);
    git(dir, ["tag", "-f", "-a", created.tag, "HEAD", "-m", manifest]);

    const report = evaluateClaimApprovals([value], policyValue, dir);
    expect(report.claims[0]?.status).toBe("stale");
    expect(report.claims[0]?.reason).toContain("does not match tag target");
  });

  it("rejects a tag when the custom verifier fails", () => {
    const dir = tempRepo();
    commitAll(dir);
    const value = claim(dir);
    const failingPolicy = policy({ approvals: { verify_command: "false" } });
    createApprovalTag(dir, value, failingPolicy, {
      approver: "Approver <approver@example.com>",
      sign: false,
    });

    const report = evaluateClaimApprovals([value], failingPolicy, dir);
    expect(report.claims[0]?.status).toBe("stale");
    expect(
      report.issues.some((issue) => issue.code === "APPROVAL_TAG_INVALID"),
    ).toBe(true);
  });

  it("blocks an unapproved blocker when policy requires approval", () => {
    const dir = tempRepo();
    commitAll(dir);
    const value = claim(dir);
    const report = evaluateClaimApprovals([value], policy(), dir);
    const result = evaluateGate(gateInput(value, policy(), report.claims));

    expect(result.verdict).toBe("fail");
    expect(
      result.reasons.some((reason) => reason.code === "CLAIM_NOT_APPROVED"),
    ).toBe(true);
  });

  it("passes an approved blocker and blocks a stale one", () => {
    const dir = tempRepo();
    commitAll(dir);
    const value = claim(dir);
    const policyValue = policy();
    createApprovalTag(dir, value, policyValue, {
      approver: "Approver <approver@example.com>",
      sign: false,
    });
    const approved = evaluateClaimApprovals([value], policyValue, dir);
    expect(
      evaluateGate(gateInput(value, policyValue, approved.claims)).reasons.some(
        (reason) => reason.code === "CLAIM_NOT_APPROVED",
      ),
    ).toBe(false);

    writeFileSync(join(dir, "check.mjs"), "process.exit(1);\n");
    const stale = evaluateClaimApprovals([value], policyValue, dir);
    const staleGate = evaluateGate(gateInput(value, policyValue, stale.claims));
    expect(
      staleGate.reasons.some(
        (reason) => reason.code === "CLAIM_APPROVAL_STALE",
      ),
    ).toBe(true);
  });

  it("enforces approvals for non-blockers only in all mode", () => {
    const dir = tempRepo();
    commitAll(dir);
    const high = claim(dir, {
      id: "HIGH",
      severity: "high",
      statement: "The high-severity invariant holds.",
    });
    const allPolicy = policy({
      require: {
        ...policy().require,
        claim_approval: "all",
      },
    });
    const report = evaluateClaimApprovals([high], allPolicy, dir);
    const blocked = evaluateGate(gateInput(high, allPolicy, report.claims));
    expect(
      blocked.reasons.some((reason) => reason.code === "CLAIM_NOT_APPROVED"),
    ).toBe(true);

    const offPolicy = policy({
      require: {
        ...policy().require,
        claim_approval: "off",
      },
    });
    const allowed = evaluateGate(gateInput(high, offPolicy, report.claims));
    expect(
      allowed.reasons.some((reason) => reason.code === "CLAIM_NOT_APPROVED"),
    ).toBe(false);
  });

  it("keeps an approval after an unrelated commit", () => {
    const dir = tempRepo();
    commitAll(dir);
    const value = claim(dir);
    const policyValue = policy();
    createApprovalTag(dir, value, policyValue, {
      approver: "Approver <approver@example.com>",
      sign: false,
    });
    git(dir, ["commit", "--allow-empty", "-qm", "unrelated"]);

    const report = evaluateClaimApprovals([value], policyValue, dir);
    expect(report.claims[0]?.status).toBe("approved");
  });

  it("binds the subject to repository identity and configured paths", () => {
    const dir = tempRepo();
    commitAll(dir);
    writeFileSync(join(dir, "lock.json"), "{}\n");
    const value = claim(dir);
    const basePolicy = policy({
      approvals: {
        verify_command: "true",
        repository_id: "repo-a",
        subject_paths: ["lock.json"],
      },
    });
    const before = computeClaimSubject(value, basePolicy, dir);

    const otherRepo = policy({
      approvals: {
        verify_command: "true",
        repository_id: "repo-b",
        subject_paths: ["lock.json"],
      },
    });
    expect(computeClaimSubject(value, otherRepo, dir).subject_hash).not.toBe(
      before.subject_hash,
    );

    writeFileSync(join(dir, "lock.json"), '{"changed":true}\n');
    expect(computeClaimSubject(value, basePolicy, dir).subject_hash).not.toBe(
      before.subject_hash,
    );
  });

  it("does not throw when a declared source is a directory", () => {
    const dir = tempRepo();
    mkdirSync(join(dir, "sources"), { recursive: true });
    commitAll(dir);
    const value = claim(dir, {
      sources: [{ kind: "code", relation: "implemented_in", path: "sources" }],
    });

    const subject = computeClaimSubject(value, policy(), dir);
    expect(
      subject.artifacts.find((item) => item.path === "sources")?.sha256,
    ).toBeNull();
    expect(subject.complete).toBe(false);
  });

  it("refuses an approval when an opaque check has no declared sources", () => {
    const dir = tempRepo();
    commitAll(dir);
    const value = claim(dir, { check: "npm test", sources: [] });
    const policyValue = policy();
    const subject = computeClaimSubject(value, policyValue, dir);
    expect(subject.complete).toBe(false);
    expect(subject.gaps[0]).toContain("opaque");

    const report = evaluateClaimApprovals([value], policyValue, dir);
    expect(report.claims[0]).toMatchObject({
      status: "proposed",
    });
    expect(report.claims[0]?.reason).toContain("incomplete");
    expect(() =>
      createApprovalTag(dir, value, policyValue, {
        approver: "Approver <approver@example.com>",
        sign: false,
      }),
    ).toThrow(/incomplete/);
  });

  it("renders approval provenance in the review", () => {
    const dir = tempRepo();
    commitAll(dir);
    const value = claim(dir);
    const policyValue = policy();
    createApprovalTag(dir, value, policyValue, {
      approver: "Approver <approver@example.com>",
      sign: false,
    });
    const report = evaluateClaimApprovals([value], policyValue, dir);
    const result = evaluateGate(gateInput(value, policyValue, report.claims));
    const review = renderReview(bundle(value), result);

    expect(review).toContain("## Approvals");
    expect(review).toContain("Approver \\<approver@example.com\\>");
    expect(review).toContain("approved");
  });

  it("does not sign silently without a TTY", async () => {
    const dir = tempRepo();
    mkdirSync(join(dir, ".vouch"), { recursive: true });
    writeFileSync(
      join(dir, ".vouch", "claims.yaml"),
      `version: 1
claims:
  - id: AUTH
    statement: "The auth invariant holds."
    severity: blocker
    owner: human
    always_run: true
    check: "node check.mjs"
    timeout_seconds: 60
`,
    );
    writeFileSync(
      join(dir, ".vouch", "policy.yaml"),
      `version: 1
require:
  severities: [blocker]
  human_owned_blockers: true
  calibration: false
  claim_approval: blockers
approvals:
  repository_id: "test/repo"
`,
    );
    commitAll(dir);
    const descriptor = Object.getOwnPropertyDescriptor(process.stdin, "isTTY");
    Object.defineProperty(process.stdin, "isTTY", {
      value: false,
      configurable: true,
    });
    try {
      await expect(
        claimsApproveCommand({ cwd: dir, claim: "AUTH" }),
      ).rejects.toThrow(/interactive terminal/);
    } finally {
      if (descriptor) Object.defineProperty(process.stdin, "isTTY", descriptor);
      else delete (process.stdin as { isTTY?: boolean }).isTTY;
    }
    expect(git(dir, ["tag", "--list", "vouch-approval/*"]).trim()).toBe("");
  });

  it("creates an approval tag through the CLI with a custom verifier", async () => {
    const dir = tempRepo();
    mkdirSync(join(dir, ".vouch"), { recursive: true });
    writeFileSync(
      join(dir, ".vouch", "claims.yaml"),
      `version: 1
claims:
  - id: AUTH
    statement: "The auth invariant holds."
    severity: blocker
    owner: human
    always_run: true
    check: "node check.mjs"
    timeout_seconds: 60
`,
    );
    writeFileSync(
      join(dir, ".vouch", "policy.yaml"),
      `version: 1
require:
  severities: [blocker]
  human_owned_blockers: true
  calibration: false
  claim_approval: blockers
approvals:
  verify_command: "true"
`,
    );
    commitAll(dir);
    vi.spyOn(console, "log").mockImplementation(() => {});

    expect(await claimsApproveCommand({ cwd: dir, claim: "AUTH" })).toBe(0);
    const tags = git(dir, ["tag", "--list", "vouch-approval/*"]);
    expect(tags.trim().length).toBeGreaterThan(0);
  });
});

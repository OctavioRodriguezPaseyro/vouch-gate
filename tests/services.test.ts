import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { attestCommand } from "../src/commands/attest.js";
import { gateCommand } from "../src/commands/gate.js";
import { initCommand } from "../src/commands/init.js";
import { runCommand } from "../src/commands/run.js";
import { evaluateGate, type GateInput } from "../src/core/gate.js";
import type {
  Claim,
  EvidenceBundle,
  EvidenceClaim,
  GateResult,
  Policy,
} from "../src/schema/index.js";

const dirs: string[] = [];

function git(dir: string, ...args: string[]): void {
  execFileSync("git", args, { cwd: dir, stdio: "ignore" });
}

function tempRepo(): string {
  const dir = mkdtempSync(join(tmpdir(), "vouch-services-"));
  dirs.push(dir);
  initCommand({ cwd: dir });
  git(dir, "init", "-b", "main");
  git(dir, "config", "user.email", "services@example.com");
  git(dir, "config", "user.name", "Services");
  git(dir, "add", "-A");
  git(dir, "commit", "-m", "init");
  return dir;
}

function configure(dir: string, checkCommand: string): void {
  writeFileSync(
    join(dir, ".vouch", "claims.yaml"),
    `version: 1
claims:
  - id: EXAMPLE-001
    statement: "Every example row has an id."
    severity: blocker
    owner: human
    always_run: false
    check: "${checkCommand}"
    timeout_seconds: 60
    requires_services: [mongo]
    artifacts: []
    tags: []
`,
  );
  git(dir, "add", "-A");
  git(dir, "commit", "-m", "configure service claim");
  mkdirSync(join(dir, "src"), { recursive: true });
  writeFileSync(join(dir, "src", "a.ts"), "export const a = 1;\n");
  git(dir, "add", "-A");
  git(dir, "commit", "-m", "add src");
}

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("service-dependent claims", () => {
  const claim: Claim = {
    id: "C1",
    statement: "The check requires mongo to be reachable.",
    severity: "blocker",
    owner: "human",
    always_run: false,
    check: "node check.mjs",
    timeout_seconds: 60,
    requires_services: ["mongo"],
    artifacts: [],
    tags: [],
  };
  const policy: Policy = {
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
    waivers: { enabled: true, max_days: 7, require_approver: true },
  };
  const now = new Date().toISOString();
  const result: EvidenceClaim = {
    id: "C1",
    statement: claim.statement,
    severity: "blocker",
    owner: "human",
    status: "not_applicable",
    code: "SERVICE_UNAVAILABLE",
    summary: "mongo unreachable",
    duration_ms: 1,
    artifacts: [],
    missing_artifacts: [],
  };
  const bundle: EvidenceBundle = {
    schema_version: "1",
    bundle_id: "sha256:test",
    commit: "head",
    base: "base",
    branch: "main",
    task: "T1",
    catalog_hash: "sha256:catalog",
    change_hash: "sha256:change",
    claims: [result],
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
    worktree_dirty: false,
    verdict: "fail",
    started_at: now,
    finished_at: now,
  };
  function gateInput(overrides: Partial<GateInput> = {}): GateInput {
    return {
      bundle,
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
      protectedPaths: [],
      repoRoot: process.cwd(),
      ...overrides,
    };
  }

  it("downgrades SERVICE_UNAVAILABLE only with --allow-missing-services", () => {
    const local = evaluateGate(gateInput({ allowMissingServices: true }));
    expect(local.verdict).toBe("pass");
    expect(
      local.reasons.some((reason) => reason.code === "SERVICE_UNAVAILABLE"),
    ).toBe(true);
    expect(
      local.reasons.some((reason) => reason.code === "BLOCKER_FAILED"),
    ).toBe(false);

    const strict = evaluateGate(gateInput());
    expect(strict.verdict).toBe("fail");
    expect(
      strict.reasons.some((reason) => reason.code === "BLOCKER_FAILED"),
    ).toBe(true);
  });

  it("does not downgrade a generic error", () => {
    const generic = evaluateGate(
      gateInput({
        allowMissingServices: true,
        bundle: {
          ...bundle,
          claims: [{ ...result, code: "CHECK_ERROR" }],
        },
      }),
    );
    expect(generic.verdict).toBe("fail");
  });

  it("applies the local flag end to end and refuses to attest the bundle", async () => {
    const dir = tempRepo();
    writeFileSync(
      join(dir, "check-unavailable.mjs"),
      `process.stdout.write(JSON.stringify({ status: "error", code: "SERVICE_UNAVAILABLE", summary: "mongo unreachable" }));\n`,
    );
    configure(dir, "node check-unavailable.mjs");

    await runCommand({ cwd: dir, base: "HEAD~1" });
    expect(await gateCommand({ cwd: dir })).toBe(3);

    await runCommand({
      cwd: dir,
      base: "HEAD~1",
      allowMissingServices: true,
    });
    expect(await gateCommand({ cwd: dir, allowMissingServices: true })).toBe(0);
    const gate = JSON.parse(
      readFileSync(join(dir, ".vouch", "gate.json"), "utf8"),
    ) as GateResult;
    expect(
      gate.reasons.some((reason) => reason.code === "SERVICE_UNAVAILABLE"),
    ).toBe(true);
    await expect(attestCommand({ cwd: dir })).rejects.toThrow(
      /unavailable services/,
    );
  });
});

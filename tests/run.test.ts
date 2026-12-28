import { execFileSync } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { attestCommand } from "../src/commands/attest.js";
import { gateCommand } from "../src/commands/gate.js";
import { initCommand } from "../src/commands/init.js";
import { runCommand } from "../src/commands/run.js";
import type { EvidenceBundle, GateResult } from "../src/schema/index.js";
import { VERSION } from "../src/version.js";

const dirs: string[] = [];

function tempRepo(): string {
  const dir = mkdtempSync(join(tmpdir(), "vouch-run-"));
  dirs.push(dir);
  initCommand({ cwd: dir });
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: dir, stdio: "ignore" });
  git("init");
  git("config", "user.email", "run@example.com");
  git("config", "user.name", "Run");
  git("add", "-A");
  git("commit", "-m", "init");
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  return dir;
}

function evidence(dir: string): EvidenceBundle {
  return JSON.parse(
    readFileSync(join(dir, ".vouch", "evidence.json"), "utf8"),
  ) as EvidenceBundle;
}

function commitAll(dir: string, message: string): void {
  execFileSync("git", ["add", "-A"], { cwd: dir, stdio: "ignore" });
  execFileSync("git", ["commit", "-m", message], { cwd: dir, stdio: "ignore" });
}

afterEach(() => {
  vi.restoreAllMocks();
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("run budget exclusions", () => {
  it("excludes matching files from the budget and counts them", async () => {
    const dir = tempRepo();
    writeFileSync(
      join(dir, ".vouch", "change.yaml"),
      `version: 1
task: BUDGET-1
scope:
  allow: ["src/**", "data/**"]
  deny: []
claims: [EXAMPLE-001]
`,
    );
    writeFileSync(
      join(dir, ".vouch", "policy.yaml"),
      `version: 1
require:
  severities: [blocker]
  human_owned_blockers: true
  calibration: true
limits:
  max_files: 1
  max_changed_lines: 10
  exclude: ["data/**"]
claim_changes:
  allow_remove: false
  allow_downgrade: false
  allow_change_file: false
waivers:
  enabled: true
  max_days: 7
  require_approver: true
`,
    );
    commitAll(dir, "configure budget");
    mkdirSync(join(dir, "src"), { recursive: true });
    mkdirSync(join(dir, "data"), { recursive: true });
    writeFileSync(join(dir, "src", "a.ts"), "export const a = 1;\n");
    writeFileSync(
      join(dir, "data", "big.json"),
      `${JSON.stringify({ rows: Array.from({ length: 50 }, (_, i) => i) })}\n`,
    );

    await runCommand({ cwd: dir, base: "HEAD" });

    const bundle = evidence(dir);
    expect(bundle.budget.files).toBe(1);
    expect(bundle.budget.tests).toBeUndefined();
    expect(bundle.budget.excluded_files).toBe(1);
    expect(bundle.budget.excluded_lines).toBeGreaterThan(0);
    expect(bundle.budget.ok).toBe(true);
    expect(bundle.scope.violations).toEqual([]);
    expect(bundle.policy_hash).toMatch(/^sha256:/);
    expect(bundle.vouch_version).toBe(VERSION);
  });

  it("keeps the trust base out of the budget but still in scope", async () => {
    const dir = tempRepo();
    mkdirSync(join(dir, ".vouch", "checks"), { recursive: true });
    mkdirSync(join(dir, "src"), { recursive: true });
    writeFileSync(join(dir, "src", "a.ts"), "export const a = 1;\n");
    writeFileSync(
      join(dir, ".vouch", "checks", "new-check.mjs"),
      "export const check = true;\n",
    );

    await runCommand({ cwd: dir, base: "HEAD" });

    const bundle = evidence(dir);
    expect(bundle.budget.files).toBe(1);
    expect(bundle.budget.excluded_files).toBe(1);
    expect(
      bundle.scope.violations.some(
        (violation) => violation.path === ".vouch/checks/new-check.mjs",
      ),
    ).toBe(true);
  });

  it("keeps an excluded file in scope", async () => {
    const dir = tempRepo();
    writeFileSync(
      join(dir, ".vouch", "change.yaml"),
      `version: 1
task: BUDGET-2
scope:
  allow: ["src/**"]
  deny: []
claims: [EXAMPLE-001]
`,
    );
    writeFileSync(
      join(dir, ".vouch", "policy.yaml"),
      `version: 1
require:
  severities: [blocker]
  human_owned_blockers: true
  calibration: true
limits:
  max_files: 20
  max_changed_lines: 600
  exclude: ["data/**"]
claim_changes:
  allow_remove: false
  allow_downgrade: false
  allow_change_file: false
waivers:
  enabled: true
  max_days: 7
  require_approver: true
`,
    );
    commitAll(dir, "configure scope");
    mkdirSync(join(dir, "data"), { recursive: true });
    writeFileSync(join(dir, "data", "big.json"), "{}\n");

    await runCommand({ cwd: dir, base: "HEAD" });

    const bundle = evidence(dir);
    expect(bundle.budget.files).toBe(0);
    expect(bundle.budget.excluded_files).toBe(1);
    expect(
      bundle.scope.violations.some(
        (violation) => violation.path === "data/big.json",
      ),
    ).toBe(true);
  });
});

describe("run test budget", () => {
  function configure(dir: string, testLines: number): void {
    writeFileSync(
      join(dir, ".vouch", "change.yaml"),
      `version: 1
task: TEST-BUDGET
scope:
  allow: ["src/**", "tests/**"]
  deny: []
claims: [EXAMPLE-001]
`,
    );
    writeFileSync(
      join(dir, ".vouch", "policy.yaml"),
      `version: 1
require:
  severities: [blocker]
  human_owned_blockers: true
  calibration: true
limits:
  max_files: 1
  max_changed_lines: 10
  tests:
    include: ["tests/**"]
    max_files: 1
    max_changed_lines: ${testLines}
claim_changes:
  allow_remove: false
  allow_downgrade: false
  allow_change_file: false
waivers:
  enabled: true
  max_days: 7
  require_approver: true
`,
    );
    commitAll(dir, "configure test budget");
  }

  it("counts tests separately from the code budget", async () => {
    const dir = tempRepo();
    configure(dir, 100);
    mkdirSync(join(dir, "src"), { recursive: true });
    mkdirSync(join(dir, "tests"), { recursive: true });
    writeFileSync(join(dir, "src", "a.ts"), "export const a = 1;\n");
    writeFileSync(
      join(dir, "tests", "a.test.ts"),
      "test('a', () => {\n  expect(1).toBe(1);\n  expect(2).toBe(2);\n});\n",
    );
    commitAll(dir, "code and tests");

    await runCommand({ cwd: dir, base: "HEAD~1" });

    const bundle = evidence(dir);
    expect(bundle.budget.files).toBe(1);
    expect(bundle.budget.changed_lines).toBe(1);
    expect(bundle.budget.tests).toEqual({
      max_files: 1,
      files: 1,
      max_changed_lines: 100,
      changed_lines: 4,
      ok: true,
    });
    expect(bundle.budget.ok).toBe(true);
  });

  it("uses the first parent for post-merge evidence", async () => {
    const dir = tempRepo();
    const git = (...args: string[]) =>
      execFileSync("git", args, { cwd: dir, stdio: "ignore" });
    const mainBranch = execFileSync("git", ["branch", "--show-current"], {
      cwd: dir,
      encoding: "utf8",
    }).trim();

    git("checkout", "-b", "feature");
    mkdirSync(join(dir, "src"), { recursive: true });
    writeFileSync(join(dir, "src", "merged.ts"), "export const merged = 1;\n");
    git("add", "-A");
    git("commit", "-m", "feature");
    git("checkout", mainBranch);
    git("merge", "--no-ff", "feature", "-m", "merge feature");

    const head = execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: dir,
      encoding: "utf8",
    }).trim();
    const parent = execFileSync("git", ["rev-parse", "HEAD^1"], {
      cwd: dir,
      encoding: "utf8",
    }).trim();

    await runCommand({ cwd: dir, postMerge: true });
    const bundle = evidence(dir);
    expect(bundle.commit).toBe(head);
    expect(bundle.base).toBe(parent);
    expect(await gateCommand({ cwd: dir, postMerge: true })).toBe(0);
    expect(await attestCommand({ cwd: dir, postMerge: true })).toBe(0);
  });

  it("rejects --post-merge on a single-parent commit without a base", async () => {
    const dir = tempRepo();
    const git = (...args: string[]) =>
      execFileSync("git", args, { cwd: dir, stdio: "ignore" });
    mkdirSync(join(dir, "src"), { recursive: true });
    writeFileSync(join(dir, "src", "single.ts"), "export const single = 1;\n");
    git("add", "-A");
    git("commit", "-m", "squash-like commit");

    await runCommand({ cwd: dir, base: "HEAD~1" });
    expect(await gateCommand({ cwd: dir, expectBase: "HEAD~1" })).toBe(0);

    await expect(runCommand({ cwd: dir, postMerge: true })).rejects.toThrow(
      /one parent/,
    );
    await expect(gateCommand({ cwd: dir, postMerge: true })).rejects.toThrow(
      /one parent/,
    );
    await expect(attestCommand({ cwd: dir, postMerge: true })).rejects.toThrow(
      /one parent/,
    );
  });

  it("accepts an explicit pre-merge base for a rebase", async () => {
    const dir = tempRepo();
    const git = (...args: string[]) =>
      execFileSync("git", args, { cwd: dir, stdio: "ignore" });
    mkdirSync(join(dir, "src"), { recursive: true });
    writeFileSync(
      join(dir, "src", "rebased.ts"),
      "export const rebased = 1;\n",
    );
    git("add", "-A");
    git("commit", "-m", "rebased commit");

    await runCommand({ cwd: dir, postMerge: true, base: "HEAD~1" });
    expect(
      await gateCommand({
        cwd: dir,
        postMerge: true,
        expectBase: "HEAD~1",
      }),
    ).toBe(0);
    expect(
      await attestCommand({
        cwd: dir,
        postMerge: true,
        expectBase: "HEAD~1",
      }),
    ).toBe(0);
  });

  it("fails the gate when a check file changes after the run", async () => {
    const dir = tempRepo();
    await runCommand({ cwd: dir, base: "HEAD" });

    appendFileSync(
      join(dir, ".vouch", "checks", "required-fields.mjs"),
      "\n// changed after the run\n",
    );

    expect(await gateCommand({ cwd: dir })).toBe(1);
    const gate = JSON.parse(
      readFileSync(join(dir, ".vouch", "gate.json"), "utf8"),
    ) as GateResult;
    expect(
      gate.reasons.some((reason) => reason.code === "CHECK_INPUT_CHANGED"),
    ).toBe(true);
  });

  it("marks the bundle dirty when a check writes after the initial status", async () => {
    const dir = tempRepo();
    mkdirSync(join(dir, "src"), { recursive: true });
    writeFileSync(
      join(dir, ".vouch", "checks", "dirty.mjs"),
      `import { writeFileSync } from "node:fs";
writeFileSync("src/generated.txt", "generated\\n");
writeFileSync(process.env.VOUCH_RESULT_FILE, JSON.stringify({ status: "pass", summary: "ok" }));
process.exit(0);
`,
    );
    const claimsPath = join(dir, ".vouch", "claims.yaml");
    writeFileSync(
      claimsPath,
      readFileSync(claimsPath, "utf8").replace(
        "node .vouch/checks/required-fields.mjs",
        "node .vouch/checks/dirty.mjs",
      ),
    );
    commitAll(dir, "dirty check");

    await runCommand({ cwd: dir, base: "HEAD~1" });

    expect(existsSync(join(dir, "src", "generated.txt"))).toBe(true);
    expect(evidence(dir).worktree_dirty).toBe(true);
    expect(await gateCommand({ cwd: dir })).toBe(1);
  });

  it("fails the gate when the test budget is exceeded", async () => {
    const dir = tempRepo();
    configure(dir, 2);
    mkdirSync(join(dir, "tests"), { recursive: true });
    writeFileSync(
      join(dir, "tests", "a.test.ts"),
      "test('a', () => {\n  expect(1).toBe(1);\n  expect(2).toBe(2);\n});\n",
    );
    commitAll(dir, "large test");

    await runCommand({ cwd: dir, base: "HEAD~1" });
    const bundle = evidence(dir);
    expect(bundle.budget.tests?.ok).toBe(false);
    expect(bundle.budget.ok).toBe(false);

    expect(await gateCommand({ cwd: dir })).toBe(1);
    const gate = JSON.parse(
      readFileSync(join(dir, ".vouch", "gate.json"), "utf8"),
    ) as GateResult;
    expect(
      gate.reasons.some((reason) => reason.code === "TEST_BUDGET_EXCEEDED"),
    ).toBe(true);
    expect(
      gate.reasons.some((reason) => reason.code === "BUDGET_EXCEEDED"),
    ).toBe(false);
  });
});

describe("run docs budget", () => {
  it("counts docs separately from code and reports DOCS_BUDGET_EXCEEDED", async () => {
    const dir = tempRepo();
    mkdirSync(join(dir, "docs"), { recursive: true });
    writeFileSync(
      join(dir, ".vouch", "change.yaml"),
      `version: 1
task: DOCS-BUDGET
scope:
  allow: ["src/**", "docs/**", "**/*.md"]
  deny: []
claims: [EXAMPLE-001]
`,
    );
    writeFileSync(
      join(dir, ".vouch", "policy.yaml"),
      `version: 1
require:
  severities: [blocker]
  human_owned_blockers: true
  calibration: true
limits:
  max_files: 1
  max_changed_lines: 10
  exclude: []
  docs:
    include: ["**/*.md", "docs/**"]
    max_files: 2
    max_changed_lines: 20
claim_changes:
  allow_remove: false
  allow_downgrade: false
  allow_change_file: false
waivers:
  enabled: true
  max_days: 7
  require_approver: true
`,
    );
    commitAll(dir, "configure docs budget");
    mkdirSync(join(dir, "src"), { recursive: true });
    writeFileSync(join(dir, "src", "a.ts"), "export const a = 1;\n");
    writeFileSync(
      join(dir, "docs", "roadmap.md"),
      `${Array.from({ length: 40 }, (_, i) => `line ${i}`).join("\n")}\n`,
    );

    await runCommand({ cwd: dir, base: "HEAD~1" });
    const bundle = evidence(dir);
    expect(bundle.budget.files).toBe(1);
    expect(bundle.budget.changed_lines).toBeLessThanOrEqual(10);
    expect(bundle.budget.docs?.ok).toBe(false);
    expect(bundle.budget.ok).toBe(false);

    expect(await gateCommand({ cwd: dir })).toBe(1);
    const gateResult = JSON.parse(
      readFileSync(join(dir, ".vouch", "gate.json"), "utf8"),
    ) as GateResult;
    expect(
      gateResult.reasons.some(
        (reason) => reason.code === "DOCS_BUDGET_EXCEEDED",
      ),
    ).toBe(true);
    expect(
      gateResult.reasons.some((reason) => reason.code === "BUDGET_EXCEEDED"),
    ).toBe(false);
  });
});

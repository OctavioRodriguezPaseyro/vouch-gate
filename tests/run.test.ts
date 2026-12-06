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
import { afterEach, describe, expect, it, vi } from "vitest";
import { initCommand } from "../src/commands/init.js";
import { runCommand } from "../src/commands/run.js";
import type { EvidenceBundle } from "../src/schema/index.js";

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
    expect(bundle.budget.excluded_files).toBe(1);
    expect(bundle.budget.excluded_lines).toBeGreaterThan(0);
    expect(bundle.budget.ok).toBe(true);
    expect(bundle.scope.violations).toEqual([]);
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

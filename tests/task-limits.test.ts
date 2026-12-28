import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { initCommand } from "../src/commands/init.js";
import { validateConfig } from "../src/core/config.js";

const dirs: string[] = [];

function tempRepo(): string {
  const dir = mkdtempSync(join(tmpdir(), "vouch-task-limits-"));
  dirs.push(dir);
  vi.spyOn(console, "log").mockImplementation(() => {});
  initCommand({ cwd: dir, task: "PS-1" });
  return dir;
}

afterEach(() => {
  vi.restoreAllMocks();
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function setLimits(dir: string, text: string): void {
  const path = join(dir, ".vouch", "policy.yaml");
  writeFileSync(path, `${readFileSync(path, "utf8")}${text}\n`);
}

describe("task_limits", () => {
  it("accepts task files within owner-set caps", () => {
    const dir = tempRepo();
    setLimits(
      dir,
      "task_limits:\n  max_scope_patterns: 5\n  max_claims: 3\n  max_tasks: 2\n",
    );
    const { issues } = validateConfig({ cwd: dir });
    expect(issues).toEqual([]);
  });

  it("reports scope, claim, and task count caps", () => {
    const dir = tempRepo();
    writeFileSync(
      join(dir, ".vouch", "changes", "PS-2.yaml"),
      `version: 1
task: PS-2
scope:
  allow: ["src/**", "tests/**", "docs/**", "scripts/**", "tools/**", "data/**"]
  deny: []
claims: [EXAMPLE-001, A, B]
`,
    );
    setLimits(
      dir,
      "task_limits:\n  max_scope_patterns: 2\n  max_claims: 1\n  max_tasks: 1\n",
    );
    const { issues } = validateConfig({ cwd: dir, task: "PS-1" });
    const joined = issues.join("\n");
    expect(joined).toContain("TASK_SCOPE_TOO_BROAD");
    expect(joined).toContain("TASK_TOO_MANY_CLAIMS");
    expect(joined).toContain("TASK_LIMIT_EXCEEDED");
  });
});

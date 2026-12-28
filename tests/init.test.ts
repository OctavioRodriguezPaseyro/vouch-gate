import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { initCommand } from "../src/commands/init.js";

const dirs: string[] = [];

function tempRepo(): string {
  const dir = mkdtempSync(join(tmpdir(), "vouch-init-"));
  dirs.push(dir);
  return dir;
}

afterEach(() => {
  vi.restoreAllMocks();
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("init", () => {
  it("creates a .prettierignore for runtime artifacts", () => {
    const dir = tempRepo();
    vi.spyOn(console, "log").mockImplementation(() => {});
    initCommand({ cwd: dir });
    const ignore = readFileSync(join(dir, ".prettierignore"), "utf8");
    expect(ignore).toContain(".vouch/artifacts/");
    expect(ignore).toContain(".vouch/evidence.json");
  });

  it("warns instead of overwriting an existing .prettierignore", () => {
    const dir = tempRepo();
    writeFileSync(join(dir, ".prettierignore"), "dist/\n");
    const logs: string[] = [];
    vi.spyOn(console, "log").mockImplementation((message) => {
      logs.push(String(message));
    });

    initCommand({ cwd: dir });

    expect(readFileSync(join(dir, ".prettierignore"), "utf8")).toBe("dist/\n");
    expect(logs.join("\n")).toContain("add .vouch/artifacts/");
  });

  it("tells the user to commit before running", () => {
    const dir = tempRepo();
    const logs: string[] = [];
    vi.spyOn(console, "log").mockImplementation((message) => {
      logs.push(String(message));
    });

    initCommand({ cwd: dir });

    const output = logs.join("\n");
    expect(output).toContain("Commit the scaffold before `vouch run`");
    expect(output).toContain("vouch gate --allow-trivial-base");
    expect(output).toContain("vouch gate --allow-dirty --allow-trivial-base");
    expect(output).toContain("CODEOWNERS");
  });

  it("generates a workflow that gates against the PR base", () => {
    const dir = tempRepo();
    vi.spyOn(console, "log").mockImplementation(() => {});
    initCommand({ cwd: dir });

    const workflow = readFileSync(
      join(dir, ".github", "workflows", "vouch.yml"),
      "utf8",
    );
    expect(workflow).toContain("fetch-depth: 0");
    expect(workflow).toContain("git merge-base");
    expect(workflow).toContain("BASE_SHA=");
    expect(workflow).toContain("cannot resolve merge-base");
    expect(workflow).toContain("steps.base.outputs.sha");
    expect(workflow).toContain("vouch run --base");
    expect(workflow).toContain("vouch gate --expect-base");
    expect(workflow).toContain("github.event.pull_request.base.sha");
    expect(workflow).toContain("if: always()");
    expect(workflow).toContain(".vouch/evidence.json");
    expect(workflow).toContain(".vouch/gate.json");
    expect(workflow).toContain("npm ci");
  });

  it("scaffolds a task file under changes/ with --task", () => {
    const dir = tempRepo();
    vi.spyOn(console, "log").mockImplementation(() => {});
    initCommand({ cwd: dir, task: "feat/PS-1" });

    expect(existsSync(join(dir, ".vouch", "change.yaml"))).toBe(false);
    const task = readFileSync(
      join(dir, ".vouch", "changes", "feat", "PS-1.yaml"),
      "utf8",
    );
    expect(task).toContain("task: feat/PS-1");
  });

  it("adds a task to an existing trust base without touching it", () => {
    const dir = tempRepo();
    vi.spyOn(console, "log").mockImplementation(() => {});
    initCommand({ cwd: dir });
    const claims = join(dir, ".vouch", "claims.yaml");
    const policy = join(dir, ".vouch", "policy.yaml");
    const task = join(dir, ".vouch", "changes", "PS-1.yaml");
    writeFileSync(claims, "# owner claims\n");
    writeFileSync(policy, "# owner policy\n");

    initCommand({ cwd: dir, task: "PS-1" });
    expect(readFileSync(task, "utf8")).toContain("task: PS-1");

    writeFileSync(task, "# edited\n");
    expect(() => initCommand({ cwd: dir, task: "PS-1" })).toThrow(
      /already exists/,
    );
    expect(readFileSync(task, "utf8")).toBe("# edited\n");

    initCommand({ cwd: dir, task: "PS-1", force: true });
    expect(readFileSync(task, "utf8")).toContain("task: PS-1");
    expect(readFileSync(claims, "utf8")).toBe("# owner claims\n");
    expect(readFileSync(policy, "utf8")).toBe("# owner policy\n");
  });

  it("rejects an invalid task name", () => {
    const dir = tempRepo();
    for (const name of ["../escape", "a/../../../escape", "a//b", "a/./b"]) {
      expect(() => initCommand({ cwd: dir, task: name })).toThrow(
        /Invalid task name/,
      );
    }
    expect(existsSync(join(dir, "escape.yaml"))).toBe(false);
  });

  it("does not warn when .vouch is already ignored", () => {
    const dir = tempRepo();
    writeFileSync(join(dir, ".prettierignore"), ".vouch/\n");
    const logs: string[] = [];
    vi.spyOn(console, "log").mockImplementation((message) => {
      logs.push(String(message));
    });

    initCommand({ cwd: dir });

    expect(logs.join("\n")).not.toContain("add .vouch/artifacts/");
  });
});

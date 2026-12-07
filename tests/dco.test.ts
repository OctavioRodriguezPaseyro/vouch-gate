import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const script = join(process.cwd(), "scripts", "check-dco.mjs");
const dirs: string[] = [];

function git(dir: string, args: string[]): string {
  const result = spawnSync("git", args, { cwd: dir, encoding: "utf8" });
  if (result.status !== 0) {
    throw new Error(`git ${args.join(" ")} failed: ${result.stderr}`);
  }
  return result.stdout.trim();
}

function tempRepo(): string {
  const dir = mkdtempSync(join(tmpdir(), "vouch-dco-"));
  dirs.push(dir);
  git(dir, ["init", "-q"]);
  git(dir, ["config", "user.name", "DCO Test"]);
  git(dir, ["config", "user.email", "dco@example.com"]);
  git(dir, ["commit", "--allow-empty", "-qm", "base"]);
  return dir;
}

function commit(dir: string, message: string): string {
  git(dir, ["commit", "--allow-empty", "-qm", message]);
  return git(dir, ["rev-parse", "HEAD"]);
}

function check(dir: string, base: string): { status: number; out: string } {
  const result = spawnSync(process.execPath, [script, "--base", base], {
    cwd: dir,
    encoding: "utf8",
  });
  return {
    status: result.status ?? 1,
    out: `${result.stdout}\n${result.stderr}`,
  };
}

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("DCO check", () => {
  it("passes a normal commit with Signed-off-by", () => {
    const dir = tempRepo();
    const base = git(dir, ["rev-parse", "HEAD"]);
    commit(dir, "feature\n\nSigned-off-by: A <a@example.com>");

    expect(check(dir, base).status).toBe(0);
  });

  it("fails a normal commit without Signed-off-by", () => {
    const dir = tempRepo();
    const base = git(dir, ["rev-parse", "HEAD"]);
    commit(dir, "feature");

    const result = check(dir, base);
    expect(result.status).toBe(1);
    expect(result.out).toContain("Missing Signed-off-by");
  });

  it("does not check a synthetic merge outside the branch history", () => {
    const dir = tempRepo();
    const base = git(dir, ["rev-parse", "HEAD"]);
    git(dir, ["checkout", "-qb", "side"]);
    commit(dir, "side\n\nSigned-off-by: A <a@example.com>");
    git(dir, ["checkout", "-q", "-"]);
    git(dir, ["checkout", "-qb", "merge-sim", base]);
    git(dir, ["merge", "--no-ff", "side", "-m", "Merge side into main"]);
    git(dir, ["checkout", "-q", "-"]);

    expect(check(dir, base).status).toBe(0);
  });

  it("checks a manual merge commit on the branch", () => {
    const dir = tempRepo();
    const base = git(dir, ["rev-parse", "HEAD"]);
    git(dir, ["checkout", "-qb", "side"]);
    commit(dir, "side\n\nSigned-off-by: A <a@example.com>");
    git(dir, ["checkout", "-q", "-"]);
    git(dir, [
      "merge",
      "--no-ff",
      "side",
      "-m",
      "Merge side\n\nSigned-off-by: A <a@example.com>",
    ]);

    expect(check(dir, base).status).toBe(0);
  });

  it("fails a manual merge commit without Signed-off-by", () => {
    const dir = tempRepo();
    const base = git(dir, ["rev-parse", "HEAD"]);
    git(dir, ["checkout", "-qb", "side"]);
    commit(dir, "side\n\nSigned-off-by: A <a@example.com>");
    git(dir, ["checkout", "-q", "-"]);
    git(dir, ["merge", "--no-ff", "side", "-m", "Merge side"]);

    const result = check(dir, base);
    expect(result.status).toBe(1);
    expect(result.out).toContain("Missing Signed-off-by");
  });

  it("checks every commit in a series", () => {
    const dir = tempRepo();
    const base = git(dir, ["rev-parse", "HEAD"]);
    commit(dir, "one\n\nSigned-off-by: A <a@example.com>");
    commit(dir, "two");

    const result = check(dir, base);
    expect(result.status).toBe(1);
    expect(result.out).toContain("Missing Signed-off-by");
  });
});

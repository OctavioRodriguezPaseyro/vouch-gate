import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { VouchError } from "../src/core/errors.js";
import { getChangedFiles, getDiffStats, getHead } from "../src/core/git.js";

const dirs: string[] = [];

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "vouch-git-"));
  dirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

async function expectFriendlyGitError(dir: string): Promise<void> {
  try {
    await getHead(dir);
    expect.unreachable("expected getHead to fail");
  } catch (error) {
    expect(error).toBeInstanceOf(VouchError);
    expect((error as VouchError).exitCode).toBe(2);
    expect((error as Error).message).toContain(
      "git repository with at least one commit",
    );
  }
}

describe("git", () => {
  it("explains that a git repository is required", async () => {
    await expectFriendlyGitError(tempDir());
  });

  it("explains that at least one commit is required", async () => {
    const dir = tempDir();
    execFileSync("git", ["init"], { cwd: dir, stdio: "ignore" });
    await expectFriendlyGitError(dir);
  });

  it("counts only the files included in the budget subset", async () => {
    const dir = tempDir();
    const git = (...args: string[]) =>
      execFileSync("git", args, { cwd: dir, stdio: "ignore" });
    git("init");
    git("config", "user.email", "test@example.com");
    git("config", "user.name", "Test");
    writeFileSync(join(dir, "a.txt"), "a\n");
    writeFileSync(join(dir, "b.txt"), "b\n");
    git("add", ".");
    git("commit", "-m", "base");

    writeFileSync(join(dir, "a.txt"), "a2\n");
    writeFileSync(join(dir, "b.txt"), "b2\n");
    const stats = await getDiffStats(dir, "HEAD", ["a.txt"]);
    expect(stats).toEqual({ files: 1, changed_lines: 2 });
  });

  it("includes both paths of a rename in scope and budget", async () => {
    const dir = tempDir();
    const git = (...args: string[]) =>
      execFileSync("git", args, { cwd: dir, stdio: "ignore" });
    git("init");
    git("config", "user.email", "test@example.com");
    git("config", "user.name", "Test");
    mkdirSync(join(dir, "secrets"), { recursive: true });
    writeFileSync(join(dir, "secrets", "key.txt"), "secret\n");
    git("add", ".");
    git("commit", "-m", "base");
    const base = execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: dir,
      encoding: "utf8",
    }).trim();

    mkdirSync(join(dir, "src"), { recursive: true });
    git("mv", "secrets/key.txt", "src/key.txt");
    writeFileSync(join(dir, "src", "key.txt"), "secret\nmore\n");
    git("add", ".");
    git("commit", "-m", "rename");

    const files = await getChangedFiles(dir, base);
    expect(files).toContain("secrets/key.txt");
    expect(files).toContain("src/key.txt");
    const stats = await getDiffStats(dir, base, files);
    expect(stats.files).toBe(2);
    expect(stats.changed_lines).toBeGreaterThanOrEqual(2);
  });
});

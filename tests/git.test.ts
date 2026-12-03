import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { VouchError } from "../src/core/errors.js";
import { getHead } from "../src/core/git.js";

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
});

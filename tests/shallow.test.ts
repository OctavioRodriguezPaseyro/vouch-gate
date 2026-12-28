import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { getBase, getChangedFiles } from "../src/core/git.js";

const dirs: string[] = [];

function git(cwd: string, ...args: string[]) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

function sourceRepo(): string {
  const dir = mkdtempSync(join(tmpdir(), "vouch-shallow-source-"));
  dirs.push(dir);
  git(dir, "init", "-q");
  git(dir, "config", "user.email", "shallow@example.com");
  git(dir, "config", "user.name", "Shallow");
  writeFileSync(join(dir, "README.md"), "source\n");
  git(dir, "add", "-A");
  git(dir, "commit", "-m", "source");
  return dir;
}

function shallowClone(source: string): string {
  const parent = mkdtempSync(join(tmpdir(), "vouch-shallow-clone-"));
  const target = join(parent, "clone");
  git(parent, "clone", "--depth", "1", `file://${source}`, target);
  dirs.push(parent);
  return target;
}

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("shallow clones", () => {
  it("fails base resolution with an actionable error", async () => {
    const clone = shallowClone(sourceRepo());
    await expect(getBase(clone)).rejects.toThrow(/Shallow clone detected/);
    await expect(getBase(clone)).rejects.toThrow(/fetch-depth: 0/);
  });

  it("fails changed-file checks with the same error", async () => {
    const clone = shallowClone(sourceRepo());
    await expect(getChangedFiles(clone, "HEAD")).rejects.toThrow(
      /Shallow clone detected/,
    );
  });
});

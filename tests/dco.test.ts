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
  git(dir, ["config", "user.name", "A"]);
  git(dir, ["config", "user.email", "a@example.com"]);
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

  it("rejects a sign-off outside the final trailer block", () => {
    const dir = tempRepo();
    const base = git(dir, ["rev-parse", "HEAD"]);
    commit(
      dir,
      "feature\n\nSigned-off-by: A <a@example.com>\n\nmore text after the trailer",
    );

    const result = check(dir, base);
    expect(result.status).toBe(1);
    expect(result.out).toContain("final trailer block");
  });

  it("rejects a sign-off email that does not match the author", () => {
    const dir = tempRepo();
    const base = git(dir, ["rev-parse", "HEAD"]);
    commit(dir, "feature\n\nSigned-off-by: Someone <other@example.com>");

    const result = check(dir, base);
    expect(result.status).toBe(1);
    expect(result.out).toContain("does not match the author email");
  });

  it("accepts a co-signed trailer block that includes the author", () => {
    const dir = tempRepo();
    const base = git(dir, ["rev-parse", "HEAD"]);
    commit(
      dir,
      "feature\n\nSigned-off-by: A <a@example.com>\nSigned-off-by: B <b@example.com>",
    );

    expect(check(dir, base).status).toBe(0);
  });

  it("accepts the standard Dependabot sign-off", () => {
    const dir = tempRepo();
    git(dir, ["config", "user.name", "dependabot[bot]"]);
    git(dir, [
      "config",
      "user.email",
      "49699333+dependabot[bot]@users.noreply.github.com",
    ]);
    const base = git(dir, ["rev-parse", "HEAD"]);
    commit(
      dir,
      "chore(deps): bump example\n\nSigned-off-by: dependabot[bot] <support@github.com>",
    );

    expect(check(dir, base).status).toBe(0);
  });

  it("accepts the Dependabot metadata block with an ellipsis marker", () => {
    const dir = tempRepo();
    git(dir, ["config", "user.name", "dependabot[bot]"]);
    git(dir, [
      "config",
      "user.email",
      "49699333+dependabot[bot]@users.noreply.github.com",
    ]);
    const base = git(dir, ["rev-parse", "HEAD"]);
    commit(
      dir,
      `chore(deps): bump example

---
updated-dependencies:
- dependency-name: example
...

Signed-off-by: dependabot[bot] <support@github.com>`,
    );

    expect(check(dir, base).status).toBe(0);
  });

  it("rejects a bot sign-off from an unexpected email", () => {
    const dir = tempRepo();
    git(dir, ["config", "user.name", "dependabot[bot]"]);
    git(dir, [
      "config",
      "user.email",
      "49699333+dependabot[bot]@users.noreply.github.com",
    ]);
    const base = git(dir, ["rev-parse", "HEAD"]);
    commit(
      dir,
      "chore(deps): bump example\n\nSigned-off-by: dependabot[bot] <other@example.com>",
    );

    const result = check(dir, base);
    expect(result.status).toBe(1);
    expect(result.out).toContain("does not match the author email");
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

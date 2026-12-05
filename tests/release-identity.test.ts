import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const check = join(process.cwd(), ".vouch", "checks", "release-identity.mjs");

function run(fixture: string): {
  status: number;
  result: { status: string; code: string };
} {
  const env = { ...process.env };
  delete env.VOUCH_RESULT_FILE;
  env.VOUCH_REPO_ROOT = process.cwd();
  env.VOUCH_FIXTURE = join(
    process.cwd(),
    ".vouch",
    "fixtures",
    "release-identity",
    fixture,
  );
  const result = spawnSync(process.execPath, [check], {
    cwd: process.cwd(),
    env,
    encoding: "utf8",
  });
  return {
    status: result.status ?? 1,
    result: JSON.parse(result.stdout.trim()),
  };
}

describe("release identity check", () => {
  it("passes at the release commit", () => {
    const { status, result } = run("good.json");
    expect(status).toBe(0);
    expect(result.status).toBe("pass");
  });

  it("passes on a feature branch after the release tag", () => {
    const { status, result } = run("feature-branch.json");
    expect(status).toBe(0);
    expect(result.status).toBe("pass");
  });

  it("fails when the release manifest is inconsistent", () => {
    const { status, result } = run("bad.json");
    expect(status).toBe(1);
    expect(result.status).toBe("fail");
    expect(result.code).toBe("RELEASE_IDENTITY_MISMATCH");
  });

  it("fails when the release commit CLI hash does not match", () => {
    const { status, result } = run("bad-cli-hash.json");
    expect(status).toBe(1);
    expect(result.status).toBe("fail");
    expect(result.code).toBe("RELEASE_IDENTITY_MISMATCH");
  });
});

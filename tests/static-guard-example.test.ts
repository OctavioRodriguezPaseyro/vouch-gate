import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const example = join(process.cwd(), "examples", "static-guard");
const check = join(example, ".vouch", "checks", "prod-guard.mjs");

function run(fixture: string): { status: string; code: string } {
  const stdout = execFileSync(process.execPath, [check], {
    cwd: example,
    encoding: "utf8",
    env: { ...process.env, VOUCH_FIXTURE: fixture },
    stdio: ["ignore", "pipe", "pipe"],
  });
  return JSON.parse(stdout) as { status: string; code: string };
}

function runExpectingFail(fixture: string): { status: string; code: string } {
  try {
    execFileSync(process.execPath, [check], {
      cwd: example,
      encoding: "utf8",
      env: { ...process.env, VOUCH_FIXTURE: fixture },
      stdio: ["ignore", "pipe", "pipe"],
    });
    throw new Error(`expected ${fixture} to fail`);
  } catch (error) {
    const result = (error as { stdout?: string }).stdout;
    if (!result) throw error;
    return JSON.parse(result) as { status: string; code: string };
  }
}

describe("static guard example", () => {
  it("passes on an executable guard", () => {
    expect(run(".vouch/fixtures/good.mjs")).toMatchObject({
      status: "pass",
      code: "OK",
    });
  });

  it("fails on a missing guard", () => {
    expect(runExpectingFail(".vouch/fixtures/bad.mjs")).toMatchObject({
      status: "fail",
      code: "GUARD_MISSING",
    });
  });

  it("fails when the guard appears only in comments and strings", () => {
    expect(runExpectingFail(".vouch/fixtures/comment-guard.mjs")).toMatchObject(
      { status: "fail", code: "GUARD_MISSING" },
    );
  });
});

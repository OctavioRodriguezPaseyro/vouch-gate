import { execFileSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { gateCommand } from "../src/commands/gate.js";
import { runCommand } from "../src/commands/run.js";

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

  it("calibrates end-to-end with vouch run/gate on both bad fixtures", async () => {
    const dir = mkdtempSync(join(tmpdir(), "vouch-static-guard-"));
    try {
      cpSync(example, dir, { recursive: true });
      execFileSync("git", ["init", "-b", "main"], {
        cwd: dir,
        stdio: "ignore",
      });
      execFileSync("git", ["config", "user.email", "example@example.com"], {
        cwd: dir,
        stdio: "ignore",
      });
      execFileSync("git", ["config", "user.name", "Example"], {
        cwd: dir,
        stdio: "ignore",
      });
      execFileSync("git", ["add", "-A"], { cwd: dir, stdio: "ignore" });
      execFileSync("git", ["commit", "-m", "base"], {
        cwd: dir,
        stdio: "ignore",
      });
      const base = execFileSync("git", ["rev-parse", "HEAD"], {
        cwd: dir,
        encoding: "utf8",
      }).trim();

      mkdirSync(join(dir, "src"), { recursive: true });
      writeFileSync(
        join(dir, "src", "report.mjs"),
        'assertProdGuard("production");\nexport const ok = true;\n',
      );
      execFileSync("git", ["add", "-A"], { cwd: dir, stdio: "ignore" });
      execFileSync("git", ["commit", "-m", "add report"], {
        cwd: dir,
        stdio: "ignore",
      });

      await runCommand({ cwd: dir, base });
      expect(await gateCommand({ cwd: dir })).toBe(0);
      const bundle = JSON.parse(
        readFileSync(join(dir, ".vouch", "evidence.json"), "utf8"),
      ) as {
        claims: Array<{
          id: string;
          calibration?: {
            status: string;
            cases: Array<{ name: string; status: string; code?: string }>;
          };
        }>;
      };
      const claim = bundle.claims.find((c) => c.id === "PROD-GUARD-001");
      expect(claim?.calibration?.status).toBe("calibrated");
      expect(claim?.calibration?.cases).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ code: "GUARD_MISSING" }),
          expect.objectContaining({ code: "GUARD_MISSING" }),
        ]),
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

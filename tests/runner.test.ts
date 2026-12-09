import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { initCommand } from "../src/commands/init.js";
import { loadConfig } from "../src/core/config.js";
import { runCalibration } from "../src/core/calibration.js";
import { runCheck, type RunContext } from "../src/core/runner.js";

const dirs: string[] = [];

function tempRepo(): { dir: string; context: RunContext } {
  const dir = mkdtempSync(join(tmpdir(), "vouch-runner-"));
  dirs.push(dir);
  initCommand({ cwd: dir });
  const config = loadConfig({ cwd: dir });
  return {
    dir,
    context: {
      repoRoot: dir,
      vouchDir: config.vouchDir,
      commit: "test-commit",
      base: "test-base",
      artifactRoot: join(dir, ".vouch", "artifacts", "test-run"),
    },
  };
}

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("check runner", () => {
  it("runs the scaffold check and captures its artifact", async () => {
    const { dir, context } = tempRepo();
    const config = loadConfig({ cwd: dir });
    const claim = config.claimsFile.claims[0]!;

    const result = await runCheck(claim, context);
    expect(result.status).toBe("pass");
    expect(result.artifacts.some((a) => a.path.endsWith("report.json"))).toBe(
      true,
    );
    expect(result.missing_artifacts).toEqual([]);
  });

  it("passes the changed-files path to checks", async () => {
    const { dir, context } = tempRepo();
    const config = loadConfig({ cwd: dir });
    const claim = config.claimsFile.claims[0]!;
    const changedFiles = join(context.artifactRoot, "changed-files.txt");
    mkdirSync(dirname(changedFiles), { recursive: true });
    writeFileSync(changedFiles, "src/a.ts\ntests/a.test.ts\n");
    writeFileSync(
      join(dir, ".vouch", "checks", "changed.mjs"),
      `import { readFileSync, writeFileSync } from "node:fs";\nconst files = readFileSync(process.env.VOUCH_CHANGED_FILES, "utf8").trim().split("\\n");\nconst ok = files.includes("src/a.ts") && files.includes("tests/a.test.ts");\nconst result = { status: ok ? "pass" : "fail", summary: ok ? "changed files visible" : "changed files missing" };\nwriteFileSync(process.env.VOUCH_RESULT_FILE, JSON.stringify(result));\nprocess.exit(ok ? 0 : 1);\n`,
    );

    const result = await runCheck(
      { ...claim, check: "node .vouch/checks/changed.mjs" },
      { ...context, changedFilesPath: changedFiles },
    );
    expect(result.status).toBe("pass");
  });

  it("applies claim env, expands ${VAR}, and supports ${VAR:-default}", async () => {
    const { dir, context } = tempRepo();
    const config = loadConfig({ cwd: dir });
    const claim = config.claimsFile.claims[0]!;
    writeFileSync(
      join(dir, ".vouch", "checks", "env.mjs"),
      `import { writeFileSync } from "node:fs";
const ok =
  process.env.EXPLICIT === "yes" &&
  process.env.FROM_PARENT === "from-parent" &&
  process.env.DEFAULTED === "fallback" &&
  process.env.OVERRIDDEN === "from-process";
const result = { status: ok ? "pass" : "fail", summary: ok ? "env ok" : "env missing" };
writeFileSync(process.env.VOUCH_RESULT_FILE, JSON.stringify(result));
process.exit(ok ? 0 : 1);
`,
    );
    process.env.VOUCH_TEST_PARENT = "from-parent";
    process.env.VOUCH_TEST_PRESENT = "from-process";
    delete process.env.VOUCH_TEST_ABSENT;

    const result = await runCheck(
      {
        ...claim,
        check: "node .vouch/checks/env.mjs",
        env: {
          EXPLICIT: "yes",
          FROM_PARENT: "${VOUCH_TEST_PARENT}",
          DEFAULTED: "${VOUCH_TEST_ABSENT:-fallback}",
          OVERRIDDEN: "${VOUCH_TEST_PRESENT:-fallback}",
        },
      },
      context,
    );

    delete process.env.VOUCH_TEST_PARENT;
    delete process.env.VOUCH_TEST_PRESENT;
    expect(result.status).toBe("pass");
  });

  it("calibrates the scaffold check against good and bad fixtures", async () => {
    const { dir, context } = tempRepo();
    const config = loadConfig({ cwd: dir });
    const claim = config.claimsFile.claims[0]!;

    const calibration = await runCalibration(claim, context);
    expect(calibration?.status).toBe("calibrated");
    expect(calibration?.good).toBe("pass");
    expect(calibration?.bad).toBe("fail");
  });

  it("requires every bad calibration case to fail", async () => {
    const { dir, context } = tempRepo();
    const config = loadConfig({ cwd: dir });
    const base = config.claimsFile.claims[0]!;
    const claim = {
      ...base,
      calibration: {
        good: base.calibration!.good,
        cases: [
          { name: "missing-id", bad: base.calibration!.bad as string },
          { name: "second-missing-id", bad: base.calibration!.bad as string },
        ],
        runs: 1,
      },
    };

    const calibration = await runCalibration(claim, context);
    expect(calibration?.status).toBe("calibrated");
    expect(calibration?.cases).toHaveLength(2);
    expect(calibration?.cases.every((item) => item.status === "fail")).toBe(
      true,
    );
  });

  it("fails calibration when one bad case passes", async () => {
    const { dir, context } = tempRepo();
    const config = loadConfig({ cwd: dir });
    const base = config.claimsFile.claims[0]!;
    const passingBad = join(dir, ".vouch", "fixtures", "passing-bad.json");
    writeFileSync(
      passingBad,
      JSON.stringify([{ id: "row-1" }, { id: "row-2" }]),
    );
    const claim = {
      ...base,
      calibration: {
        good: base.calibration!.good,
        cases: [
          { name: "missing-id", bad: base.calibration!.bad as string },
          { name: "passing-bad", bad: ".vouch/fixtures/passing-bad.json" },
        ],
        runs: 1,
      },
    };

    const calibration = await runCalibration(claim, context);
    expect(calibration?.status).toBe("uncalibrated");
  });

  it("requires the expected calibration code", async () => {
    const { dir, context } = tempRepo();
    const config = loadConfig({ cwd: dir });
    const base = config.claimsFile.claims[0]!;
    writeFileSync(
      join(dir, ".vouch", "checks", "coded.mjs"),
      `import { readFileSync, writeFileSync } from "node:fs";\nconst data = JSON.parse(readFileSync(process.env.VOUCH_FIXTURE, "utf8"));\nconst bad = data.rows.some((row) => !row.id);\nconst result = { status: bad ? "fail" : "pass", code: bad ? "ROW_ID_MISSING" : "OK", summary: bad ? "missing id" : "ok" };\nwriteFileSync(process.env.VOUCH_RESULT_FILE, JSON.stringify(result));\nprocess.exit(bad ? 1 : 0);\n`,
    );
    writeFileSync(
      join(dir, ".vouch", "fixtures", "coded-good.json"),
      JSON.stringify({ rows: [{ id: "a" }] }),
    );
    writeFileSync(
      join(dir, ".vouch", "fixtures", "coded-bad.json"),
      JSON.stringify({ rows: [{}] }),
    );
    const claim = {
      ...base,
      check: "node .vouch/checks/coded.mjs",
      calibration: {
        good: ".vouch/fixtures/coded-good.json",
        cases: [
          {
            name: "missing-id",
            bad: ".vouch/fixtures/coded-bad.json",
            expect: { code: "ROW_ID_MISSING" },
          },
        ],
        runs: 1,
      },
    };

    const calibration = await runCalibration(claim, context);
    expect(calibration?.status).toBe("calibrated");
    expect(calibration?.cases[0]?.reason_verified).toBe(true);
    expect(calibration?.cases[0]?.code).toBe("ROW_ID_MISSING");
  });

  it("marks a calibration case unverified when the code does not match", async () => {
    const { dir, context } = tempRepo();
    const config = loadConfig({ cwd: dir });
    const base = config.claimsFile.claims[0]!;
    writeFileSync(
      join(dir, ".vouch", "checks", "coded.mjs"),
      `import { readFileSync, writeFileSync } from "node:fs";\nconst data = JSON.parse(readFileSync(process.env.VOUCH_FIXTURE, "utf8"));\nconst bad = data.rows.some((row) => !row.id);\nconst result = { status: bad ? "fail" : "pass", code: bad ? "WRONG_CODE" : "OK", summary: bad ? "missing id" : "ok" };\nwriteFileSync(process.env.VOUCH_RESULT_FILE, JSON.stringify(result));\nprocess.exit(bad ? 1 : 0);\n`,
    );
    writeFileSync(
      join(dir, ".vouch", "fixtures", "coded-good.json"),
      JSON.stringify({ rows: [{ id: "a" }] }),
    );
    writeFileSync(
      join(dir, ".vouch", "fixtures", "coded-bad.json"),
      JSON.stringify({ rows: [{}] }),
    );
    const claim = {
      ...base,
      check: "node .vouch/checks/coded.mjs",
      calibration: {
        good: ".vouch/fixtures/coded-good.json",
        cases: [
          {
            name: "missing-id",
            bad: ".vouch/fixtures/coded-bad.json",
            expect: { code: "ROW_ID_MISSING" },
          },
        ],
        runs: 1,
      },
    };

    const calibration = await runCalibration(claim, context);
    expect(calibration?.status).toBe("unverified");
    expect(calibration?.cases[0]?.reason_verified).toBe(false);
  });

  it("does not let an error satisfy an expected calibration code", async () => {
    const { dir, context } = tempRepo();
    const config = loadConfig({ cwd: dir });
    const base = config.claimsFile.claims[0]!;
    writeFileSync(
      join(dir, ".vouch", "checks", "error-code.mjs"),
      `import { writeFileSync } from "node:fs";\nconst result = { status: "error", code: "ROW_ID_MISSING", summary: "could not run" };\nwriteFileSync(process.env.VOUCH_RESULT_FILE, JSON.stringify(result));\nprocess.exit(2);\n`,
    );
    writeFileSync(
      join(dir, ".vouch", "fixtures", "coded-good.json"),
      JSON.stringify({ rows: [{ id: "a" }] }),
    );
    writeFileSync(
      join(dir, ".vouch", "fixtures", "coded-bad.json"),
      JSON.stringify({ rows: [{}] }),
    );
    const claim = {
      ...base,
      check: "node .vouch/checks/error-code.mjs",
      calibration: {
        good: ".vouch/fixtures/coded-good.json",
        cases: [
          {
            name: "missing-id",
            bad: ".vouch/fixtures/coded-bad.json",
            expect: { code: "ROW_ID_MISSING" },
          },
        ],
        runs: 1,
      },
    };

    const calibration = await runCalibration(claim, context);
    expect(calibration?.status).toBe("error");
    expect(calibration?.cases[0]?.reason_verified).toBe(false);
  });

  it("honors calibration.runs", async () => {
    const { dir, context } = tempRepo();
    const config = loadConfig({ cwd: dir });
    const base = config.claimsFile.claims[0]!;
    writeFileSync(
      join(dir, ".vouch", "checks", "count-runs.mjs"),
      `import { appendFileSync } from "node:fs";\nappendFileSync(process.env.VOUCH_REPO_ROOT + "/.vouch/counter", process.env.VOUCH_MODE + "\\n");\nprocess.exit(process.env.VOUCH_MODE === "calibration_bad" ? 1 : 0);\n`,
    );
    const claim = {
      ...base,
      check: "node .vouch/checks/count-runs.mjs",
      calibration: { ...base.calibration!, runs: 2 },
    };

    const calibration = await runCalibration(claim, context);
    expect(calibration?.status).toBe("calibrated");
    const lines = readFileSync(join(dir, ".vouch", "counter"), "utf8")
      .trim()
      .split("\n");
    expect(lines.filter((line) => line === "calibration_good")).toHaveLength(2);
    expect(lines.filter((line) => line === "calibration_bad")).toHaveLength(2);
  });

  it("detects flaky calibration runs", async () => {
    const { dir, context } = tempRepo();
    const config = loadConfig({ cwd: dir });
    const base = config.claimsFile.claims[0]!;
    writeFileSync(
      join(dir, ".vouch", "checks", "flaky.mjs"),
      `import { readFileSync, writeFileSync } from "node:fs";\nconst file = process.env.VOUCH_REPO_ROOT + "/.vouch/flaky-counter";\nlet count = 0;\ntry { count = Number(readFileSync(file, "utf8")); } catch {}\nwriteFileSync(file, String(count + 1));\nprocess.exit(count % 2 === 0 ? 0 : 1);\n`,
    );
    const claim = {
      ...base,
      check: "node .vouch/checks/flaky.mjs",
      calibration: { ...base.calibration!, runs: 2 },
    };

    const calibration = await runCalibration(claim, context);
    expect(calibration?.status).toBe("error");
    expect(calibration?.good).toBe("error");
    expect(calibration?.good_summary).toContain("flaky across 2 runs");
  });

  it("reports a missing declared artifact", async () => {
    const { dir, context } = tempRepo();
    const config = loadConfig({ cwd: dir });
    const claim = {
      ...config.claimsFile.claims[0]!,
      artifacts: ["does-not-exist.json"],
    };

    const result = await runCheck(claim, context);
    expect(result.missing_artifacts).toEqual(["does-not-exist.json"]);
  });

  it("reads a JSON result from stdout", async () => {
    const { dir, context } = tempRepo();
    const config = loadConfig({ cwd: dir });
    const claim = {
      ...config.claimsFile.claims[0]!,
      check: `node -e "console.log(JSON.stringify({ status: 'pass', summary: 'from stdout' }))"`,
    };

    const result = await runCheck(claim, context);
    expect(result.status).toBe("pass");
    expect(result.summary).toBe("from stdout");
  });

  it("includes stderr when a check fails without a result", async () => {
    const { dir, context } = tempRepo();
    const config = loadConfig({ cwd: dir });
    const claim = {
      ...config.claimsFile.claims[0]!,
      check: `node -e "console.error('boom'); process.exit(1)"`,
    };

    const result = await runCheck(claim, context);
    expect(result.status).toBe("fail");
    expect(result.summary).toContain("boom");
  });

  it("prefers the error line from stderr", async () => {
    const { dir, context } = tempRepo();
    const config = loadConfig({ cwd: dir });
    const claim = {
      ...config.claimsFile.claims[0]!,
      check: `node -e "require('./does-not-exist')"`,
    };

    const result = await runCheck(claim, context);
    expect(result.status).toBe("fail");
    expect(result.summary).toContain("Cannot find module");
  });

  it("treats a result/exit mismatch as an error", async () => {
    const { dir, context } = tempRepo();
    const config = loadConfig({ cwd: dir });
    writeFileSync(
      join(dir, ".vouch", "checks", "mismatch.mjs"),
      `import { writeFileSync } from "node:fs";\nwriteFileSync(process.env.VOUCH_RESULT_FILE, JSON.stringify({ status: "pass", summary: "ok" }));\nprocess.exit(1);\n`,
    );
    const claim = {
      ...config.claimsFile.claims[0]!,
      check: "node .vouch/checks/mismatch.mjs",
    };

    const result = await runCheck(claim, context);
    expect(result.status).toBe("error");
    expect(result.code).toBe("CHECK_RESULT_MISMATCH");
    expect(result.summary).toContain('reported "pass" but exited 1');
  });

  it("reports a timeout as an error", async () => {
    const { dir, context } = tempRepo();
    const config = loadConfig({ cwd: dir });
    const claim = {
      ...config.claimsFile.claims[0]!,
      check: `node -e "setTimeout(() => {}, 5000)"`,
      timeout_seconds: 1,
    };

    const result = await runCheck(claim, context);
    expect(result.status).toBe("error");
    expect(result.code).toBe("CHECK_LAUNCH_ERROR");
    expect(result.summary).toContain("timed out after 1s");
  });

  it("reads a JSON result after leading log output", async () => {
    const { dir, context } = tempRepo();
    const config = loadConfig({ cwd: dir });
    writeFileSync(
      join(dir, ".vouch", "checks", "stdout-fail.mjs"),
      `console.log("starting check");
console.log(JSON.stringify({ status: "fail", code: "REAL_FAILURE", summary: "really failed" }));
process.exit(0);
`,
    );
    const claim = {
      ...config.claimsFile.claims[0]!,
      check: "node .vouch/checks/stdout-fail.mjs",
    };

    const result = await runCheck(claim, context);
    expect(result.status).toBe("error");
    expect(result.code).toBe("CHECK_RESULT_MISMATCH");
    expect(result.summary).toContain("really failed");
  });

  it("accepts a passing JSON result after leading log output", async () => {
    const { dir, context } = tempRepo();
    const config = loadConfig({ cwd: dir });
    writeFileSync(
      join(dir, ".vouch", "checks", "stdout-pass.mjs"),
      `console.log("starting check");
console.log(JSON.stringify({ status: "pass", summary: "fine" }));
process.exit(0);
`,
    );
    const claim = {
      ...config.claimsFile.claims[0]!,
      check: "node .vouch/checks/stdout-pass.mjs",
    };

    const result = await runCheck(claim, context);
    expect(result.status).toBe("pass");
    expect(result.summary).toBe("fine");
  });

  it("treats an invalid result file as an error, not a pass", async () => {
    const { dir, context } = tempRepo();
    const config = loadConfig({ cwd: dir });
    writeFileSync(
      join(dir, ".vouch", "checks", "invalid-result.mjs"),
      `import { writeFileSync } from "node:fs";
writeFileSync(process.env.VOUCH_RESULT_FILE, "{not json");
process.exit(0);
`,
    );
    const claim = {
      ...config.claimsFile.claims[0]!,
      check: "node .vouch/checks/invalid-result.mjs",
    };

    const result = await runCheck(claim, context);
    expect(result.status).toBe("error");
    expect(result.code).toBe("CHECK_RESULT_INVALID");
  });

  it.each([
    ["{}", "empty object"],
    ['{"foo":1}', "object without status"],
  ])("rejects a result file containing %s", async (body) => {
    const { dir, context } = tempRepo();
    const config = loadConfig({ cwd: dir });
    writeFileSync(
      join(dir, ".vouch", "checks", "no-status.mjs"),
      `import { writeFileSync } from "node:fs";
writeFileSync(process.env.VOUCH_RESULT_FILE, ${JSON.stringify(body)});
process.exit(0);
`,
    );
    const claim = {
      ...config.claimsFile.claims[0]!,
      check: "node .vouch/checks/no-status.mjs",
    };

    const result = await runCheck(claim, context);
    expect(result.status).toBe("error");
    expect(result.code).toBe("CHECK_RESULT_INVALID");
    expect(result.summary).toContain("no status");
  });

  it("treats JSON without status on stdout as an error", async () => {
    const { dir, context } = tempRepo();
    const config = loadConfig({ cwd: dir });
    writeFileSync(
      join(dir, ".vouch", "checks", "stdout-no-status.mjs"),
      `console.log(JSON.stringify({ foo: 1 }));
process.exit(0);
`,
    );
    const claim = {
      ...config.claimsFile.claims[0]!,
      check: "node .vouch/checks/stdout-no-status.mjs",
    };

    const result = await runCheck(claim, context);
    expect(result.status).toBe("error");
    expect(result.code).toBe("CHECK_RESULT_INVALID");
  });

  it("ignores JSON log objects before a valid result", async () => {
    const { dir, context } = tempRepo();
    const config = loadConfig({ cwd: dir });
    writeFileSync(
      join(dir, ".vouch", "checks", "stdout-log-and-result.mjs"),
      `console.log(JSON.stringify({ level: "info" }));
console.log(JSON.stringify({ status: "pass", summary: "fine" }));
process.exit(0);
`,
    );
    const claim = {
      ...config.claimsFile.claims[0]!,
      check: "node .vouch/checks/stdout-log-and-result.mjs",
    };

    const result = await runCheck(claim, context);
    expect(result.status).toBe("pass");
    expect(result.summary).toBe("fine");
  });

  it("rejects a result file above the size limit", async () => {
    const { dir, context } = tempRepo();
    const config = loadConfig({ cwd: dir });
    writeFileSync(
      join(dir, ".vouch", "checks", "huge-result.mjs"),
      `import { writeFileSync } from "node:fs";
writeFileSync(process.env.VOUCH_RESULT_FILE, "x".repeat(2 * 1024 * 1024 + 1));
process.exit(0);
`,
    );
    const claim = {
      ...config.claimsFile.claims[0]!,
      check: "node .vouch/checks/huge-result.mjs",
    };

    const result = await runCheck(claim, context);
    expect(result.status).toBe("error");
    expect(result.code).toBe("CHECK_RESULT_TOO_LARGE");
  });

  it("treats malformed JSON on stdout as an error, not a pass", async () => {
    const { dir, context } = tempRepo();
    const config = loadConfig({ cwd: dir });
    writeFileSync(
      join(dir, ".vouch", "checks", "broken-json.mjs"),
      `console.log("starting check");
console.log("{not json");
process.exit(0);
`,
    );
    const claim = {
      ...config.claimsFile.claims[0]!,
      check: "node .vouch/checks/broken-json.mjs",
    };

    const result = await runCheck(claim, context);
    expect(result.status).toBe("error");
    expect(result.code).toBe("CHECK_RESULT_INVALID");
  });

  it("reports a check that cannot start", async () => {
    const { dir, context } = tempRepo();
    const config = loadConfig({ cwd: dir });
    const claim = config.claimsFile.claims[0]!;

    const result = await runCheck(claim, {
      ...context,
      repoRoot: join(dir, "does-not-exist"),
    });
    expect(result.status).toBe("error");
    expect(result.code).toBe("CHECK_LAUNCH_ERROR");
    expect(result.summary).toContain("check failed to run");
  });
});

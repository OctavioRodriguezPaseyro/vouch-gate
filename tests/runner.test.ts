import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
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
});

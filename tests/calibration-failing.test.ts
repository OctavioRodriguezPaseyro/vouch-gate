import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadConfig } from "../src/core/config.js";
import { runCalibration } from "../src/core/calibration.js";
import type { RunContext } from "../src/core/runner.js";

const dirs: string[] = [];

function tempRepo(
  failing: string,
  options: { allowExtra?: boolean } = {},
): string {
  const dir = mkdtempSync(join(tmpdir(), "vouch-failing-"));
  dirs.push(dir);
  mkdirSync(join(dir, ".vouch", "artifacts"), { recursive: true });
  mkdirSync(join(dir, ".vouch", "fixtures"), { recursive: true });
  mkdirSync(join(dir, ".vouch", "checks"), { recursive: true });
  writeFileSync(join(dir, ".vouch", "fixtures", "good.json"), "{}\n");
  writeFileSync(join(dir, ".vouch", "fixtures", "bad.json"), "{}\n");
  writeFileSync(
    join(dir, ".vouch", "checks", "failing.mjs"),
    `import { writeFileSync } from "node:fs";
const bad = process.env.VOUCH_MODE === "calibration_bad";
const result = {
  status: bad ? "fail" : "pass",
  summary: bad ? "two tests failed" : "all tests passed",
  failing: bad ? ${JSON.stringify(failing.split(","))} : []
};
writeFileSync(process.env.VOUCH_RESULT_FILE, JSON.stringify(result));
process.exit(bad ? 1 : 0);
`,
  );
  writeFileSync(
    join(dir, ".vouch", "claims.yaml"),
    `version: 1
claims:
  - id: TEST-001
    statement: "The targeted tests catch the regression."
    severity: blocker
    owner: human
    always_run: true
    check: "node .vouch/checks/failing.mjs"
    calibration:
      good: .vouch/fixtures/good.json
      cases:
        - name: bad
          bad: .vouch/fixtures/bad.json
          expect:
            failing: [suite > test a, suite > test b]${
              options.allowExtra ? "\n            allow_extra: true" : ""
            }
`,
  );
  writeFileSync(
    join(dir, ".vouch", "change.yaml"),
    `version: 1
task: FAILING
scope:
  allow: ["src/**"]
  deny: []
claims: [TEST-001]
`,
  );
  writeFileSync(
    join(dir, ".vouch", "policy.yaml"),
    `version: 1
require:
  severities: [blocker]
  human_owned_blockers: true
  calibration: true
`,
  );
  return dir;
}

function context(dir: string): RunContext {
  return {
    repoRoot: dir,
    vouchDir: join(dir, ".vouch"),
    commit: "test",
    base: "test",
    artifactRoot: join(dir, ".vouch", "artifacts", "test"),
  };
}

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("calibration failing tests", () => {
  it("is calibrated when the exact failing set matches", async () => {
    const dir = tempRepo("suite > test a,suite > test b");
    const config = loadConfig({ cwd: dir });
    const calibration = await runCalibration(
      config.claimsFile.claims[0]!,
      context(dir),
    );
    expect(calibration?.status).toBe("calibrated");
    expect(calibration?.cases[0]?.reason_verified).toBe(true);
  });

  it("is unverified when a required failing test is missing", async () => {
    const dir = tempRepo("suite > test a");
    const config = loadConfig({ cwd: dir });
    const calibration = await runCalibration(
      config.claimsFile.claims[0]!,
      context(dir),
    );
    expect(calibration?.status).toBe("unverified");
    expect(calibration?.cases[0]?.reason_verified).toBe(false);
    expect(calibration?.cases[0]?.summary).toContain(
      "observed [suite > test a]",
    );
  });

  it("is unverified when an unexpected test fails", async () => {
    const dir = tempRepo("suite > test a,suite > test b,suite > test c");
    const config = loadConfig({ cwd: dir });
    const calibration = await runCalibration(
      config.claimsFile.claims[0]!,
      context(dir),
    );
    expect(calibration?.status).toBe("unverified");
    expect(calibration?.cases[0]?.reason_verified).toBe(false);
    expect(calibration?.cases[0]?.summary).toContain("suite > test c");
  });

  it("allows extra failures when allow_extra is explicit", async () => {
    const dir = tempRepo("suite > test a,suite > test b,suite > test c", {
      allowExtra: true,
    });
    const config = loadConfig({ cwd: dir });
    const calibration = await runCalibration(
      config.claimsFile.claims[0]!,
      context(dir),
    );
    expect(calibration?.status).toBe("calibrated");
    expect(calibration?.cases[0]?.reason_verified).toBe(true);
  });

  it("accepts Jest fullName spaces for a > separated expectation", async () => {
    const dir = tempRepo("suite test a,suite test b");
    const config = loadConfig({ cwd: dir });
    const calibration = await runCalibration(
      config.claimsFile.claims[0]!,
      context(dir),
    );
    expect(calibration?.status).toBe("calibrated");
    expect(calibration?.cases[0]?.reason_verified).toBe(true);
  });
});

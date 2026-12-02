import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { initCommand } from "../src/commands/init.js";
import { validateCommand } from "../src/commands/validate.js";

const dirs: string[] = [];

function tempRepo(): string {
  const dir = mkdtempSync(join(tmpdir(), "vouch-validate-"));
  dirs.push(dir);
  initCommand({ cwd: dir });
  return dir;
}

function captureLogs(): { output: () => string; restore: () => void } {
  const lines: string[] = [];
  const spy = vi
    .spyOn(console, "log")
    .mockImplementation((...args: unknown[]) => {
      lines.push(args.join(" "));
    });
  return {
    output: () => lines.join("\n"),
    restore: () => spy.mockRestore(),
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("vouch validate", () => {
  it("reports calibration as configured, not as an executed result", () => {
    const dir = tempRepo();
    const logs = captureLogs();

    const code = validateCommand({ cwd: dir });
    const output = logs.output();
    logs.restore();

    expect(code).toBe(0);
    expect(output).toContain(
      "calibration: 1 configured (run `vouch run` to execute)",
    );
    expect(output).not.toMatch(/calibrated|verified/i);
  });

  it("does not count a claim without a calibration block", () => {
    const dir = tempRepo();
    const claimsPath = join(dir, ".vouch", "claims.yaml");
    writeFileSync(
      claimsPath,
      readFileSync(claimsPath, "utf8").replace(
        /\n    calibration:\n(?:      .*\n)+/,
        "\n",
      ),
    );

    const logs = captureLogs();
    const code = validateCommand({ cwd: dir });
    const output = logs.output();
    logs.restore();

    expect(code).toBe(0);
    expect(output).toContain("calibration: 0 configured");
    expect(output).not.toMatch(/calibrated|verified/i);
  });
});

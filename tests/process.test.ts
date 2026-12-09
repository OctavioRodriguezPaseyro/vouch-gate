import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runProcess } from "../src/core/process.js";

const dirs: string[] = [];

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("runProcess", () => {
  it("kills descendants when the timeout expires", async () => {
    const dir = mkdtempSync(join(tmpdir(), "vouch-process-"));
    dirs.push(dir);
    writeFileSync(
      join(dir, "hanging-child.cjs"),
      `const { spawn } = require("node:child_process");
spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], {
  stdio: "inherit",
});
setInterval(() => {}, 1000);
`,
    );

    const started = Date.now();
    const result = await runProcess(process.execPath, ["hanging-child.cjs"], {
      cwd: dir,
      timeoutMs: 300,
    });
    const elapsed = Date.now() - started;

    expect(result.timedOut).toBe(true);
    expect(elapsed).toBeLessThan(5000);
  });
});

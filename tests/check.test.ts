import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkCommand } from "../src/commands/check.js";
import { initCommand } from "../src/commands/init.js";

const dirs: string[] = [];

function tempRepo(): string {
  const dir = mkdtempSync(join(tmpdir(), "vouch-check-"));
  dirs.push(dir);
  initCommand({ cwd: dir });
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: dir, stdio: "ignore" });
  git("init");
  git("config", "user.email", "check@example.com");
  git("config", "user.name", "Check");
  git("add", "-A");
  git("commit", "-m", "init");
  mkdirSync(join(dir, "src"), { recursive: true });
  writeFileSync(join(dir, "src", "a.ts"), "export const a = 1;\n");
  git("add", "-A");
  git("commit", "-m", "feature");
  return dir;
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

describe("vouch check", () => {
  it("runs and gates in one step", async () => {
    const dir = tempRepo();
    expect(await checkCommand({ cwd: dir, base: "HEAD~1" })).toBe(0);
    expect(existsSync(join(dir, ".vouch", "evidence.json"))).toBe(true);
    expect(existsSync(join(dir, ".vouch", "gate.json"))).toBe(true);
  });

  it("prints a combined JSON object on stdout", async () => {
    const dir = tempRepo();
    const logs: string[] = [];
    vi.mocked(console.log).mockImplementation((message) => {
      logs.push(String(message));
    });

    expect(await checkCommand({ cwd: dir, base: "HEAD~1", json: true })).toBe(
      0,
    );
    const payload = JSON.parse(logs.join("\n")) as {
      bundle: { commit: string; verdict: string };
      gate: { verdict: string };
    };
    const head = execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: dir,
      encoding: "utf8",
    }).trim();
    expect(payload.bundle.commit).toBe(head);
    expect(payload.bundle.verdict).toBe("pass");
    expect(payload.gate.verdict).toBe("pass");
  });
});

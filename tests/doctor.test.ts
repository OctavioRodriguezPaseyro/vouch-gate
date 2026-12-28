import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { doctorCommand } from "../src/commands/doctor.js";
import { gateCommand } from "../src/commands/gate.js";
import { runCommand } from "../src/commands/run.js";
import { initCommand } from "../src/commands/init.js";
import { validateConfig } from "../src/core/config.js";

const dirs: string[] = [];

function git(dir: string, ...args: string[]): void {
  execFileSync("git", args, { cwd: dir, stdio: "ignore" });
}

function tempRepo(): string {
  const dir = mkdtempSync(join(tmpdir(), "vouch-doctor-"));
  dirs.push(dir);
  initCommand({ cwd: dir });
  git(dir, "init", "-b", "main");
  git(dir, "config", "user.email", "doctor@example.com");
  git(dir, "config", "user.name", "Doctor");
  git(dir, "add", "-A");
  git(dir, "commit", "-m", "init");
  return dir;
}

function setPolicy(dir: string, protectedPaths: string[]): void {
  const path = join(dir, ".vouch", "policy.yaml");
  const content = readFileSync(path, "utf8");
  writeFileSync(
    path,
    content.replace(
      /protected_paths: \[\]/,
      `protected_paths: [${protectedPaths.map((item) => `"${item}"`).join(", ")}]`,
    ),
  );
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

describe("vouch doctor and protected_paths", () => {
  it("warns about CI entrypoints that are not protected", async () => {
    const dir = tempRepo();
    mkdirSync(join(dir, "tools"), { recursive: true });
    mkdirSync(join(dir, "deploy", "scripts"), { recursive: true });
    writeFileSync(
      join(dir, "tools", "ci.sh"),
      "#!/bin/sh\nvouch gate --post-merge\n",
    );
    writeFileSync(
      join(dir, "deploy", "scripts", "verify.sh"),
      "#!/bin/sh\nvouch verify --notes-ref refs/notes/vouch\n",
    );
    git(dir, "add", "-A");
    git(dir, "commit", "-m", "add ci scripts");

    expect(await doctorCommand({ cwd: dir, json: true, strict: true })).toBe(1);
    expect(await doctorCommand({ cwd: dir, json: true })).toBe(0);
  });

  it("passes in strict mode when all entrypoints are declared", async () => {
    const dir = tempRepo();
    mkdirSync(join(dir, "tools"), { recursive: true });
    writeFileSync(join(dir, "tools", "ci.sh"), "#!/bin/sh\nvouch gate\n");
    setPolicy(dir, ["tools/ci.sh"]);
    git(dir, "add", "-A");
    git(dir, "commit", "-m", "protect ci");

    expect(await doctorCommand({ cwd: dir, json: true, strict: true })).toBe(0);
  });

  it("rejects a scope that would allow a protected CI entrypoint", async () => {
    const dir = tempRepo();
    setPolicy(dir, ["tools/ci.sh"]);
    writeFileSync(
      join(dir, ".vouch", "change.yaml"),
      `version: 1
task: EXAMPLE-1
scope:
  allow: ["src/**", "tools/**"]
  deny: []
claims: [EXAMPLE-001]
`,
    );
    const { issues } = validateConfig({ cwd: dir });
    expect(issues.join("\n")).toContain("protected path tools/ci.sh");

    await runCommand({ cwd: dir, base: "HEAD" });
    expect(await gateCommand({ cwd: dir })).toBe(1);
    const gate = JSON.parse(
      readFileSync(join(dir, ".vouch", "gate.json"), "utf8"),
    ) as { reasons: Array<{ code: string }> };
    expect(
      gate.reasons.some((reason) => reason.code === "PROTECTED_SCOPE"),
    ).toBe(true);
  });

  it("rejects a scope waiver covering a policy-protected CI entrypoint", () => {
    const dir = tempRepo();
    setPolicy(dir, ["tools/ci.sh"]);
    writeFileSync(
      join(dir, ".vouch", "waivers.yaml"),
      `version: 1
waivers:
  - id: W-CI
    kind: scope
    paths: ["tools/**"]
    reason: "Attempt to waive CI entrypoint."
    approver: "owner"
    created_at: "2026-12-27T00:00:00Z"
    expires_at: "2027-01-03T00:00:00Z"
`,
    );
    const { issues } = validateConfig({ cwd: dir });
    expect(issues.join("\n")).toContain(
      "would cover protected path tools/ci.sh",
    );
  });
});

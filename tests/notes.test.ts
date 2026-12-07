import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { attestCommand } from "../src/commands/attest.js";
import { verifyCommand } from "../src/commands/verify.js";
import { buildBundle, writeBundle } from "../src/core/bundle.js";
import type { EvidenceBundle, EvidenceClaim } from "../src/schema/index.js";

const dirs: string[] = [];

function git(dir: string, ...args: string[]): string {
  return execFileSync("git", args, {
    cwd: dir,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
}

function tempRepo(): string {
  const dir = mkdtempSync(join(tmpdir(), "vouch-notes-"));
  dirs.push(dir);
  git(dir, "init", "-b", "main");
  git(dir, "config", "user.email", "notes@example.com");
  git(dir, "config", "user.name", "Notes");
  mkdirSync(join(dir, ".vouch"), { recursive: true });
  writeFileSync(
    join(dir, ".vouch", "claims.yaml"),
    `version: 1
claims:
  - id: C1
    statement: "The evidence is commit-bound."
    severity: blocker
    owner: human
    check: "true"
    timeout_seconds: 60
    tags: []
`,
  );
  writeFileSync(
    join(dir, ".vouch", "policy.yaml"),
    `version: 1
require:
  severities: [blocker]
  human_owned_blockers: true
  calibration: false
limits:
  max_files: 20
  max_changed_lines: 600
  max_bundle_age_hours: 24
  exclude: []
claim_changes:
  allow_remove: false
  allow_downgrade: false
  allow_change_file: false
waivers:
  enabled: true
  max_days: 7
  require_approver: true
`,
  );
  writeFileSync(
    join(dir, ".vouch", "change.yaml"),
    `version: 1
task: NOTES
scope:
  allow: ["src/**"]
  deny: []
claims: [C1]
`,
  );
  writeFileSync(join(dir, "seed"), "seed\n");
  git(dir, "add", "-A");
  git(dir, "commit", "-m", "base");
  return dir;
}

function passClaim(): EvidenceClaim {
  return {
    id: "C1",
    statement: "The evidence is commit-bound.",
    severity: "blocker",
    owner: "human",
    status: "pass",
    summary: "ok",
    duration_ms: 1,
    artifacts: [],
    missing_artifacts: [],
  };
}

function bundleFor(
  dir: string,
  overrides: Partial<Parameters<typeof buildBundle>[0]> = {},
): EvidenceBundle {
  const head = git(dir, "rev-parse", "HEAD");
  return buildBundle({
    commit: head,
    base: head,
    branch: "main",
    task: "NOTES",
    catalogHash: "sha256:catalog",
    changeHash: "sha256:change",
    claims: [passClaim()],
    scope: { allowed: ["src/**"], actual: [], violations: [] },
    budget: {
      max_files: 20,
      files: 0,
      max_changed_lines: 600,
      changed_lines: 0,
      ok: true,
    },
    trustedBase: [],
    assumptions: [],
    notCovered: [],
    worktreeDirty: false,
    startedAt: "2026-12-07T00:00:00.000Z",
    finishedAt: "2026-12-07T00:00:01.000Z",
    ...overrides,
  });
}

function writeLocalBundle(dir: string, bundle: EvidenceBundle): void {
  writeBundle(join(dir, ".vouch", "evidence.json"), bundle);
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

describe("git notes attestation", () => {
  it("attests and verifies a passing bundle", async () => {
    const dir = tempRepo();
    writeLocalBundle(dir, bundleFor(dir));
    expect(await attestCommand({ cwd: dir })).toBe(0);
    expect(
      await verifyCommand({ cwd: dir, notesRef: "refs/notes/vouch" }),
    ).toBe(0);
  });

  it("fails verification when the note is missing", async () => {
    const dir = tempRepo();
    expect(
      await verifyCommand({ cwd: dir, notesRef: "refs/notes/vouch" }),
    ).toBe(5);
  });

  it("fails verification when the note is tampered", async () => {
    const dir = tempRepo();
    writeLocalBundle(dir, bundleFor(dir));
    await attestCommand({ cwd: dir });
    git(
      dir,
      "notes",
      "--ref",
      "refs/notes/vouch",
      "add",
      "-f",
      "-m",
      "{}",
      "HEAD",
    );
    expect(
      await verifyCommand({ cwd: dir, notesRef: "refs/notes/vouch" }),
    ).toBe(5);
  });

  it("fails verification when the target commit differs", async () => {
    const dir = tempRepo();
    writeLocalBundle(dir, bundleFor(dir));
    await attestCommand({ cwd: dir });
    writeFileSync(join(dir, "next"), "next\n");
    git(dir, "add", "-A");
    git(dir, "commit", "-m", "next");
    expect(
      await verifyCommand({
        cwd: dir,
        notesRef: "refs/notes/vouch",
        commit: "HEAD",
      }),
    ).toBe(5);
  });

  it("fails verification when the local bundle differs from the note", async () => {
    const dir = tempRepo();
    writeLocalBundle(dir, bundleFor(dir));
    await attestCommand({ cwd: dir });
    writeLocalBundle(
      dir,
      bundleFor(dir, {
        claims: [{ ...passClaim(), summary: "different" }],
      }),
    );
    expect(
      await verifyCommand({ cwd: dir, notesRef: "refs/notes/vouch" }),
    ).toBe(5);
  });

  it("refuses to attest a failed bundle", async () => {
    const dir = tempRepo();
    writeLocalBundle(
      dir,
      bundleFor(dir, {
        claims: [{ ...passClaim(), status: "fail", summary: "failed" }],
      }),
    );
    await expect(attestCommand({ cwd: dir })).rejects.toThrow(
      /Refusing to attest a failed/,
    );
  });
});

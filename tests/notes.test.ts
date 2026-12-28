import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { attestCommand } from "../src/commands/attest.js";
import { verifyCommand } from "../src/commands/verify.js";
import { buildBundle, writeBundle } from "../src/core/bundle.js";
import { readNote, writeNote } from "../src/core/notes.js";
import type {
  EvidenceBundle,
  EvidenceClaim,
  GateResult,
} from "../src/schema/index.js";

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
    always_run: false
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
  writeFileSync(join(dir, "working"), "working\n");
  git(dir, "add", "-A");
  git(dir, "commit", "-m", "working");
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
  const base = git(dir, "rev-list", "--max-parents=0", "HEAD");
  return buildBundle({
    commit: head,
    base,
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

function writeLocalGate(
  dir: string,
  bundle: EvidenceBundle,
  overrides: Partial<GateResult> = {},
): void {
  const gate: GateResult = {
    verdict: "pass",
    reasons: [],
    checked_at: "2026-12-07T00:00:02.000Z",
    bundle_id: bundle.bundle_id,
    ...overrides,
  };
  writeFileSync(join(dir, ".vouch", "gate.json"), JSON.stringify(gate));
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
  it("attests and verifies a passing bundle with its gate result", async () => {
    const dir = tempRepo();
    const bundle = bundleFor(dir);
    writeLocalBundle(dir, bundle);
    writeLocalGate(dir, bundle);
    expect(await attestCommand({ cwd: dir })).toBe(0);
    expect(
      await verifyCommand({ cwd: dir, notesRef: "refs/notes/vouch" }),
    ).toBe(0);
  });

  it("verifies every attested commit since a ref", async () => {
    const dir = tempRepo();
    const root = git(dir, "rev-list", "--max-parents=0", "HEAD");

    let bundle = bundleFor(dir);
    writeLocalBundle(dir, bundle);
    writeLocalGate(dir, bundle);
    expect(await attestCommand({ cwd: dir })).toBe(0);

    writeFileSync(join(dir, "next"), "next\n");
    git(dir, "add", "-A");
    git(dir, "commit", "-m", "next");
    bundle = bundleFor(dir);
    writeLocalBundle(dir, bundle);
    writeLocalGate(dir, bundle);
    expect(await attestCommand({ cwd: dir })).toBe(0);

    expect(
      await verifyCommand({
        cwd: dir,
        notesRef: "refs/notes/vouch",
        since: root,
      }),
    ).toBe(0);
    expect(
      await verifyCommand({
        cwd: dir,
        notesRef: "refs/notes/vouch",
        since: "HEAD~1",
      }),
    ).toBe(0);
    expect(
      await verifyCommand({
        cwd: dir,
        notesRef: "refs/notes/vouch",
        since: "HEAD",
      }),
    ).toBe(0);
  });

  it("fails a range when an intermediate commit has no note", async () => {
    const dir = tempRepo();
    const root = git(dir, "rev-list", "--max-parents=0", "HEAD");
    writeFileSync(join(dir, "next"), "next\n");
    git(dir, "add", "-A");
    git(dir, "commit", "-m", "next");

    const bundle = bundleFor(dir);
    writeLocalBundle(dir, bundle);
    writeLocalGate(dir, bundle);
    expect(await attestCommand({ cwd: dir })).toBe(0);

    expect(
      await verifyCommand({
        cwd: dir,
        notesRef: "refs/notes/vouch",
        since: root,
      }),
    ).toBe(5);
  });

  it("rejects a --since ref that is not an ancestor of HEAD", async () => {
    const dir = tempRepo();
    git(dir, "checkout", "-b", "other");
    writeFileSync(join(dir, "other"), "other\n");
    git(dir, "add", "-A");
    git(dir, "commit", "-m", "other");
    const other = git(dir, "rev-parse", "HEAD");
    git(dir, "checkout", "main");

    expect(
      await verifyCommand({
        cwd: dir,
        notesRef: "refs/notes/vouch",
        since: other,
      }),
    ).toBe(5);
  });

  it("fails note verification when the base does not match --expect-base", async () => {
    const dir = tempRepo();
    const bundle = bundleFor(dir);
    writeLocalBundle(dir, bundle);
    writeLocalGate(dir, bundle);
    expect(await attestCommand({ cwd: dir })).toBe(0);

    expect(
      await verifyCommand({
        cwd: dir,
        notesRef: "refs/notes/vouch",
        expectBase: "HEAD",
      }),
    ).toBe(5);
    expect(
      await verifyCommand({
        cwd: dir,
        notesRef: "refs/notes/vouch",
        expectBase: bundle.base,
      }),
    ).toBe(0);
  });

  it("fails local verification when the base does not match --expect-base", async () => {
    const dir = tempRepo();
    const bundle = bundleFor(dir);
    writeLocalBundle(dir, bundle);

    expect(await verifyCommand({ cwd: dir, expectBase: "HEAD" })).toBe(5);
    expect(await verifyCommand({ cwd: dir, expectBase: bundle.base })).toBe(0);
  });

  it("refuses to attest a trivial base", async () => {
    const dir = tempRepo();
    const head = git(dir, "rev-parse", "HEAD");
    const bundle = bundleFor(dir, { base: head });
    writeLocalBundle(dir, bundle);
    writeLocalGate(dir, bundle);
    await expect(attestCommand({ cwd: dir })).rejects.toThrow(
      /base equals its commit/,
    );
  });

  it("refuses to attest a base other than the expected one", async () => {
    const dir = tempRepo();
    const bundle = bundleFor(dir);
    writeLocalBundle(dir, bundle);
    writeLocalGate(dir, bundle);
    await expect(
      attestCommand({ cwd: dir, expectBase: "HEAD" }),
    ).rejects.toThrow(/expected base/);
  });

  it("refuses to attest without a gate result", async () => {
    const dir = tempRepo();
    writeLocalBundle(dir, bundleFor(dir));
    await expect(attestCommand({ cwd: dir })).rejects.toThrow(
      /Gate result not found/,
    );
  });

  it("refuses to attest a failed gate result", async () => {
    const dir = tempRepo();
    const bundle = bundleFor(dir);
    writeLocalBundle(dir, bundle);
    writeLocalGate(dir, bundle, {
      verdict: "fail",
      reasons: [
        {
          code: "UNCALIBRATED_CHECK",
          severity: "blocker",
          claim_id: "C1",
          message: "not calibrated",
        },
      ],
    });
    await expect(attestCommand({ cwd: dir })).rejects.toThrow(
      /gate result is not a pass/,
    );
  });

  it("refuses to attest a gate result for another bundle", async () => {
    const dir = tempRepo();
    const bundle = bundleFor(dir);
    writeLocalBundle(dir, bundle);
    writeLocalGate(dir, bundle, { bundle_id: "sha256:other" });
    await expect(attestCommand({ cwd: dir })).rejects.toThrow(
      /belongs to sha256:other/,
    );
  });

  it("fails verification when the note is missing", async () => {
    const dir = tempRepo();
    expect(
      await verifyCommand({ cwd: dir, notesRef: "refs/notes/vouch" }),
    ).toBe(5);
  });

  it("fails verification when the note is tampered", async () => {
    const dir = tempRepo();
    const bundle = bundleFor(dir);
    writeLocalBundle(dir, bundle);
    writeLocalGate(dir, bundle);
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

  it("fails verification when the attested gate result is changed", async () => {
    const dir = tempRepo();
    const bundle = bundleFor(dir);
    writeLocalBundle(dir, bundle);
    writeLocalGate(dir, bundle);
    await attestCommand({ cwd: dir });
    const head = git(dir, "rev-parse", "HEAD");
    const note = JSON.parse(
      (await readNote(dir, "refs/notes/vouch", head)) ?? "{}",
    ) as { gate: GateResult };
    note.gate.verdict = "fail";
    await writeNote(dir, "refs/notes/vouch", head, JSON.stringify(note));
    expect(
      await verifyCommand({ cwd: dir, notesRef: "refs/notes/vouch" }),
    ).toBe(5);
  });

  it("fails verification when the target commit differs", async () => {
    const dir = tempRepo();
    const bundle = bundleFor(dir);
    writeLocalBundle(dir, bundle);
    writeLocalGate(dir, bundle);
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
    const bundle = bundleFor(dir);
    writeLocalBundle(dir, bundle);
    writeLocalGate(dir, bundle);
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

  it("verifies notes without local Vouch configuration", async () => {
    const dir = tempRepo();
    const bundle = bundleFor(dir);
    writeLocalBundle(dir, bundle);
    writeLocalGate(dir, bundle);
    await attestCommand({ cwd: dir });
    git(dir, "mv", ".vouch", ".vouch-hidden");
    expect(
      await verifyCommand({ cwd: dir, notesRef: "refs/notes/vouch" }),
    ).toBe(0);
    git(dir, "mv", ".vouch-hidden", ".vouch");
  });

  it("rejects a legacy note without a gate result", async () => {
    const dir = tempRepo();
    const head = git(dir, "rev-parse", "HEAD");
    await writeNote(
      dir,
      "refs/notes/vouch",
      head,
      JSON.stringify(bundleFor(dir)),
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

describe("verify --since claim continuity", () => {
  function attestWithCatalog(dir: string, catalogHash: string): void {
    const bundle = bundleFor(dir, { catalogHash });
    writeLocalBundle(dir, bundle);
    writeLocalGate(dir, bundle);
  }

  it("accepts a range where the catalog hash is constant", async () => {
    const dir = tempRepo();
    const since = git(dir, "rev-parse", "HEAD");
    attestWithCatalog(dir, "sha256:catalog");
    await attestCommand({ cwd: dir });
    writeFileSync(join(dir, "one"), "one\n");
    git(dir, "add", "-A");
    git(dir, "commit", "-m", "one");
    attestWithCatalog(dir, "sha256:catalog");
    await attestCommand({ cwd: dir });

    expect(
      await verifyCommand({
        cwd: dir,
        since,
        notesRef: "refs/notes/vouch",
      }),
    ).toBe(0);
  });

  it("rejects a claim deleted in an intermediate commit and restored later", async () => {
    const dir = tempRepo();
    const since = git(dir, "rev-parse", "HEAD");
    attestWithCatalog(dir, "sha256:catalog");
    await attestCommand({ cwd: dir });

    writeFileSync(join(dir, "one"), "one\n");
    git(dir, "add", "-A");
    git(dir, "commit", "-m", "one");
    attestWithCatalog(dir, "sha256:catalog-without-claim");
    await attestCommand({ cwd: dir });

    writeFileSync(join(dir, "two"), "two\n");
    git(dir, "add", "-A");
    git(dir, "commit", "-m", "two");
    attestWithCatalog(dir, "sha256:catalog");
    await attestCommand({ cwd: dir });

    const errors: string[] = [];
    vi.spyOn(console, "error").mockImplementation((message) => {
      errors.push(String(message));
    });
    expect(
      await verifyCommand({
        cwd: dir,
        since,
        notesRef: "refs/notes/vouch",
      }),
    ).toBe(5);
    expect(errors.join("\n")).toContain("CLAIM_CATALOG_CHANGED_IN_RANGE");
  });
});

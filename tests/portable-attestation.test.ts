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
import { attestCommand } from "../src/commands/attest.js";
import { overrideCommand } from "../src/commands/override.js";
import { verifyCommand } from "../src/commands/verify.js";
import { buildBundle, writeBundle } from "../src/core/bundle.js";
import { computeBundleId } from "../src/core/bundle.js";
import type {
  EvidenceAttestation,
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
  const dir = mkdtempSync(join(tmpdir(), "vouch-portable-"));
  dirs.push(dir);
  git(dir, "init", "-b", "main");
  git(dir, "config", "user.email", "portable@example.com");
  git(dir, "config", "user.name", "Portable");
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
task: PORTABLE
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

function keys(dir: string): { privateKey: string; publicKey: string } {
  const privateKey = join(dir, "signing.pem");
  const publicKey = join(dir, "signing.pub");
  execFileSync(
    "openssl",
    ["genpkey", "-algorithm", "Ed25519", "-out", privateKey],
    { stdio: "ignore" },
  );
  execFileSync(
    "openssl",
    ["pkey", "-in", privateKey, "-pubout", "-out", publicKey],
    { stdio: "ignore" },
  );
  return { privateKey, publicKey };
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

function makeBundle(dir: string): EvidenceBundle {
  const head = git(dir, "rev-parse", "HEAD");
  const base = git(dir, "rev-list", "--max-parents=0", "HEAD");
  return buildBundle({
    commit: head,
    base,
    branch: "main",
    task: "PORTABLE",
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
  });
}

function writeGate(
  dir: string,
  bundle: EvidenceBundle,
  code?: string,
): GateResult {
  const gate: GateResult = {
    verdict: code ? "fail" : "pass",
    reasons: code
      ? [{ code, severity: "blocker", message: `${code}: outside scope` }]
      : [],
    checked_at: "2026-12-07T00:00:02.000Z",
    bundle_id: bundle.bundle_id,
  };
  writeFileSync(join(dir, ".vouch", "gate.json"), JSON.stringify(gate));
  return gate;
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

describe("portable attestations and signing by default", () => {
  it("writes, verifies, and publishes a signed portable attestation", async () => {
    const dir = tempRepo();
    const { privateKey, publicKey } = keys(dir);
    const bundle = makeBundle(dir);
    writeBundle(join(dir, ".vouch", "evidence.json"), bundle);
    writeGate(dir, bundle);

    expect(
      await attestCommand({
        cwd: dir,
        key: privateKey,
        out: "attestation.json",
      }),
    ).toBe(0);
    expect(git(dir, "notes", "--ref", "refs/notes/vouch", "list")).toBe("");

    const attestation = JSON.parse(
      readFileSync(join(dir, "attestation.json"), "utf8"),
    ) as EvidenceAttestation;
    expect(attestation.signature?.gate_sha256).toMatch(/^sha256:/);
    expect(
      await verifyCommand({
        cwd: dir,
        attestation: "attestation.json",
        trustKey: publicKey,
        requireSignature: true,
      }),
    ).toBe(0);

    const tampered = {
      ...attestation,
      gate: { ...attestation.gate, checked_at: "2026-12-07T00:00:03.000Z" },
    };
    writeFileSync(
      join(dir, "tampered.json"),
      `${JSON.stringify(tampered, null, 2)}\n`,
    );
    expect(
      await verifyCommand({
        cwd: dir,
        attestation: "tampered.json",
        trustKey: publicKey,
      }),
    ).toBe(5);

    expect(
      await attestCommand({
        cwd: dir,
        fromFile: "attestation.json",
        trustKey: publicKey,
      }),
    ).toBe(0);
    expect(
      await verifyCommand({
        cwd: dir,
        notesRef: "refs/notes/vouch",
        trustKey: publicKey,
        requireSignature: true,
      }),
    ).toBe(0);
  });

  it("carries a human override in a portable attestation", async () => {
    const dir = tempRepo();
    const { privateKey, publicKey } = keys(dir);
    const bundle = makeBundle(dir);
    writeBundle(join(dir, ".vouch", "evidence.json"), bundle);
    writeGate(dir, bundle, "SCOPE_VIOLATION");

    expect(
      await overrideCommand({
        cwd: dir,
        reason: "Owner-approved exception.",
        approver: "Owner",
        key: privateKey,
        out: ".vouch/override.json",
      }),
    ).toBe(0);
    expect(
      await attestCommand({
        cwd: dir,
        key: privateKey,
        override: ".vouch/override.json",
        trustKey: publicKey,
        out: "override-attestation.json",
      }),
    ).toBe(0);

    expect(
      await verifyCommand({
        cwd: dir,
        attestation: "override-attestation.json",
        trustKey: publicKey,
      }),
    ).toBe(5);
    expect(
      await verifyCommand({
        cwd: dir,
        attestation: "override-attestation.json",
        trustKey: publicKey,
        allowOverride: true,
      }),
    ).toBe(0);
  });

  it("binds portable verification to HEAD or --commit and refuses base == commit", async () => {
    const dir = tempRepo();
    const bundle = makeBundle(dir);
    writeBundle(join(dir, ".vouch", "evidence.json"), bundle);
    writeGate(dir, bundle);

    expect(await attestCommand({ cwd: dir, out: "unsigned.json" })).toBe(0);
    const head = git(dir, "rev-parse", "HEAD");
    writeFileSync(join(dir, "followup.txt"), "next\n");
    git(dir, "add", "-A");
    git(dir, "commit", "-m", "followup");

    const errors: string[] = [];
    vi.spyOn(console, "error").mockImplementation((message) => {
      errors.push(String(message));
    });
    expect(
      await verifyCommand({ cwd: dir, attestation: "unsigned.json" }),
    ).toBe(5);
    expect(errors.join("\n")).toContain("target is");
    expect(
      await verifyCommand({
        cwd: dir,
        attestation: "unsigned.json",
        commit: head,
      }),
    ).toBe(0);

    const baseEqualsCommit = {
      ...bundle,
      base: bundle.commit,
    };
    const degenerate = {
      schema_version: "1",
      bundle: {
        ...baseEqualsCommit,
        bundle_id: computeBundleId(baseEqualsCommit),
      },
      gate: {
        verdict: "pass",
        reasons: [],
        checked_at: "2026-12-07T00:00:02.000Z",
        approvals: [],
        bundle_id: computeBundleId(baseEqualsCommit),
      },
    };
    writeFileSync(
      join(dir, "degenerate.json"),
      `${JSON.stringify(degenerate, null, 2)}\n`,
    );
    await expect(
      attestCommand({ cwd: dir, fromFile: "degenerate.json" }),
    ).rejects.toMatchObject({
      details: expect.arrayContaining([
        expect.stringContaining("base == commit"),
      ]),
    });
  });

  it("signs an unsigned portable file in a trusted step and warns on override output", async () => {
    const dir = tempRepo();
    const { privateKey, publicKey } = keys(dir);
    const bundle = makeBundle(dir);
    writeBundle(join(dir, ".vouch", "evidence.json"), bundle);
    writeGate(dir, bundle);
    expect(await attestCommand({ cwd: dir, out: "unsigned.json" })).toBe(0);

    expect(
      await attestCommand({
        cwd: dir,
        fromFile: "unsigned.json",
        key: privateKey,
        out: "signed.json",
      }),
    ).toBe(0);
    expect(
      await verifyCommand({
        cwd: dir,
        attestation: "signed.json",
        trustKey: publicKey,
        requireSignature: true,
      }),
    ).toBe(0);
    await expect(
      attestCommand({
        cwd: dir,
        fromFile: "signed.json",
        key: privateKey,
        out: "again.json",
      }),
    ).rejects.toThrow(/already carries a signature/);
  });
});

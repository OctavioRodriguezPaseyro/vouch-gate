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
import { createOverride, validateOverride } from "../src/core/overrides.js";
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
  const dir = mkdtempSync(join(tmpdir(), "vouch-override-"));
  dirs.push(dir);
  git(dir, "init", "-b", "main");
  git(dir, "config", "user.email", "override@example.com");
  git(dir, "config", "user.name", "Override");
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
task: OVERRIDE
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
    {
      stdio: "ignore",
    },
  );
  execFileSync(
    "openssl",
    ["pkey", "-in", privateKey, "-pubout", "-out", publicKey],
    {
      stdio: "ignore",
    },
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
    task: "OVERRIDE",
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

function writeRedGate(
  dir: string,
  bundle: EvidenceBundle,
  code = "SCOPE_VIOLATION",
): GateResult {
  const gate: GateResult = {
    verdict: "fail",
    reasons: [
      {
        code,
        severity: "blocker",
        message: `${code}: outside the allowed scope`,
      },
    ],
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

describe("human overrides", () => {
  it("creates and validates a signed override for overridable blockers", () => {
    const dir = tempRepo();
    const { privateKey, publicKey } = keys(dir);
    const bundle = bundleFor(dir);
    const gate = writeRedGate(dir, bundle);
    const now = new Date();
    const override = createOverride({
      id: "O-1",
      kind: "trust_base_approval",
      bundle,
      gate,
      approver: "Owner",
      reason: "Owner-approved bootstrap.",
      createdAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + 3_600_000).toISOString(),
      keyPath: privateKey,
    });
    expect(override.codes).toEqual(["SCOPE_VIOLATION"]);
    expect(validateOverride(override, bundle, gate, publicKey).ok).toBe(true);
  });

  it("refuses to create an override for non-overridable gate blockers", () => {
    const dir = tempRepo();
    const { privateKey } = keys(dir);
    const bundle = bundleFor(dir);
    const gate = writeRedGate(dir, bundle, "CLAIM_REMOVED");
    const now = new Date();
    expect(() =>
      createOverride({
        id: "O-1",
        kind: "human_override",
        bundle,
        gate,
        approver: "Owner",
        reason: "Trying to delete a claim.",
        createdAt: now.toISOString(),
        expiresAt: new Date(now.getTime() + 3_600_000).toISOString(),
        keyPath: privateKey,
      }),
    ).toThrow(/cannot be overridden/);
  });

  it("rejects a tampered gate, wrong commit, and expired override", () => {
    const dir = tempRepo();
    const { privateKey, publicKey } = keys(dir);
    const bundle = bundleFor(dir);
    const gate = writeRedGate(dir, bundle);
    const now = new Date();
    const override = createOverride({
      id: "O-1",
      kind: "human_override",
      bundle,
      gate,
      approver: "Owner",
      reason: "Approved budget.",
      createdAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + 3_600_000).toISOString(),
      keyPath: privateKey,
    });
    const tamperedGate = {
      ...gate,
      reasons: [
        ...gate.reasons,
        {
          code: "STALE_EVIDENCE",
          severity: "blocker" as const,
          message: "injected",
        },
      ],
    };
    expect(validateOverride(override, bundle, tamperedGate, publicKey).ok).toBe(
      false,
    );
    expect(
      validateOverride(
        override,
        { ...bundle, commit: "other" },
        gate,
        publicKey,
      ).ok,
    ).toBe(false);
    expect(
      validateOverride(
        override,
        bundle,
        gate,
        publicKey,
        Date.now() + 86_400_000,
      ).ok,
    ).toBe(false);
  });

  it("certifies a red gate through attest and requires --allow-override at deploy", async () => {
    const dir = tempRepo();
    const { privateKey, publicKey } = keys(dir);
    const bundle = bundleFor(dir, {
      scope: {
        allowed: ["src/**"],
        actual: ["docs/roadmap.md"],
        violations: [
          { path: "docs/roadmap.md", reason: "outside the allowed scope" },
        ],
      },
    });
    writeBundle(join(dir, ".vouch", "evidence.json"), bundle);
    writeRedGate(dir, bundle);

    await expect(attestCommand({ cwd: dir })).rejects.toThrow(
      /Refusing to attest a failed evidence bundle/,
    );

    expect(
      await overrideCommand({
        cwd: dir,
        kind: "trust_base_approval",
        reason: "Owner-approved scope exception.",
        approver: "Owner",
        key: privateKey,
        out: ".vouch/override.json",
      }),
    ).toBe(0);
    expect(
      await attestCommand({
        cwd: dir,
        override: ".vouch/override.json",
        trustKey: publicKey,
      }),
    ).toBe(0);

    const note = JSON.parse(
      git(dir, "notes", "--ref", "refs/notes/vouch", "show", "HEAD"),
    ) as { decision: string; gate: GateResult };
    expect(note.decision).toBe("human_override");
    expect(note.gate.verdict).toBe("fail");

    const logs: string[] = [];
    const errors: string[] = [];
    vi.spyOn(console, "log").mockImplementation((message) => {
      logs.push(String(message));
    });
    vi.spyOn(console, "error").mockImplementation((message) => {
      errors.push(String(message));
    });

    expect(
      await verifyCommand({
        cwd: dir,
        notesRef: "refs/notes/vouch",
        trustKey: publicKey,
      }),
    ).toBe(5);
    expect(errors.join("\n")).toContain("--allow-override");

    errors.length = 0;
    logs.length = 0;
    const verified = await verifyCommand({
      cwd: dir,
      notesRef: "refs/notes/vouch",
      trustKey: publicKey,
      allowOverride: true,
    });
    expect(errors.join("\n")).toBe("");
    expect(verified).toBe(0);
    expect(logs.join("\n")).toContain("WARN HUMAN_OVERRIDE");
    expect(logs.join("\n")).toContain("gate:   fail (human override)");
  });

  it("allows --require-signature with a signed human override and --trust-key", async () => {
    const dir = tempRepo();
    const { privateKey, publicKey } = keys(dir);
    const bundle = bundleFor(dir, {
      scope: {
        allowed: ["src/**"],
        actual: ["docs/roadmap.md"],
        violations: [
          { path: "docs/roadmap.md", reason: "outside the allowed scope" },
        ],
      },
    });
    writeBundle(join(dir, ".vouch", "evidence.json"), bundle);
    writeRedGate(dir, bundle);

    expect(
      await overrideCommand({
        cwd: dir,
        kind: "trust_base_approval",
        reason: "Owner-approved scope exception.",
        approver: "Owner",
        key: privateKey,
        out: ".vouch/override.json",
      }),
    ).toBe(0);
    expect(
      await attestCommand({
        cwd: dir,
        override: ".vouch/override.json",
        trustKey: publicKey,
        requireSignature: true,
      }),
    ).toBe(0);

    const errors: string[] = [];
    vi.spyOn(console, "error").mockImplementation((message) => {
      errors.push(String(message));
    });
    vi.spyOn(console, "log").mockImplementation(() => {});

    expect(
      await verifyCommand({
        cwd: dir,
        notesRef: "refs/notes/vouch",
        trustKey: publicKey,
        allowOverride: true,
        requireSignature: true,
      }),
    ).toBe(0);
    expect(errors.join("\n")).toBe("");

    errors.length = 0;
    expect(
      await verifyCommand({
        cwd: dir,
        notesRef: "refs/notes/vouch",
        allowOverride: true,
        requireSignature: true,
      }),
    ).toBe(5);
    expect(errors.join("\n")).toContain("--trust-key");
  });
});

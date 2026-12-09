import { generateKeyPairSync, type KeyObject } from "node:crypto";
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
import { gateCommand } from "../src/commands/gate.js";
import { signCommand } from "../src/commands/sign.js";
import { verifyCommand } from "../src/commands/verify.js";
import {
  buildBundle,
  computeBundleId,
  writeBundle,
} from "../src/core/bundle.js";
import { DEFAULT_NOTES_REF, readNote, writeNote } from "../src/core/notes.js";
import {
  readSignature,
  signBundle,
  verifyBundleSignature,
  verifySignatureForBundle,
} from "../src/core/signature.js";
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
  const dir = mkdtempSync(join(tmpdir(), "vouch-signature-"));
  dirs.push(dir);
  git(dir, "init", "-b", "main");
  git(dir, "config", "user.email", "signature@example.com");
  git(dir, "config", "user.name", "Signature");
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
task: SIGNATURE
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
    task: "SIGNATURE",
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

function writeLocalGate(dir: string, bundle: EvidenceBundle): void {
  const gate: GateResult = {
    verdict: "pass",
    reasons: [],
    checked_at: "2026-12-07T00:00:02.000Z",
    bundle_id: bundle.bundle_id,
  };
  writeFileSync(join(dir, ".vouch", "gate.json"), JSON.stringify(gate));
}

function writeKeys(dir: string): {
  privateKey: KeyObject;
  publicKey: KeyObject;
  privatePath: string;
  publicPath: string;
} {
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const privatePath = join(dir, ".vouch", "signing.key");
  const publicPath = join(dir, ".vouch", "trust.pub");
  writeFileSync(
    privatePath,
    privateKey.export({ type: "pkcs8", format: "pem" }),
  );
  writeFileSync(publicPath, publicKey.export({ type: "spki", format: "pem" }));
  return { privateKey, publicKey, privatePath, publicPath };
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

describe("bundle signatures", () => {
  it("signs and verifies a bundle", () => {
    const dir = tempRepo();
    const bundle = bundleFor(dir);
    const { privatePath, publicPath } = writeKeys(dir);

    const signature = signBundle(bundle, privatePath, "2026-12-07T00:00:03Z");
    const path = join(dir, ".vouch", "evidence.sig.json");
    writeFileSync(path, JSON.stringify(signature));

    const parsed = readSignature(path);
    const result = verifyBundleSignature(bundle, parsed, publicPath);
    expect(result.ok).toBe(true);
    expect(result.keyId).toBe(signature.key_id);
  });

  it("rejects a rehashed bundle even when the new bundle id is recomputed", () => {
    const dir = tempRepo();
    const bundle = bundleFor(dir);
    const { privatePath, publicPath } = writeKeys(dir);
    const signature = signBundle(bundle, privatePath);

    const tampered = { ...bundle, task: "TAMPERED" };
    tampered.bundle_id = computeBundleId(tampered);

    const result = verifyBundleSignature(tampered, signature, publicPath);
    expect(result.ok).toBe(false);
    expect(result.issues.join("\n")).toMatch(/signature is for bundle/);
  });

  it("rejects a modified signature", () => {
    const dir = tempRepo();
    const bundle = bundleFor(dir);
    const { privatePath, publicPath } = writeKeys(dir);
    const signature = signBundle(bundle, privatePath);

    const result = verifyBundleSignature(
      bundle,
      { ...signature, signature: Buffer.alloc(64).toString("base64") },
      publicPath,
    );
    expect(result.ok).toBe(false);
    expect(result.issues.join("\n")).toMatch(/does not verify/);
  });

  it("rejects a signature from a different key", () => {
    const dir = tempRepo();
    const bundle = bundleFor(dir);
    const { privatePath } = writeKeys(dir);
    const signature = signBundle(bundle, privatePath);

    const other = generateKeyPairSync("ed25519");
    const otherPath = join(dir, ".vouch", "other.pub");
    writeFileSync(
      otherPath,
      other.publicKey.export({ type: "spki", format: "pem" }),
    );

    const result = verifyBundleSignature(bundle, signature, otherPath);
    expect(result.ok).toBe(false);
    expect(result.issues.join("\n")).toMatch(/key id/);
  });

  it("rejects a malformed signature file", () => {
    const dir = tempRepo();
    const path = join(dir, "bad.json");
    writeFileSync(
      path,
      JSON.stringify({
        schema_version: "1",
        algorithm: "ed25519",
        key_id: "sha256:not-hex",
        bundle_id: "sha256:bundle",
        commit: "head",
        signed_at: "not-a-date",
        signature: "short",
        extra: true,
      }),
    );
    expect(() => readSignature(path)).toThrow(/does not match schema/);
  });

  it("requires a trust key and a signature when asked", () => {
    const dir = tempRepo();
    const bundle = bundleFor(dir);

    expect(
      verifySignatureForBundle(bundle, { signature: "sig.json" }, dir).issues,
    ).toContain("--trust-key is required to verify --signature");
    expect(
      verifySignatureForBundle(bundle, { requireSignature: true }, dir).issues,
    ).toContain("a bundle signature is required but none was provided");
  });

  it("signs a bundle through the command and verifies it", async () => {
    const dir = tempRepo();
    const bundle = bundleFor(dir);
    writeLocalBundle(dir, bundle);
    writeKeys(dir);

    expect(
      await signCommand({
        cwd: dir,
        key: ".vouch/signing.key",
        out: ".vouch/evidence.sig.json",
      }),
    ).toBe(0);
    expect(
      await verifyCommand({
        cwd: dir,
        signature: ".vouch/evidence.sig.json",
        trustKey: ".vouch/trust.pub",
      }),
    ).toBe(0);
  });

  it("fails verification when the signed bundle is rehashed", async () => {
    const dir = tempRepo();
    const bundle = bundleFor(dir);
    writeLocalBundle(dir, bundle);
    writeKeys(dir);
    expect(
      await signCommand({
        cwd: dir,
        key: ".vouch/signing.key",
        out: ".vouch/evidence.sig.json",
      }),
    ).toBe(0);

    const tampered = { ...bundle, task: "TAMPERED" };
    tampered.bundle_id = computeBundleId(tampered);
    writeLocalBundle(dir, tampered);

    expect(
      await verifyCommand({
        cwd: dir,
        signature: ".vouch/evidence.sig.json",
        trustKey: ".vouch/trust.pub",
      }),
    ).toBe(5);
  });

  it("gate fails closed when a signature is required but missing", async () => {
    const dir = tempRepo();
    const bundle = bundleFor(dir);
    writeLocalBundle(dir, bundle);
    writeLocalGate(dir, bundle);

    expect(await gateCommand({ cwd: dir, requireSignature: true })).toBe(5);
  });

  it("warns on an unsigned gate run and reports a signed bundle", async () => {
    const dir = tempRepo();
    const bundle = bundleFor(dir);
    writeLocalBundle(dir, bundle);
    writeLocalGate(dir, bundle);
    writeKeys(dir);

    await gateCommand({ cwd: dir });
    expect(vi.mocked(console.log).mock.calls.flat().join("\n")).toContain(
      "UNSIGNED_BUNDLE",
    );

    expect(
      await signCommand({
        cwd: dir,
        key: ".vouch/signing.key",
        out: ".vouch/evidence.sig.json",
      }),
    ).toBe(0);
    await gateCommand({
      cwd: dir,
      signature: ".vouch/evidence.sig.json",
      trustKey: ".vouch/trust.pub",
    });
    expect(vi.mocked(console.log).mock.calls.flat().join("\n")).toContain(
      "provenance: signed by",
    );
  });

  it("refuses to re-run gate with a signature that covers a gate", async () => {
    const dir = tempRepo();
    const bundle = bundleFor(dir);
    writeLocalBundle(dir, bundle);
    writeLocalGate(dir, bundle);
    writeKeys(dir);

    expect(
      await signCommand({
        cwd: dir,
        key: ".vouch/signing.key",
        out: ".vouch/evidence.sig.json",
        gate: ".vouch/gate.json",
      }),
    ).toBe(0);
    expect(
      await gateCommand({
        cwd: dir,
        signature: ".vouch/evidence.sig.json",
        trustKey: ".vouch/trust.pub",
      }),
    ).toBe(5);
  });

  it("attests a signed bundle", async () => {
    const dir = tempRepo();
    const bundle = bundleFor(dir);
    writeLocalBundle(dir, bundle);
    writeLocalGate(dir, bundle);
    writeKeys(dir);

    expect(
      await signCommand({
        cwd: dir,
        key: ".vouch/signing.key",
        out: ".vouch/evidence.sig.json",
        gate: ".vouch/gate.json",
      }),
    ).toBe(0);
    expect(
      await attestCommand({
        cwd: dir,
        signature: ".vouch/evidence.sig.json",
        trustKey: ".vouch/trust.pub",
      }),
    ).toBe(0);
    expect(
      readFileSync(join(dir, ".vouch", "evidence.json"), "utf8"),
    ).toContain(bundle.bundle_id);

    expect(
      await verifyCommand({
        cwd: dir,
        notesRef: DEFAULT_NOTES_REF,
      }),
    ).toBe(0);
    expect(
      await verifyCommand({
        cwd: dir,
        notesRef: DEFAULT_NOTES_REF,
        trustKey: ".vouch/trust.pub",
      }),
    ).toBe(0);
    expect(
      await verifyCommand({
        cwd: dir,
        notesRef: DEFAULT_NOTES_REF,
        trustKey: ".vouch/trust.pub",
        requireSignature: true,
      }),
    ).toBe(0);
  });

  it("rejects a tampered signed note", async () => {
    const dir = tempRepo();
    const bundle = bundleFor(dir);
    writeLocalBundle(dir, bundle);
    writeLocalGate(dir, bundle);
    writeKeys(dir);
    expect(
      await signCommand({
        cwd: dir,
        key: ".vouch/signing.key",
        out: ".vouch/evidence.sig.json",
        gate: ".vouch/gate.json",
      }),
    ).toBe(0);
    expect(
      await attestCommand({
        cwd: dir,
        signature: ".vouch/evidence.sig.json",
        trustKey: ".vouch/trust.pub",
      }),
    ).toBe(0);

    const note = await readNote(dir, DEFAULT_NOTES_REF, bundle.commit);
    const attestation = JSON.parse(note!);
    attestation.bundle.task = "TAMPERED";
    attestation.bundle.bundle_id = computeBundleId(attestation.bundle);
    await writeNote(
      dir,
      DEFAULT_NOTES_REF,
      bundle.commit,
      `${JSON.stringify(attestation, null, 2)}\n`,
    );

    expect(
      await verifyCommand({
        cwd: dir,
        notesRef: DEFAULT_NOTES_REF,
        trustKey: ".vouch/trust.pub",
      }),
    ).toBe(5);
  });

  it("refuses to attest a signature that does not cover the gate", async () => {
    const dir = tempRepo();
    const bundle = bundleFor(dir);
    writeLocalBundle(dir, bundle);
    writeLocalGate(dir, bundle);
    writeKeys(dir);

    expect(
      await signCommand({
        cwd: dir,
        key: ".vouch/signing.key",
        out: ".vouch/evidence.sig.json",
      }),
    ).toBe(0);
    await expect(
      attestCommand({
        cwd: dir,
        signature: ".vouch/evidence.sig.json",
        trustKey: ".vouch/trust.pub",
      }),
    ).rejects.toThrow(/does not cover the gate/);
  });

  it("refuses to attest when the gate changed after signing", async () => {
    const dir = tempRepo();
    const bundle = bundleFor(dir);
    writeLocalBundle(dir, bundle);
    writeLocalGate(dir, bundle);
    writeKeys(dir);

    expect(
      await signCommand({
        cwd: dir,
        key: ".vouch/signing.key",
        out: ".vouch/evidence.sig.json",
        gate: ".vouch/gate.json",
      }),
    ).toBe(0);
    const gate = JSON.parse(
      readFileSync(join(dir, ".vouch", "gate.json"), "utf8"),
    );
    gate.checked_at = "2000-01-01T00:00:00.000Z";
    writeFileSync(join(dir, ".vouch", "gate.json"), JSON.stringify(gate));
    await expect(
      attestCommand({
        cwd: dir,
        signature: ".vouch/evidence.sig.json",
        trustKey: ".vouch/trust.pub",
      }),
    ).rejects.toThrow(/does not cover the gate/);
  });

  it("rejects a gate rewritten inside a signed note", async () => {
    const dir = tempRepo();
    const bundle = bundleFor(dir);
    writeLocalBundle(dir, bundle);
    writeLocalGate(dir, bundle);
    writeKeys(dir);
    expect(
      await signCommand({
        cwd: dir,
        key: ".vouch/signing.key",
        out: ".vouch/evidence.sig.json",
        gate: ".vouch/gate.json",
      }),
    ).toBe(0);
    expect(
      await attestCommand({
        cwd: dir,
        signature: ".vouch/evidence.sig.json",
        trustKey: ".vouch/trust.pub",
      }),
    ).toBe(0);

    const note = await readNote(dir, DEFAULT_NOTES_REF, bundle.commit);
    const attestation = JSON.parse(note!);
    attestation.gate.verdict = "fail";
    attestation.gate.reasons = [];
    await writeNote(
      dir,
      DEFAULT_NOTES_REF,
      bundle.commit,
      `${JSON.stringify(attestation, null, 2)}\n`,
    );

    expect(
      await verifyCommand({
        cwd: dir,
        notesRef: DEFAULT_NOTES_REF,
        trustKey: ".vouch/trust.pub",
        requireSignature: true,
      }),
    ).toBe(5);
  });

  it("requires a signature on notes when asked", async () => {
    const dir = tempRepo();
    const bundle = bundleFor(dir);
    writeLocalBundle(dir, bundle);
    writeLocalGate(dir, bundle);
    writeKeys(dir);

    expect(await attestCommand({ cwd: dir })).toBe(0);
    expect(
      await verifyCommand({
        cwd: dir,
        notesRef: DEFAULT_NOTES_REF,
        requireSignature: true,
      }),
    ).toBe(5);
    expect(
      await verifyCommand({
        cwd: dir,
        notesRef: DEFAULT_NOTES_REF,
        trustKey: ".vouch/trust.pub",
      }),
    ).toBe(5);
  });
});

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
import { initCommand } from "../src/commands/init.js";
import { runCommand } from "../src/commands/run.js";
import { buildBundle, writeBundle } from "../src/core/bundle.js";
import { writeNote } from "../src/core/notes.js";
import { createOverride } from "../src/core/overrides.js";
import { verifyStackBase } from "../src/core/stack.js";
import type { EvidenceBundle, GateResult } from "../src/schema/index.js";

const dirs: string[] = [];

function git(dir: string, ...args: string[]): string {
  return execFileSync("git", args, {
    cwd: dir,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
}

function tempRepo(): string {
  const dir = mkdtempSync(join(tmpdir(), "vouch-stack-"));
  dirs.push(dir);
  initCommand({ cwd: dir });
  git(dir, "init", "-b", "main");
  git(dir, "config", "user.email", "stack@example.com");
  git(dir, "config", "user.name", "Stack");
  git(dir, "add", "-A");
  git(dir, "commit", "-m", "init");
  return dir;
}

function attestCommit(dir: string, commit: string, base: string): void {
  const bundle: EvidenceBundle = buildBundle({
    commit,
    base,
    branch: "parent",
    task: "EXAMPLE-1",
    catalogHash: "sha256:catalog",
    changeHash: "sha256:change",
    claims: [],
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
  const gate: GateResult = {
    verdict: "pass",
    reasons: [],
    checked_at: "2026-12-07T00:00:02.000Z",
    bundle_id: bundle.bundle_id,
  };
  writeNote(
    dir,
    "refs/notes/vouch",
    commit,
    `${JSON.stringify({ schema_version: "1", bundle, gate }, null, 2)}\n`,
  );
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

describe("stacked PR base attestation", () => {
  it("fails with UNATTESTED_STACK_BASE when the parent commit has no note", async () => {
    const dir = tempRepo();
    const main = git(dir, "rev-parse", "HEAD");
    git(dir, "checkout", "-b", "parent");
    mkdirSync(join(dir, "src"), { recursive: true });
    writeFileSync(join(dir, "src", "parent.ts"), "export const p = 1;\n");
    git(dir, "add", "-A");
    git(dir, "commit", "-m", "parent");
    const parent = git(dir, "rev-parse", "HEAD");
    git(dir, "checkout", "-b", "child");
    writeFileSync(join(dir, "src", "child.ts"), "export const c = 1;\n");
    git(dir, "add", "-A");
    git(dir, "commit", "-m", "child");

    await runCommand({ cwd: dir, base: parent });
    expect(await gateCommand({ cwd: dir, expectBase: parent })).toBe(1);
    const gate = JSON.parse(
      readFileSync(join(dir, ".vouch", "gate.json"), "utf8"),
    ) as GateResult;
    expect(
      gate.reasons.some((reason) => reason.code === "UNATTESTED_STACK_BASE"),
    ).toBe(true);
    await expect(
      attestCommand({ cwd: dir, expectBase: parent }),
    ).rejects.toThrow(/not attested/);
    expect(main).not.toBe(parent);
  });

  it("accepts an integration branch that is not named main", async () => {
    const dir = tempRepo();
    git(dir, "branch", "-m", "develop");
    const base = git(dir, "rev-parse", "HEAD");

    expect((await verifyStackBase(dir, base)).ok).toBe(false);
    expect(
      (await verifyStackBase(dir, base, { integrationBranches: ["develop"] }))
        .ok,
    ).toBe(true);

    git(dir, "update-ref", "refs/remotes/origin/develop", base);
    git(
      dir,
      "symbolic-ref",
      "refs/remotes/origin/HEAD",
      "refs/remotes/origin/develop",
    );
    expect((await verifyStackBase(dir, base)).ok).toBe(true);
  });

  it("reads integration_branches from the policy in gate", async () => {
    const dir = tempRepo();
    git(dir, "branch", "-m", "develop");
    const policy = join(dir, ".vouch", "policy.yaml");
    writeFileSync(
      policy,
      `${readFileSync(policy, "utf8")}integration_branches: [develop]\n`,
    );
    git(dir, "commit", "-am", "policy");
    const base = git(dir, "rev-parse", "HEAD");
    git(dir, "checkout", "-b", "feat");
    mkdirSync(join(dir, "src"), { recursive: true });
    writeFileSync(join(dir, "src", "a.ts"), "export const a = 1;\n");
    git(dir, "add", "-A");
    git(dir, "commit", "-m", "feat");

    await runCommand({ cwd: dir, base });
    expect(await gateCommand({ cwd: dir, expectBase: base })).toBe(0);
  });

  it("accepts an attested parent base and counts only the child diff", async () => {
    const dir = tempRepo();
    const main = git(dir, "rev-parse", "HEAD");
    git(dir, "checkout", "-b", "parent");
    mkdirSync(join(dir, "src"), { recursive: true });
    writeFileSync(join(dir, "src", "parent.ts"), "export const p = 1;\n");
    git(dir, "add", "-A");
    git(dir, "commit", "-m", "parent");
    const parent = git(dir, "rev-parse", "HEAD");
    attestCommit(dir, parent, main);
    git(dir, "checkout", "-b", "child");
    writeFileSync(join(dir, "src", "child.ts"), "export const c = 1;\n");
    git(dir, "add", "-A");
    git(dir, "commit", "-m", "child");

    await runCommand({ cwd: dir, base: parent });
    expect(await gateCommand({ cwd: dir, expectBase: parent })).toBe(0);
    const gate = JSON.parse(
      readFileSync(join(dir, ".vouch", "gate.json"), "utf8"),
    ) as GateResult;
    expect(
      gate.reasons.some((reason) => reason.code === "UNATTESTED_STACK_BASE"),
    ).toBe(false);
    const bundle = JSON.parse(
      readFileSync(join(dir, ".vouch", "evidence.json"), "utf8"),
    ) as EvidenceBundle;
    expect(bundle.scope.actual).toEqual(["src/child.ts"]);
    expect(await attestCommand({ cwd: dir, expectBase: parent })).toBe(0);
  });

  it("fails closed when no main or master ref exists", async () => {
    const dir = tempRepo();
    const main = git(dir, "rev-parse", "HEAD");
    git(dir, "branch", "-m", "trunk");
    git(dir, "checkout", "-b", "parent");
    mkdirSync(join(dir, "src"), { recursive: true });
    writeFileSync(join(dir, "src", "parent.ts"), "export const p = 1;\n");
    git(dir, "add", "-A");
    git(dir, "commit", "-m", "parent");
    const parent = git(dir, "rev-parse", "HEAD");
    git(dir, "checkout", "-b", "child");
    writeFileSync(join(dir, "src", "child.ts"), "export const c = 1;\n");
    git(dir, "add", "-A");
    git(dir, "commit", "-m", "child");

    await runCommand({ cwd: dir, base: parent });
    expect(await gateCommand({ cwd: dir, expectBase: parent })).toBe(1);
    const gate = JSON.parse(
      readFileSync(join(dir, ".vouch", "gate.json"), "utf8"),
    ) as GateResult;
    expect(
      gate.reasons.some((reason) => reason.code === "UNATTESTED_STACK_BASE"),
    ).toBe(true);
    await expect(
      attestCommand({ cwd: dir, expectBase: parent }),
    ).rejects.toThrow(/not attested/);
    expect(main).not.toBe(parent);
  });

  it("validates the parent human override signature instead of trusting a forged record", async () => {
    const dir = tempRepo();
    const main = git(dir, "rev-parse", "HEAD");
    git(dir, "checkout", "-b", "parent");
    mkdirSync(join(dir, "src"), { recursive: true });
    writeFileSync(join(dir, "src", "parent.ts"), "export const p = 1;\n");
    git(dir, "add", "-A");
    git(dir, "commit", "-m", "parent");
    const parent = git(dir, "rev-parse", "HEAD");
    git(dir, "checkout", "-b", "child");
    writeFileSync(join(dir, "src", "child.ts"), "export const c = 1;\n");
    git(dir, "add", "-A");
    git(dir, "commit", "-m", "child");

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

    const bundle = buildBundle({
      commit: parent,
      base: main,
      branch: "parent",
      task: "EXAMPLE-1",
      catalogHash: "sha256:catalog",
      changeHash: "sha256:change",
      claims: [],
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
    const gate: GateResult = {
      verdict: "fail",
      reasons: [
        {
          code: "SCOPE_VIOLATION",
          severity: "blocker",
          message: "outside allowed scope",
        },
      ],
      checked_at: "2026-12-07T00:00:02.000Z",
      bundle_id: bundle.bundle_id,
      approvals: [],
    };
    const override = createOverride({
      id: "O-PARENT",
      kind: "human_override",
      bundle,
      gate,
      approver: "Owner",
      reason: "Owner-approved scope exception.",
      createdAt: "2026-12-27T00:00:00.000Z",
      expiresAt: "2027-01-02T00:00:00.000Z",
      keyPath: privateKey,
    });

    // Forged override must be rejected even with --allow-override --trust-key.
    writeNote(
      dir,
      "refs/notes/vouch",
      parent,
      `${JSON.stringify(
        {
          schema_version: "1",
          bundle,
          gate,
          decision: "human_override",
          override: { ...override, signature: "AAAA", key_id: "sha256:0000" },
        },
        null,
        2,
      )}\n`,
    );
    const forged = await verifyStackBase(dir, parent, {
      trustKey: publicKey,
      allowOverride: true,
    });
    expect(forged.ok).toBe(false);
    expect(forged.issues.join("\n")).toContain("signature does not verify");

    // Properly signed override is accepted with --trust-key --allow-override
    // and rejected without --allow-override.
    writeNote(
      dir,
      "refs/notes/vouch",
      parent,
      `${JSON.stringify(
        {
          schema_version: "1",
          bundle,
          gate,
          decision: "human_override",
          override,
        },
        null,
        2,
      )}\n`,
    );
    const withoutAllow = await verifyStackBase(dir, parent, {
      trustKey: publicKey,
    });
    expect(withoutAllow.ok).toBe(false);
    expect(withoutAllow.issues.join("\n")).toContain("--allow-override");
    const trusted = await verifyStackBase(dir, parent, {
      trustKey: publicKey,
      allowOverride: true,
    });
    expect(trusted.ok).toBe(true);
  });
});

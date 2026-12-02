import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  buildBundle,
  computeBundleId,
  verifyBundle,
} from "../src/core/bundle.js";

const dirs: string[] = [];

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function makeBundle() {
  return buildBundle({
    commit: "head",
    base: "base",
    branch: "main",
    task: "T1",
    catalogHash: "sha256:catalog",
    changeHash: "sha256:change",
    claims: [
      {
        id: "C1",
        statement: "Every row has an id.",
        severity: "blocker",
        owner: "human",
        status: "pass",
        summary: "1 row checked",
        duration_ms: 1,
        artifacts: [],
        missing_artifacts: [],
      },
    ],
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
    startedAt: new Date().toISOString(),
    finishedAt: new Date().toISOString(),
  });
}

describe("evidence bundle", () => {
  it("computes a stable bundle id", () => {
    const bundle = makeBundle();
    expect(computeBundleId(bundle)).toBe(bundle.bundle_id);
  });

  it("detects a tampered bundle", () => {
    const bundle = makeBundle();
    const raw = JSON.parse(JSON.stringify(bundle)) as Record<string, unknown>;
    raw.task = "T2";
    const result = verifyBundle(bundle, raw, process.cwd());
    expect(result.ok).toBe(false);
    expect(
      result.issues.some((issue) => issue.includes("bundle_id mismatch")),
    ).toBe(true);
  });

  it("detects a missing artifact", () => {
    const dir = mkdtempSync(join(tmpdir(), "vouch-bundle-"));
    dirs.push(dir);
    const bundle = makeBundle();
    bundle.claims[0]!.artifacts = [
      { path: "missing.json", sha256: "sha256:deadbeef", bytes: 10 },
    ];
    bundle.bundle_id = computeBundleId(bundle);
    const raw = JSON.parse(JSON.stringify(bundle)) as Record<string, unknown>;
    const result = verifyBundle(bundle, raw, dir);
    expect(result.ok).toBe(false);
    expect(
      result.issues.some((issue) => issue.includes("artifact missing")),
    ).toBe(true);
  });

  it("verifies an existing artifact", () => {
    const dir = mkdtempSync(join(tmpdir(), "vouch-bundle-"));
    dirs.push(dir);
    writeFileSync(join(dir, "report.json"), "{}\n");
    const bundle = makeBundle();
    bundle.claims[0]!.artifacts = [
      {
        path: "report.json",
        sha256:
          "sha256:ca3d163bab055381827226140568f3bef7eaac187cebd76878e0b63e9e442356",
        bytes: 3,
      },
    ];
    bundle.bundle_id = computeBundleId(bundle);
    const raw = JSON.parse(JSON.stringify(bundle)) as Record<string, unknown>;
    const result = verifyBundle(bundle, raw, dir);
    expect(result.ok).toBe(true);
  });
});

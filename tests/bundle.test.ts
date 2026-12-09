import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  buildBundle,
  computeBundleId,
  readBundle,
  verifyBundle,
  writeBundle,
  type BuildBundleInput,
} from "../src/core/bundle.js";
import { VERSION } from "../src/version.js";
import type { CheckStatus, EvidenceClaim } from "../src/schema/index.js";

const dirs: string[] = [];

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "vouch-bundle-"));
  dirs.push(dir);
  return dir;
}

function makeClaim(
  status: CheckStatus = "pass",
  overrides: Partial<EvidenceClaim> = {},
): EvidenceClaim {
  return {
    id: "C1",
    statement: "Every row has an id.",
    severity: "blocker",
    owner: "human",
    status,
    summary: "1 row checked",
    duration_ms: 1,
    artifacts: [],
    missing_artifacts: [],
    ...overrides,
  };
}

function makeBundle(overrides: Partial<BuildBundleInput> = {}) {
  return buildBundle({
    commit: "head",
    base: "base",
    branch: "main",
    task: "T1",
    catalogHash: "sha256:catalog",
    changeHash: "sha256:change",
    claims: [makeClaim()],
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
    startedAt: "2026-12-05T00:00:00.000Z",
    finishedAt: "2026-12-05T00:00:01.000Z",
    ...overrides,
  });
}

describe("bundle limits", () => {
  it("rejects a bundle above the size limit", () => {
    const dir = tempDir();
    const path = join(dir, "huge.json");
    writeFileSync(path, "x".repeat(10 * 1024 * 1024 + 1));
    expect(() => readBundle(path)).toThrow(/too large/);
  });
});

describe("buildBundle", () => {
  it("passes a clean bundle", () => {
    expect(makeBundle().verdict).toBe("pass");
  });

  it.each(["fail", "error"] as const)("fails on a %s claim", (status) => {
    expect(makeBundle({ claims: [makeClaim(status)] }).verdict).toBe("fail");
  });

  it("fails when any claim fails even if another passes", () => {
    const result = makeBundle({
      claims: [
        makeClaim("pass"),
        makeClaim("fail", { id: "C2", summary: "failed" }),
      ],
    });
    expect(result.verdict).toBe("fail");
  });

  it("defaults waivers to an empty list", () => {
    expect(makeBundle().waivers).toEqual([]);
  });

  it("records the Vouch version and an optional policy hash", () => {
    const bundle = makeBundle({ policyHash: "sha256:policy" });
    expect(bundle.vouch_version).toBe(VERSION);
    expect(bundle.policy_hash).toBe("sha256:policy");
    expect(computeBundleId(bundle)).toBe(bundle.bundle_id);
  });

  it("records applied waivers and their hash", () => {
    const waiver = {
      id: "W-1",
      claim_id: "C1",
      reason: "Known outage.",
      approver: "owner",
      created_at: "2026-12-06T00:00:00.000Z",
      expires_at: "2026-12-13T00:00:00.000Z",
      status: "applied" as const,
    };
    const bundle = makeBundle({
      waivers: [waiver],
      waiversHash: "sha256:waivers",
    });
    expect(bundle.waivers).toEqual([waiver]);
    expect(bundle.waivers_hash).toBe("sha256:waivers");
  });

  it("fails when a claim has missing artifacts", () => {
    expect(
      makeBundle({
        claims: [makeClaim("pass", { missing_artifacts: ["report.json"] })],
      }).verdict,
    ).toBe("fail");
  });

  it("fails on scope violations", () => {
    expect(
      makeBundle({
        scope: {
          allowed: ["src/**"],
          actual: ["README.md"],
          violations: [
            { path: "README.md", reason: "outside the allowed scope" },
          ],
        },
      }).verdict,
    ).toBe("fail");
  });

  it("fails when the budget is exceeded", () => {
    expect(
      makeBundle({
        budget: {
          max_files: 1,
          files: 2,
          max_changed_lines: 10,
          changed_lines: 20,
          ok: false,
        },
      }).verdict,
    ).toBe("fail");
  });

  it("includes optional fields only when provided", () => {
    const without = makeBundle();
    expect(without).not.toHaveProperty("title");
    expect(without).not.toHaveProperty("rollback");

    const withOptional = makeBundle({
      title: "A title",
      rollback: "Revert the commit.",
    });
    expect(withOptional.title).toBe("A title");
    expect(withOptional.rollback).toBe("Revert the commit.");
  });
});

describe("bundle persistence and verification", () => {
  it("round-trips through writeBundle and readBundle", () => {
    const dir = tempDir();
    const path = join(dir, "evidence.json");
    const bundle = makeBundle();
    writeBundle(path, bundle);

    const loaded = readBundle(path);
    expect(loaded.bundle).toEqual(bundle);
    expect(loaded.raw).toEqual(JSON.parse(JSON.stringify(bundle)));
  });

  it("reports missing, invalid, and schema-mismatched files", () => {
    const dir = tempDir();
    expect(() => readBundle(join(dir, "missing.json"))).toThrow(/not found/);

    const invalid = join(dir, "invalid.json");
    writeFileSync(invalid, "{");
    expect(() => readBundle(invalid)).toThrow(/not valid JSON/);

    const mismatched = join(dir, "mismatched.json");
    writeFileSync(mismatched, "{}\n");
    expect(() => readBundle(mismatched)).toThrow(/does not match schema v1/);
  });

  it("rejects unknown top-level bundle keys", () => {
    const dir = tempDir();
    const path = join(dir, "future.json");
    writeFileSync(
      path,
      JSON.stringify({ ...makeBundle(), future_field: "from a newer vouch" }),
    );
    expect(() => readBundle(path)).toThrow(/does not match schema v1/);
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
    const dir = tempDir();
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

  it("detects an artifact hash mismatch", () => {
    const dir = tempDir();
    const path = join(dir, "report.json");
    writeFileSync(path, "changed\n");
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
    expect(result.ok).toBe(false);
    expect(
      result.issues.some((issue) => issue.includes("artifact hash mismatch")),
    ).toBe(true);
  });

  it("rejects an artifact path outside the repository", () => {
    const dir = tempDir();
    const outside = join(tmpdir(), "vouch-outside-artifact.txt");
    writeFileSync(outside, "secret\n");
    const bundle = makeBundle();
    bundle.claims[0]!.artifacts = [
      { path: outside, sha256: "sha256:deadbeef", bytes: 7 },
    ];
    bundle.bundle_id = computeBundleId(bundle);
    const raw = JSON.parse(JSON.stringify(bundle)) as Record<string, unknown>;
    const result = verifyBundle(bundle, raw, dir);
    expect(result.ok).toBe(false);
    expect(
      result.issues.some((issue) => issue.includes("escapes the repository")),
    ).toBe(true);
    rmSync(outside, { force: true });
  });

  it("verifies an existing artifact by relative and absolute path", () => {
    const dir = tempDir();
    const path = join(dir, "report.json");
    writeFileSync(path, "{}\n");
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

    const relative = verifyBundle(
      bundle,
      JSON.parse(JSON.stringify(bundle)) as Record<string, unknown>,
      dir,
    );
    expect(relative).toEqual({ ok: true, issues: [] });

    const absoluteBundle = makeBundle();
    absoluteBundle.claims[0]!.artifacts = [
      {
        path,
        sha256:
          "sha256:ca3d163bab055381827226140568f3bef7eaac187cebd76878e0b63e9e442356",
        bytes: 3,
      },
    ];
    absoluteBundle.bundle_id = computeBundleId(absoluteBundle);
    const absolute = verifyBundle(
      absoluteBundle,
      JSON.parse(JSON.stringify(absoluteBundle)) as Record<string, unknown>,
      dir,
    );
    expect(absolute).toEqual({ ok: true, issues: [] });
  });
});

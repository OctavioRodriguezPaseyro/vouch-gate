import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { compareCommand } from "../src/commands/compare.js";
import { buildBundle, writeBundle } from "../src/core/bundle.js";
import { compareBundles } from "../src/core/compare.js";
import type {
  CheckStatus,
  EvidenceBundle,
  EvidenceClaim,
} from "../src/schema/index.js";

const dirs: string[] = [];

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "vouch-compare-"));
  dirs.push(dir);
  return dir;
}

afterEach(() => {
  vi.restoreAllMocks();
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function claim(id: string, status: CheckStatus, code?: string): EvidenceClaim {
  return {
    id,
    statement: `${id} statement`,
    severity: "blocker",
    owner: "human",
    status,
    ...(code ? { code } : {}),
    summary: `${id} summary`,
    duration_ms: 1,
    artifacts: [],
    missing_artifacts: [],
  };
}

function bundle(claims: EvidenceClaim[]): EvidenceBundle {
  return buildBundle({
    commit: "a".repeat(40),
    base: "b".repeat(40),
    branch: "main",
    task: "COMPARE",
    catalogHash: "sha256:catalog",
    changeHash: "sha256:change",
    claims,
    scope: { allowed: [], actual: [], violations: [] },
    budget: {
      max_files: 10,
      files: 0,
      max_changed_lines: 100,
      changed_lines: 0,
      ok: true,
    },
    trustedBase: [],
    assumptions: [],
    notCovered: [],
    worktreeDirty: false,
    startedAt: "2026-12-05T00:00:00.000Z",
    finishedAt: "2026-12-05T00:00:01.000Z",
  });
}

describe("bundle comparison", () => {
  it("classifies regressions, pre-existing failures, and fixes", () => {
    const base = bundle([
      claim("REG-1", "pass"),
      claim("OLD-1", "fail", "SAME"),
      claim("CHANGED-1", "fail", "OLD_CODE"),
      claim("FIXED-1", "fail", "FIXED"),
      claim("STABLE-1", "pass"),
      claim("REMOVED-1", "pass"),
    ]);
    const head = bundle([
      claim("REG-1", "fail", "NEW_CODE"),
      claim("OLD-1", "fail", "SAME"),
      claim("CHANGED-1", "fail", "NEW_CODE"),
      claim("FIXED-1", "pass"),
      claim("STABLE-1", "pass"),
      claim("NEW-1", "pass"),
    ]);

    const comparison = compareBundles(base, head);
    const kinds = new Map(
      comparison.claims.map((entry) => [entry.id, entry.kind]),
    );

    expect(kinds.get("REG-1")).toBe("new_failure");
    expect(kinds.get("OLD-1")).toBe("pre_existing_failure");
    expect(kinds.get("CHANGED-1")).toBe("changed_failure");
    expect(kinds.get("FIXED-1")).toBe("fixed");
    expect(kinds.get("STABLE-1")).toBe("unchanged");
    expect(kinds.get("NEW-1")).toBe("new_claim");
    expect(kinds.get("REMOVED-1")).toBe("removed_claim");

    const old = comparison.claims.find((entry) => entry.id === "OLD-1");
    expect(old?.base).toEqual({
      status: "fail",
      code: "SAME",
      summary: "OLD-1 summary",
    });
    expect(old?.head).toEqual({
      status: "fail",
      code: "SAME",
      summary: "OLD-1 summary",
    });
    const stable = comparison.claims.find((entry) => entry.id === "STABLE-1");
    expect(stable?.base).not.toHaveProperty("code");
    expect(stable?.base).toEqual({
      status: "pass",
      summary: "STABLE-1 summary",
    });
    expect(comparison.summary).toEqual({
      new_failures: 1,
      changed_failures: 1,
      pre_existing_failures: 1,
      fixed: 1,
      unchanged: 1,
      new_claims: 1,
      removed_claims: 1,
    });
    expect(comparison.has_new_failures).toBe(true);
  });

  it("classifies error statuses as failures", () => {
    const base = bundle([
      claim("ERROR-SAME", "error", "TOOL_ERROR"),
      claim("ERROR-FIXED", "error", "TOOL_ERROR"),
      claim("PASS-1", "pass"),
    ]);
    const head = bundle([
      claim("ERROR-SAME", "error", "TOOL_ERROR"),
      claim("ERROR-FIXED", "pass"),
      claim("PASS-1", "error", "TOOL_ERROR"),
    ]);

    const comparison = compareBundles(base, head);
    const kinds = new Map(
      comparison.claims.map((entry) => [entry.id, entry.kind]),
    );

    expect(kinds.get("ERROR-SAME")).toBe("pre_existing_failure");
    expect(kinds.get("ERROR-FIXED")).toBe("fixed");
    expect(kinds.get("PASS-1")).toBe("new_failure");
    expect(comparison.summary.new_failures).toBe(1);
    expect(comparison.summary.pre_existing_failures).toBe(1);
    expect(comparison.summary.fixed).toBe(1);
  });

  it("writes bundles and reports through the CLI command", () => {
    const dir = tempDir();
    const basePath = join(dir, "base.json");
    const headPath = join(dir, "head.json");
    writeBundle(
      basePath,
      bundle([claim("OLD-1", "fail", "SAME"), claim("FIXED-1", "fail")]),
    );
    writeBundle(
      headPath,
      bundle([claim("OLD-1", "fail", "SAME"), claim("FIXED-1", "pass")]),
    );

    const logs: string[] = [];
    vi.spyOn(console, "log").mockImplementation((...args: unknown[]) => {
      logs.push(args.join(" "));
    });

    expect(compareCommand({ base: basePath, head: headPath })).toBe(0);
    expect(logs.join("\n")).toContain("pre-existing failure");
    expect(logs.join("\n")).toContain("No new failures.");

    expect(
      compareCommand({ base: basePath, head: headPath, strict: true }),
    ).toBe(0);
  });

  it("rejects tampered bundles and missing arguments", () => {
    const dir = tempDir();
    const basePath = join(dir, "base.json");
    const headPath = join(dir, "head.json");
    writeBundle(basePath, bundle([claim("A", "pass")]));
    writeBundle(headPath, bundle([claim("A", "fail")]));

    const tampered = JSON.parse(readFileSync(headPath, "utf8")) as {
      bundle_id: string;
    };
    tampered.bundle_id = "sha256:tampered";
    writeFileSync(headPath, `${JSON.stringify(tampered, null, 2)}\n`);

    expect(() => compareCommand({ base: basePath, head: headPath })).toThrow(
      /integrity check/,
    );
    expect(() => compareCommand({ base: basePath })).toThrow(
      /requires --base and --head/,
    );
  });
});

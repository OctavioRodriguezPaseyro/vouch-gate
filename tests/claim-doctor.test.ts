import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { diagnoseClaims } from "../src/core/claim-doctor.js";
import { sha256File } from "../src/core/hash.js";
import type { Claim, ClaimApproval } from "../src/schema/index.js";

const APPROVAL_HASH = `sha256:${"a".repeat(64)}`;

function approved(...claimIds: string[]): Map<string, ClaimApproval> {
  return new Map(
    claimIds.map((claimId) => [
      claimId,
      {
        claim_id: claimId,
        repository_id: "test/repo",
        status: "approved" as const,
        subject_hash: APPROVAL_HASH,
        claim_hash: APPROVAL_HASH,
        policy_hash: APPROVAL_HASH,
        artifacts_hash: APPROVAL_HASH,
      },
    ]),
  );
}

const dirs: string[] = [];

function tempRepo(): string {
  const dir = mkdtempSync(join(tmpdir(), "vouch-doctor-"));
  dirs.push(dir);
  mkdirSync(join(dir, "src"), { recursive: true });
  mkdirSync(join(dir, "fixtures"), { recursive: true });
  writeFileSync(join(dir, "src", "auth.ts"), "export const auth = true;\n");
  writeFileSync(join(dir, "fixtures", "good.json"), "{}\n");
  writeFileSync(join(dir, "fixtures", "bad.json"), "{}\n");
  return dir;
}

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function sourceHash(dir: string): string {
  return `sha256:${sha256File(join(dir, "src", "auth.ts"))}`;
}

function claim(dir: string, overrides: Partial<Claim> = {}): Claim {
  return {
    id: "AUTH",
    statement: "The auth invariant holds.",
    severity: "blocker",
    owner: "human",
    always_run: true,
    check: "true",
    timeout_seconds: 60,
    sources: [
      {
        kind: "code",
        relation: "implemented_in",
        path: "src/auth.ts",
        hash: sourceHash(dir),
      },
    ],
    calibration: {
      good: "fixtures/good.json",
      bad: "fixtures/bad.json",
      cases: [],
      runs: 1,
    },
    artifacts: [],
    tags: [],
    ...overrides,
  };
}

describe("diagnoseClaims", () => {
  it("reports a fresh claim", () => {
    const dir = tempRepo();
    const report = diagnoseClaims([claim(dir)], dir, approved("AUTH"));

    expect(report.claims[0]).toMatchObject({
      source: "resolved",
      calibration: "current",
      lifecycle: "active",
      approval: "approved",
      summary: "fresh",
    });
    expect(report.counts.fresh).toBe(1);
  });

  it("reports a changed source without claiming the guarantee is false", () => {
    const dir = tempRepo();
    const current = claim(dir);
    writeFileSync(join(dir, "src", "auth.ts"), "export const auth = false;\n");

    const report = diagnoseClaims([current], dir, approved("AUTH"));
    expect(report.claims[0]).toMatchObject({
      source: "changed",
      calibration: "stale",
      summary: "needs-review",
    });
    expect(
      report.diagnostics.some((item) => item.code === "SOURCE_CHANGED"),
    ).toBe(true);
  });

  it("reports a missing source as unsupported", () => {
    const dir = tempRepo();
    const current = claim(dir);
    rmSync(join(dir, "src", "auth.ts"));

    const report = diagnoseClaims([current], dir, approved("AUTH"));
    expect(report.claims[0]).toMatchObject({
      source: "missing",
      summary: "unsupported",
    });
    expect(
      report.diagnostics.some((item) => item.code === "SOURCE_MISSING"),
    ).toBe(true);
  });

  it("distinguishes an ambiguous source from a missing one", () => {
    const dir = tempRepo();
    const report = diagnoseClaims(
      [
        claim(dir, {
          sources: [
            { kind: "code", relation: "implemented_in", path: "src/auth.ts" },
          ],
        }),
      ],
      dir,
      approved("AUTH"),
    );

    expect(report.claims[0]).toMatchObject({
      source: "ambiguous",
      summary: "needs-review",
    });
  });

  it("reports an undeclared source without pretending it is resolved", () => {
    const dir = tempRepo();
    const report = diagnoseClaims(
      [claim(dir, { sources: [] })],
      dir,
      approved("AUTH"),
    );

    expect(report.claims[0]?.source).toBe("not_declared");
    expect(report.claims[0]?.summary).toBe("fresh");
    expect(
      report.diagnostics.some((item) => item.code === "SOURCE_NOT_DECLARED"),
    ).toBe(true);
  });

  it("reports a missing calibration fixture as an error", () => {
    const dir = tempRepo();
    rmSync(join(dir, "fixtures", "bad.json"));

    const report = diagnoseClaims([claim(dir)], dir, approved("AUTH"));
    expect(report.claims[0]).toMatchObject({
      calibration: "error",
      summary: "unsupported",
    });
    expect(
      report.diagnostics.some(
        (item) => item.code === "CALIBRATION_FIXTURE_MISSING",
      ),
    ).toBe(true);
  });

  it("reports an uncalibrated claim as needing review", () => {
    const dir = tempRepo();
    const report = diagnoseClaims(
      [claim(dir, { calibration: undefined })],
      dir,
      approved("AUTH"),
    );

    expect(report.claims[0]).toMatchObject({
      calibration: "uncalibrated",
      summary: "needs-review",
    });
  });

  it("reports lifecycle and supersedes cycles separately", () => {
    const dir = tempRepo();
    const a = claim(dir, { id: "A" });
    const b = claim(dir, { id: "B", supersedes: ["A"] });
    const report = diagnoseClaims([a, b], dir, approved("A", "B"));
    const aReport = report.claims.find((item) => item.claim_id === "A");

    expect(aReport).toMatchObject({
      lifecycle: "superseded",
      summary: "superseded",
    });

    const cycleA = claim(dir, { id: "A", supersedes: ["B"] });
    const cycleB = claim(dir, { id: "B", supersedes: ["A"] });
    const cycleReport = diagnoseClaims(
      [cycleA, cycleB],
      dir,
      approved("A", "B"),
    );
    expect(
      cycleReport.diagnostics.some((item) => item.code === "SUPERSEDES_CYCLE"),
    ).toBe(true);
  });

  it("keeps pending approvals informational when enforcement is off", () => {
    const dir = tempRepo();
    const report = diagnoseClaims([claim(dir)], dir, undefined, false);

    expect(report.claims[0]).toMatchObject({
      approval: "pending",
      summary: "fresh",
    });
    expect(
      report.diagnostics.find((item) => item.code === "APPROVAL_PENDING")
        ?.severity,
    ).toBe("info");
  });

  it("does not treat a human owner as an approval", () => {
    const dir = tempRepo();
    const report = diagnoseClaims([claim(dir)], dir, new Map());

    expect(report.claims[0]).toMatchObject({
      owner: "human",
      approval: "pending",
      summary: "pending",
    });
    expect(
      report.diagnostics.some((item) => item.code === "APPROVAL_PENDING"),
    ).toBe(true);
  });

  it("reports a missing supersedes target", () => {
    const dir = tempRepo();
    const report = diagnoseClaims(
      [claim(dir, { id: "A", supersedes: ["MISSING"] })],
      dir,
      approved("A"),
    );

    expect(
      report.diagnostics.some(
        (item) => item.code === "SUPERSEDES_TARGET_MISSING",
      ),
    ).toBe(true);
  });
});

import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { initCommand } from "../src/commands/init.js";
import {
  claimsDoctorCommand,
  claimsGraphCommand,
} from "../src/commands/claims.js";

const dirs: string[] = [];

function tempRepo(): string {
  const dir = mkdtempSync(join(tmpdir(), "vouch-claims-command-"));
  dirs.push(dir);
  initCommand({ cwd: dir });
  return dir;
}

afterEach(() => {
  vi.restoreAllMocks();
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("claims doctor and graph commands", () => {
  it("runs doctor without mutation and supports strict mode", () => {
    const dir = tempRepo();
    const log = vi.spyOn(console, "log").mockImplementation(() => {});

    expect(claimsDoctorCommand({ cwd: dir })).toBe(0);
    expect(claimsDoctorCommand({ cwd: dir, json: true })).toBe(0);
    const report = JSON.parse(String(log.mock.calls.at(-1)?.[0]));
    expect(report.claims).toHaveLength(1);
    expect(report.claims[0]?.claim_id).toBe("EXAMPLE-001");

    expect(claimsDoctorCommand({ cwd: dir, strict: true })).toBe(1);
  });

  it("prints a graph as JSON", () => {
    const dir = tempRepo();
    const log = vi.spyOn(console, "log").mockImplementation(() => {});

    expect(claimsGraphCommand({ cwd: dir, json: true })).toBe(0);
    const graph = JSON.parse(String(log.mock.calls.at(-1)?.[0]));
    expect(graph.version).toBe(1);
    expect(
      graph.nodes.some(
        (node: { id: string }) => node.id === "claim:EXAMPLE-001",
      ),
    ).toBe(true);
    expect(
      graph.edges.some(
        (edge: { relation: string }) => edge.relation === "executed_by",
      ),
    ).toBe(true);
  });

  it("fails on malformed config regardless of strict mode", () => {
    const dir = tempRepo();
    writeFileSync(
      join(dir, ".vouch", "claims.yaml"),
      "version: 1\nclaims: [\n",
    );

    expect(() => claimsDoctorCommand({ cwd: dir })).toThrow();
    expect(() => claimsDoctorCommand({ cwd: dir, strict: true })).toThrow();
  });
});

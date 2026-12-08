import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { initCommand } from "../src/commands/init.js";
import {
  claimsDoctorCommand,
  claimsGraphCommand,
  claimsRehashCommand,
} from "../src/commands/claims.js";
import { sha256File } from "../src/core/hash.js";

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

  it("rehashes a source only with explicit --write", () => {
    const dir = tempRepo();
    const sourcePath = join(dir, "source.js");
    writeFileSync(sourcePath, "one\n");
    const oldHash = `sha256:${sha256File(sourcePath)}`;
    const claimsPath = join(dir, ".vouch", "claims.yaml");
    writeFileSync(
      claimsPath,
      `# keep this comment
version: 1
claims:
  - id: SOURCE-1
    statement: "A source-backed claim is rehashed explicitly."
    severity: blocker
    owner: human
    always_run: false
    check: "true"
    # source comment
    sources:
      - kind: code
        relation: implemented_in
        path: source.js
        hash: ${oldHash}

  - id: SOURCE-2
    statement: "Another claim remains untouched."
    severity: high
    owner: human
    always_run: false
    check: "true"
    sources:
      - kind: code
        relation: implemented_in
        path: other.js
        hash: sha256:${"a".repeat(64)}
`,
    );
    writeFileSync(sourcePath, "two\n");
    const newHash = `sha256:${sha256File(sourcePath)}`;
    vi.spyOn(console, "log").mockImplementation(() => {});

    expect(claimsRehashCommand({ cwd: dir, claim: "SOURCE-1" })).toBe(0);
    expect(readFileSync(claimsPath, "utf8")).toContain(oldHash);

    expect(
      claimsRehashCommand({ cwd: dir, claim: "SOURCE-1", write: true }),
    ).toBe(0);
    const updated = readFileSync(claimsPath, "utf8");
    expect(updated).toContain(newHash);
    expect(updated).not.toContain(oldHash);
    expect(updated).toContain("# keep this comment");
    expect(updated).toContain("# source comment");
    expect(updated).toContain(`sha256:${"a".repeat(64)}`);
    expect(updated).not.toContain("runs: 1");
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

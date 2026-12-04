import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { initCommand } from "../src/commands/init.js";
import { loadConfig, validateConfig } from "../src/core/config.js";

const dirs: string[] = [];

function tempRepo(): string {
  const dir = mkdtempSync(join(tmpdir(), "vouch-config-"));
  dirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("init + validate", () => {
  it("creates a valid scaffold", () => {
    const dir = tempRepo();
    initCommand({ cwd: dir });

    const { config, issues } = validateConfig({ cwd: dir });
    expect(issues).toEqual([]);
    expect(config?.claimsFile.claims).toHaveLength(1);
    expect(config?.claimsFile.claims[0]?.id).toBe("EXAMPLE-001");
  });

  it("rejects duplicate claim ids", () => {
    const dir = tempRepo();
    initCommand({ cwd: dir });
    const claimsPath = join(dir, ".vouch", "claims.yaml");
    const text = readFileSync(claimsPath, "utf8");
    const duplicated = `${text}
  - id: EXAMPLE-001
    statement: "A duplicate claim with the same id."
    severity: blocker
    owner: human
    check: "true"
`;
    writeFileSync(claimsPath, duplicated);

    const { issues } = validateConfig({ cwd: dir });
    expect(issues.join("\n")).toContain("duplicate claim id");
  });

  it("rejects a change selection that is not in the catalog", () => {
    const dir = tempRepo();
    initCommand({ cwd: dir });
    const changePath = join(dir, ".vouch", "change.yaml");
    const text = readFileSync(changePath, "utf8");
    writeFileSync(changePath, text.replace("  - EXAMPLE-001", "  - MISSING-1"));

    const { issues } = validateConfig({ cwd: dir });
    expect(issues.join("\n")).toContain("unknown claim");
  });

  it("loads defaults for omitted policy sections", () => {
    const dir = tempRepo();
    initCommand({ cwd: dir });
    const policyPath = join(dir, ".vouch", "policy.yaml");
    writeFileSync(policyPath, "version: 1\n");

    const config = loadConfig({ cwd: dir });
    expect(config.policy.require.severities).toEqual(["blocker"]);
    expect(config.policy.limits.max_files).toBe(20);
  });

  it("does not scaffold require_label", () => {
    const dir = tempRepo();
    initCommand({ cwd: dir });
    const policyPath = join(dir, ".vouch", "policy.yaml");
    expect(readFileSync(policyPath, "utf8")).not.toContain("require_label");
  });

  it("rejects require_label because it is not enforced", () => {
    const dir = tempRepo();
    initCommand({ cwd: dir });
    const policyPath = join(dir, ".vouch", "policy.yaml");
    writeFileSync(
      policyPath,
      `version: 1
claim_changes:
  require_label: "vouch/allow-claim-change"
`,
    );

    const { issues } = validateConfig({ cwd: dir });
    expect(issues.join("\n")).toContain(
      "require_label is declared but not enforced",
    );
  });
});

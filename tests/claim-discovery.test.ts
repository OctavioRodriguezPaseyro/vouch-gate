import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { discoverClaims } from "../src/claims/discover.js";
import { initCommand } from "../src/commands/init.js";
import { claimsDiscoverCommand } from "../src/commands/claims.js";
import { ClaimsFileSchema } from "../src/schema/index.js";
import { parseYamlDocument } from "../src/core/yaml.js";

const dirs: string[] = [];

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "vouch-discover-"));
  dirs.push(dir);
  return dir;
}

function write(dir: string, path: string, content: string): void {
  mkdirSync(join(dir, dirname(path)), { recursive: true });
  writeFileSync(join(dir, path), content);
}

function git(dir: string, args: string[]): string {
  const result = spawnSync("git", args, { cwd: dir, encoding: "utf8" });
  if (result.status !== 0) {
    throw new Error(`git ${args.join(" ")}: ${result.stderr}`);
  }
  return result.stdout.trim();
}

afterEach(() => {
  vi.restoreAllMocks();
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("claim discovery", () => {
  it("compiles a declared ADR claim with an annotated test", () => {
    const dir = tempDir();
    write(
      dir,
      "docs/adr/0001-api.md",
      "<!-- vouch:claim id=API-404 severity=blocker -->\nThe API returns 404 for unknown ids.\n<!-- /vouch:claim -->\n",
    );
    write(
      dir,
      "tests/api.test.mjs",
      '// @vouch claim=API-404 test="returns 404"\nimport test from "node:test";\n',
    );

    const report = discoverClaims({
      repoRoot: dir,
      adr: ["docs/adr"],
      tests: ["tests"],
      runner: "node-test",
    });

    expect(report.scanned.test_files).toBe(1);
    expect(report.candidates[0]).toMatchObject({
      id: "API-404",
      strength: "declared",
      match: "annotation",
    });
    expect(report.claims).toHaveLength(1);
    const claim = report.claims[0]!;
    expect(claim.owner).toBe("human");
    expect(claim.statement_source).toMatchObject({
      kind: "adr",
      path: "docs/adr/0001-api.md",
    });
    expect(claim.source?.hash).toMatch(/^sha256:[a-f0-9]{64}$/);
    expect(claim.check).toContain("node --test");
  });

  it("reports a declared statement without a test as a coverage gap", () => {
    const dir = tempDir();
    write(
      dir,
      "docs/adr/0002-time.md",
      "<!-- vouch:claim id=TIME-1 severity=blocker -->\nTime values keep millisecond precision.\n<!-- /vouch:claim -->\n",
    );
    const report = discoverClaims({ repoRoot: dir, adr: ["docs/adr"] });
    expect(report.candidates).toMatchObject([
      { id: "TIME-1", strength: "coverage-gap" },
    ]);
    expect(report.claims).toHaveLength(0);
  });

  it("treats ADR documents without blocks as candidates and ignores fenced examples", () => {
    const dir = tempDir();
    write(
      dir,
      "adr/0003-signing.md",
      [
        "# Bundle signatures use an explicit Ed25519 trust anchor",
        "",
        "Example only:",
        "```md",
        "<!-- vouch:claim id=FAKE-1 -->",
        "A fenced claim must not be discovered.",
        "<!-- /vouch:claim -->",
        "```",
        "",
      ].join("\n"),
    );
    const report = discoverClaims({ repoRoot: dir });
    expect(report.scanned.statement_sources).toBe(0);
    expect(report.candidates).toHaveLength(1);
    expect(report.candidates[0]).toMatchObject({
      strength: "candidate",
      statement: "Bundle signatures use an explicit Ed25519 trust anchor",
    });
    expect(report.claims).toHaveLength(0);
  });

  it("suggests a test linked by id mention with an agent-owned draft", () => {
    const dir = tempDir();
    write(
      dir,
      "catalog.md",
      [
        "| ID | Area | Severity | Description |",
        "| --- | --- | --- | --- |",
        "| FMT-1 | format | high | formatLabel trims whitespace. |",
      ].join("\n"),
    );
    write(
      dir,
      "tests/format.test.mjs",
      '// FMT-1 covers this behavior\nimport test from "node:test";\n',
    );
    const report = discoverClaims({
      repoRoot: dir,
      catalog: ["catalog.md"],
      tests: ["tests"],
      runner: "node-test",
    });
    expect(report.candidates[0]).toMatchObject({
      id: "FMT-1",
      strength: "suggested",
      match: "id-mention",
      test: "tests/format.test.mjs",
    });
    expect(report.claims).toHaveLength(1);
    expect(report.claims[0]).toMatchObject({
      owner: "agent",
      statement: "formatLabel trims whitespace.",
    });
    expect(report.claims[0]?.tags).toContain("suggested");
  });

  it("keeps unannotated tests as gaps and drafts placeholders only with --include-gaps", () => {
    const dir = tempDir();
    write(
      dir,
      "tests/format.test.mjs",
      'import test from "node:test";\ntest("trims whitespace", () => {});\n',
    );
    const report = discoverClaims({ repoRoot: dir, tests: ["tests"] });
    expect(report.candidates[0]).toMatchObject({
      strength: "gap",
      statement: "Tests in tests/format.test.mjs pass: trims whitespace.",
    });
    expect(report.claims).toHaveLength(0);

    const withGaps = discoverClaims({
      repoRoot: dir,
      tests: ["tests"],
      includeGaps: true,
    });
    expect(withGaps.claims).toHaveLength(1);
    expect(withGaps.claims[0]).toMatchObject({
      severity: "low",
      owner: "agent",
    });
    expect(withGaps.claims[0]?.tags).toContain("test-only");
    expect(withGaps.claims[0]?.id).toMatch(/^TEST-/);
  });

  it("never writes the lock, refuses drafts inside .vouch, and never overwrites", async () => {
    const dir = tempDir();
    initCommand({ cwd: dir });
    write(
      dir,
      "tests/format.test.mjs",
      'import test from "node:test";\ntest("trims whitespace", () => {});\n',
    );
    const lockBefore = readFileSync(join(dir, ".vouch", "claims.yaml"), "utf8");
    vi.spyOn(console, "log").mockImplementation(() => {});

    await expect(
      claimsDiscoverCommand({
        cwd: dir,
        out: ".vouch/claims.yaml",
        includeGaps: true,
      }),
    ).rejects.toThrow(/outside the trust base/);
    expect(
      await claimsDiscoverCommand({
        cwd: dir,
        out: "claims.draft.yaml",
        includeGaps: true,
      }),
    ).toBe(0);

    const lockAfter = readFileSync(join(dir, ".vouch", "claims.yaml"), "utf8");
    expect(lockAfter).toBe(lockBefore);
    const draft = parseYamlDocument(
      readFileSync(join(dir, "claims.draft.yaml"), "utf8"),
    );
    expect(ClaimsFileSchema.safeParse(draft).success).toBe(true);

    await expect(
      claimsDiscoverCommand({
        cwd: dir,
        out: "claims.draft.yaml",
        includeGaps: true,
      }),
    ).rejects.toThrow(/already exists/);
  });

  it("works without a .vouch directory or a git checkout", async () => {
    const dir = tempDir();
    write(
      dir,
      "tests/api.test.mjs",
      'import test from "node:test";\ntest("returns 404", () => {});\n',
    );
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    expect(await claimsDiscoverCommand({ cwd: dir, json: true })).toBe(0);
    const report = JSON.parse(String(log.mock.calls.at(-1)?.[0]));
    expect(report.version).toBe(1);
    expect(report.scanned.test_files).toBe(1);
    expect(report.candidates[0]?.strength).toBe("gap");
    expect(report.claims).toHaveLength(0);
  });

  it("suggests a revert mutant from the commit that added the test", () => {
    const dir = tempDir();
    git(dir, ["init", "-q", "-b", "main"]);
    git(dir, ["config", "user.email", "discover@example.invalid"]);
    git(dir, ["config", "user.name", "Discover"]);
    write(dir, "src/api.js", "export const code = 500;\n");
    git(dir, ["add", "-A"]);
    git(dir, ["commit", "-qm", "initial implementation"]);

    write(dir, "src/api.js", "export const code = 404;\n");
    write(
      dir,
      "tests/api.test.mjs",
      'import test from "node:test";\ntest("returns 404", () => {});\n',
    );
    git(dir, ["add", "-A"]);
    git(dir, ["commit", "-qm", "fix unknown id"]);
    const fix = git(dir, ["rev-parse", "HEAD"]);

    const report = discoverClaims({
      repoRoot: dir,
      tests: ["tests"],
      includeGaps: true,
    });
    expect(report.claims).toHaveLength(1);
    expect(report.claims[0]?.calibration?.cases[0]?.mutant).toMatchObject({
      revert: fix,
      paths: ["src/api.js"],
    });
  });

  it("is deterministic across runs", () => {
    const dir = tempDir();
    write(
      dir,
      "tests/a.test.mjs",
      '// @vouch claim=A-1\nimport test from "node:test";\n',
    );
    write(
      dir,
      "docs/adr/0001-a.md",
      "<!-- vouch:claim id=A-1 severity=high -->\nA claim with a stable statement.\n<!-- /vouch:claim -->\n",
    );
    const first = discoverClaims({
      repoRoot: dir,
      tests: ["tests"],
      adr: ["docs/adr"],
    });
    const second = discoverClaims({
      repoRoot: dir,
      tests: ["tests"],
      adr: ["docs/adr"],
    });
    expect(JSON.stringify(second)).toBe(JSON.stringify(first));
  });
});

import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gateCommand } from "../src/commands/gate.js";
import { mutantsRefreshCommand } from "../src/commands/mutants.js";
import { runCommand } from "../src/commands/run.js";
import { validateConfig } from "../src/core/config.js";
import {
  ClaimsFileSchema,
  type EvidenceBundle,
  type GateResult,
} from "../src/schema/index.js";

const dirs: string[] = [];

function git(dir: string, ...args: string[]): string {
  return execFileSync("git", args, {
    cwd: dir,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
}

function commitAll(dir: string, message: string): void {
  execFileSync("git", ["add", "-A"], { cwd: dir, stdio: "ignore" });
  execFileSync("git", ["commit", "-m", message], {
    cwd: dir,
    stdio: "ignore",
  });
}

const BUGGY = "export const value = 1;\n";
const FIXED = "export const value = 2;\n";
const BUGGY_FN = "export function value() {\n  return 1;\n}\n";
const FIXED_FN = "export function value() {\n  return 2;\n}\n";

function createRepo(
  options: { dependency?: boolean; multiline?: boolean } = {},
): {
  dir: string;
  fix: string;
  fixed: string;
} {
  const dir = mkdtempSync(join(tmpdir(), "vouch-mutant-"));
  dirs.push(dir);
  git(dir, "init");
  git(dir, "config", "user.email", "mutant@example.com");
  git(dir, "config", "user.name", "Mutant");
  mkdirSync(join(dir, "lib"), { recursive: true });
  mkdirSync(join(dir, "test"), { recursive: true });
  mkdirSync(join(dir, ".vouch"), { recursive: true });
  writeFileSync(
    join(dir, ".gitignore"),
    "node_modules/\n.vouch/artifacts/\n.vouch/evidence.json\n.vouch/gate.json\n",
  );
  const buggy = options.multiline ? BUGGY_FN : BUGGY;
  const fixed = options.multiline ? FIXED_FN : FIXED;
  const value = options.multiline ? "value()" : "value";
  writeFileSync(join(dir, "lib", "value.mjs"), buggy);
  const dependencyImport = options.dependency
    ? 'import { ok } from "marker";\n'
    : "";
  const dependencyCheck = options.dependency ? "!ok || " : "";
  writeFileSync(
    join(dir, "test", "value.test.mjs"),
    `${dependencyImport}import { value } from "../lib/value.mjs";
if (${dependencyCheck}${value} !== 2) {
  console.error("value mismatch: expected 2");
  process.exit(1);
}
`,
  );
  if (options.dependency) {
    mkdirSync(join(dir, "node_modules", "marker"), { recursive: true });
    writeFileSync(
      join(dir, "node_modules", "marker", "package.json"),
      '{"name":"marker","version":"1.0.0","type":"module","exports":"./index.js"}\n',
    );
    writeFileSync(
      join(dir, "node_modules", "marker", "index.js"),
      "export const ok = true;\n",
    );
  }
  commitAll(dir, "buggy value with failing test");
  writeFileSync(join(dir, "lib", "value.mjs"), fixed);
  commitAll(dir, "fix value");
  return { dir, fix: git(dir, "rev-parse", "HEAD"), fixed };
}

function createWideRepo(): { dir: string; fix: string; fixed: string } {
  const dir = mkdtempSync(join(tmpdir(), "vouch-mutant-wide-"));
  dirs.push(dir);
  git(dir, "init");
  git(dir, "config", "user.email", "mutant@example.com");
  git(dir, "config", "user.name", "Mutant");
  mkdirSync(join(dir, "lib"), { recursive: true });
  mkdirSync(join(dir, "test"), { recursive: true });
  mkdirSync(join(dir, ".vouch"), { recursive: true });
  writeFileSync(
    join(dir, ".gitignore"),
    ".vouch/artifacts/\n.vouch/evidence.json\n.vouch/gate.json\n",
  );
  const lines = Array.from(
    { length: 20 },
    (_, index) => `export const line${index + 1} = ${index + 1};`,
  );
  writeFileSync(join(dir, "lib", "value.mjs"), `${lines.join("\n")}\n`);
  writeFileSync(
    join(dir, "test", "value.test.mjs"),
    `import { line10 } from "../lib/value.mjs";
if (line10 !== 100) {
  console.error("line10 mismatch");
  process.exit(1);
}
`,
  );
  commitAll(dir, "buggy wide value");
  lines[9] = "export const line10 = 100;";
  const fixed = `${lines.join("\n")}\n`;
  writeFileSync(join(dir, "lib", "value.mjs"), fixed);
  commitAll(dir, "fix line10");
  return { dir, fix: git(dir, "rev-parse", "HEAD"), fixed };
}

function writeClaims(
  dir: string,
  calibration: string,
  check = "node test/value.test.mjs",
): void {
  writeFileSync(
    join(dir, ".vouch", "claims.yaml"),
    `version: 1
claims:
  - id: VALUE-001
    statement: "The value is two."
    severity: blocker
    owner: human
    always_run: true
    check: "${check}"
    timeout_seconds: 60
    calibration:
${calibration}
`,
  );
  writeFileSync(
    join(dir, ".vouch", "change.yaml"),
    `version: 1
task: MUTANT-CALIBRATION
scope:
  allow: ["lib/**", "test/**"]
  deny: []
claims: [VALUE-001]
`,
  );
  writeFileSync(
    join(dir, ".vouch", "policy.yaml"),
    `version: 1
require:
  severities: [blocker]
  human_owned_blockers: true
  calibration: true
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
  commitAll(dir, "configure mutant calibration");
}

function evidence(dir: string): EvidenceBundle {
  return JSON.parse(
    readFileSync(join(dir, ".vouch", "evidence.json"), "utf8"),
  ) as EvidenceBundle;
}

function gateResult(dir: string): GateResult {
  return JSON.parse(
    readFileSync(join(dir, ".vouch", "gate.json"), "utf8"),
  ) as GateResult;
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

describe("mutant calibration", () => {
  it("uses the normal run as the good baseline and reverts the fix", async () => {
    const { dir, fix, fixed } = createRepo();
    writeClaims(
      dir,
      `      cases:
        - name: pre-fix regression
          mutant:
            revert: ${fix}
            paths: [lib/value.mjs]`,
    );

    await runCommand({ cwd: dir, base: "HEAD" });

    const calibration = evidence(dir).claims[0]!.calibration;
    expect(calibration?.good).toBe("pass");
    expect(calibration?.status).toBe("calibrated");
    expect(calibration?.cases[0]).toMatchObject({
      name: "pre-fix regression",
      kind: "mutant",
      status: "fail",
      reason_verified: true,
    });
    expect(calibration?.cases[0]?.mutant).toContain(fix.slice(0, 12));
    expect(calibration?.cases[0]?.mutant_hash).toMatch(/^sha256:[a-f0-9]{64}$/);
    expect(readFileSync(join(dir, "lib", "value.mjs"), "utf8")).toBe(fixed);
    expect(await gateCommand({ cwd: dir, allowTrivialBase: true })).toBe(0);
  });

  it("links node_modules into the temporary worktree", async () => {
    const { dir, fix } = createRepo({ dependency: true });
    writeClaims(
      dir,
      `      cases:
        - name: pre-fix regression
          mutant:
            revert: ${fix}
            paths: [lib/value.mjs]`,
    );

    await runCommand({ cwd: dir, base: "HEAD" });

    const calibration = evidence(dir).claims[0]!.calibration;
    expect(calibration?.status).toBe("calibrated");
    expect(calibration?.cases[0]?.status).toBe("fail");
    expect(calibration?.cases[0]?.summary).toContain("value mismatch");
  });

  it("resolves a comment inside the fix hunk with a 3-way merge", async () => {
    const { dir, fix, fixed } = createRepo({ multiline: true });
    const withComment = fixed.replace(
      "}\n",
      "  // comment inside the hunk\n}\n",
    );
    writeFileSync(join(dir, "lib", "value.mjs"), withComment);
    commitAll(dir, "comment inside the fix hunk");
    writeClaims(
      dir,
      `      cases:
        - name: pre-fix regression
          mutant:
            revert: ${fix}
            paths: [lib/value.mjs]`,
    );

    await runCommand({ cwd: dir, base: "HEAD" });

    const calibration = evidence(dir).claims[0]!.calibration;
    expect(calibration?.status).toBe("calibrated");
    expect(calibration?.cases[0]?.status).toBe("fail");
    expect(calibration?.cases[0]?.summary).toContain("value mismatch");
    expect(readFileSync(join(dir, "lib", "value.mjs"), "utf8")).toBe(
      withComment,
    );
  });

  it("accepts a clean three-way merge without conflict markers", async () => {
    const { dir, fix, fixed } = createWideRepo();
    const lines = fixed.split("\n");
    lines.splice(7, 0, "// comment before the fix hunk");
    const withComment = lines.join("\n");
    writeFileSync(join(dir, "lib", "value.mjs"), withComment);
    commitAll(dir, "comment before the fix hunk");
    writeClaims(
      dir,
      `      cases:
        - name: pre-fix regression
          mutant:
            revert: ${fix}
            paths: [lib/value.mjs]`,
    );

    await runCommand({ cwd: dir, base: "HEAD" });

    const calibration = evidence(dir).claims[0]!.calibration;
    expect(calibration?.status).toBe("calibrated");
    expect(calibration?.cases[0]?.status).toBe("fail");
    expect(calibration?.cases[0]?.summary).toContain("line10 mismatch");
    expect(readFileSync(join(dir, "lib", "value.mjs"), "utf8")).toBe(
      withComment,
    );
  });

  it("copies an uncommitted local trust base into the mutant worktree", async () => {
    const { dir, fix } = createRepo();
    writeClaims(
      dir,
      `      cases:
        - name: pre-fix regression
          mutant:
            revert: ${fix}
            paths: [lib/value.mjs]`,
      "node .vouch/checks/uncommitted.mjs",
    );
    mkdirSync(join(dir, ".vouch", "checks"), { recursive: true });
    writeFileSync(
      join(dir, ".vouch", "checks", "uncommitted.mjs"),
      `import { value } from "../../lib/value.mjs";
if (value !== 2) {
  console.error("value mismatch");
  process.exit(1);
}
`,
    );

    await runCommand({ cwd: dir, base: "HEAD" });

    const calibration = evidence(dir).claims[0]!.calibration;
    expect(calibration?.status).toBe("calibrated");
    expect(calibration?.cases[0]?.status).toBe("fail");
    expect(calibration?.cases[0]?.summary).toContain("value mismatch");
  });

  it("fails closed when the test does not catch the mutant", async () => {
    const { dir } = createRepo();
    writeFileSync(
      join(dir, "lib", "value.mjs"),
      `${FIXED}// no behavior change\n`,
    );
    commitAll(dir, "comment only");
    const noop = git(dir, "rev-parse", "HEAD");
    writeClaims(
      dir,
      `      cases:
        - name: comment-only revert
          mutant:
            revert: ${noop}
            paths: [lib/value.mjs]`,
    );

    await runCommand({ cwd: dir, base: "HEAD" });
    const calibration = evidence(dir).claims[0]!.calibration;
    expect(calibration?.status).toBe("uncalibrated");
    expect(calibration?.cases[0]?.status).toBe("pass");
    expect(await gateCommand({ cwd: dir, allowTrivialBase: true })).toBe(1);
    expect(
      gateResult(dir).reasons.some(
        (reason) => reason.code === "UNCALIBRATED_CHECK",
      ),
    ).toBe(true);
  });

  it("applies a versioned patch and fails when it changes after the run", async () => {
    const { dir } = createRepo();
    mkdirSync(join(dir, ".vouch", "mutants"), { recursive: true });
    const patch = git(dir, "diff", "HEAD", "HEAD~1", "--", "lib/value.mjs");
    const patchPath = join(dir, ".vouch", "mutants", "bug.patch");
    writeFileSync(patchPath, `${patch}\n`);
    writeClaims(
      dir,
      `      cases:
        - name: pre-fix patch
          mutant:
            patch: .vouch/mutants/bug.patch`,
    );

    await runCommand({ cwd: dir, base: "HEAD" });
    const calibration = evidence(dir).claims[0]!.calibration;
    expect(calibration?.status).toBe("calibrated");
    expect(calibration?.cases[0]?.kind).toBe("mutant");
    expect(calibration?.cases[0]?.status).toBe("fail");

    writeFileSync(patchPath, `${patch}\n# changed after run\n`);
    expect(await gateCommand({ cwd: dir, allowTrivialBase: true })).toBe(4);
    expect(
      gateResult(dir).reasons.some((reason) => reason.code === "STALE_MUTANT"),
    ).toBe(true);
  });

  it("refreshes a revert case into a current-context patch", () => {
    const { dir, fix } = createRepo();
    writeClaims(
      dir,
      `      cases:
        - name: pre-fix regression
          mutant:
            revert: ${fix}
            paths: [lib/value.mjs]`,
    );

    expect(
      mutantsRefreshCommand({
        cwd: dir,
        claim: "VALUE-001",
        write: true,
      }),
    ).toBe(0);
    const patchPath = join(
      dir,
      ".vouch",
      "mutants",
      "VALUE-001-pre-fix-regression.patch",
    );
    expect(existsSync(patchPath)).toBe(true);
    const patch = readFileSync(patchPath, "utf8");
    expect(patch).toContain("--- a/lib/value.mjs");
    expect(patch).toContain("+export const value = 1;");
    expect(() =>
      mutantsRefreshCommand({ cwd: dir, claim: "VALUE-001", write: true }),
    ).toThrow(/already exists/);
    expect(
      mutantsRefreshCommand({
        cwd: dir,
        claim: "VALUE-001",
        write: true,
        force: true,
      }),
    ).toBe(0);
  });

  it("reports MUTANT_STALE when a patch no longer applies", async () => {
    const { dir } = createRepo();
    mkdirSync(join(dir, ".vouch", "mutants"), { recursive: true });
    writeFileSync(
      join(dir, ".vouch", "mutants", "stale.patch"),
      `diff --git a/lib/value.mjs b/lib/value.mjs
--- a/lib/value.mjs
+++ b/lib/value.mjs
@@ -1 +1 @@
-this line does not exist
+export const value = 1;
`,
    );
    writeClaims(
      dir,
      `      cases:
        - name: stale patch
          mutant:
            patch: .vouch/mutants/stale.patch`,
    );

    await runCommand({ cwd: dir, base: "HEAD" });
    const calibration = evidence(dir).claims[0]!.calibration;
    expect(calibration?.status).toBe("error");
    expect(calibration?.cases[0]?.code).toBe("MUTANT_STALE");
    expect(await gateCommand({ cwd: dir, allowTrivialBase: true })).toBe(4);
    expect(
      gateResult(dir).reasons.some(
        (reason) =>
          reason.code === "UNCALIBRATED_CHECK" &&
          reason.message.includes("MUTANT_STALE"),
      ),
    ).toBe(true);
  });

  it("rejects a case with both bad and mutant", () => {
    const result = ClaimsFileSchema.safeParse({
      version: 1,
      claims: [
        {
          id: "C1",
          statement: "A case cannot have two sources.",
          severity: "blocker",
          owner: "human",
          check: "true",
          calibration: {
            cases: [
              {
                name: "both",
                bad: "bad.json",
                mutant: { patch: ".vouch/mutants/bug.patch" },
              },
            ],
          },
        },
      ],
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(
        result.error.issues.some((issue) =>
          issue.message.includes("either bad or mutant"),
        ),
      ).toBe(true);
    }
  });

  it("requires good unless a mutant case provides the baseline", () => {
    const result = ClaimsFileSchema.safeParse({
      version: 1,
      claims: [
        {
          id: "C1",
          statement: "A fixture-only case needs a good fixture.",
          severity: "blocker",
          owner: "human",
          check: "true",
          calibration: {
            cases: [{ name: "bad", bad: "bad.json" }],
          },
        },
      ],
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(
        result.error.issues.some((issue) =>
          issue.message.includes("unless a mutant case"),
        ),
      ).toBe(true);
    }
  });

  it("rejects a patch outside .vouch/mutants", () => {
    const { dir } = createRepo();
    writeFileSync(
      join(dir, ".vouch", "bug.patch"),
      "diff --git a/lib/value.mjs b/lib/value.mjs\n",
    );
    writeClaims(
      dir,
      `      cases:
        - name: outside
          mutant:
            patch: .vouch/bug.patch`,
    );

    const { issues } = validateConfig({ cwd: dir });
    expect(issues.join("\n")).toContain(
      "mutant patch must live under .vouch/mutants",
    );
  });
});

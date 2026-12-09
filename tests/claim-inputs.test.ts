import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  analyzeCheckCommand,
  claimInputPathsFor,
} from "../src/core/approvals.js";
import type { Claim, Policy } from "../src/schema/index.js";

const dirs: string[] = [];

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "vouch-claim-inputs-"));
  dirs.push(dir);
  return dir;
}

function claim(check: string): Claim {
  return {
    id: "HIGH-CHECK",
    statement: "The high-severity check passes.",
    severity: "high",
    owner: "human",
    always_run: false,
    check,
    timeout_seconds: 20,
    artifacts: [],
    tags: [],
  };
}

const policy: Policy = {
  version: 1,
  require: {
    severities: ["high"],
    human_owned_blockers: true,
    calibration: false,
  },
  limits: {
    max_files: 20,
    max_changed_lines: 600,
    max_bundle_age_hours: 24,
    exclude: [],
  },
  claim_changes: {
    allow_remove: false,
    allow_downgrade: false,
    allow_change_file: false,
  },
  waivers: {
    enabled: true,
    max_days: 7,
    require_approver: true,
  },
};

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("claim input paths", () => {
  it("recognizes an extensionless file in interpreter script position", () => {
    const dir = tempDir();
    writeFileSync(join(dir, "highcheck"), "process.exit(0);\n");
    expect(
      claimInputPathsFor([claim("node highcheck")], policy, dir),
    ).toContain("highcheck");
  });

  it("resolves a script inside a shell -c wrapper", () => {
    const dir = tempDir();
    writeFileSync(join(dir, "highcheck"), "process.exit(0);\n");
    expect(
      claimInputPathsFor([claim('sh -c "node highcheck"')], policy, dir),
    ).toContain("highcheck");
  });

  it("resolves a script inside a shell -lc wrapper", () => {
    const dir = tempDir();
    writeFileSync(join(dir, "highcheck"), "process.exit(0);\n");
    expect(
      claimInputPathsFor([claim('bash -lc "node highcheck"')], policy, dir),
    ).toContain("highcheck");
  });

  it("marks a dynamic shell variable as incomplete", () => {
    const dir = tempDir();
    const result = analyzeCheckCommand(dir, 'sh -c "node $CHECK_SCRIPT"');
    expect(result.complete).toBe(false);
    expect(result.paths).toEqual([]);
  });

  it("marks a shell wrapper as complete when its script is static", () => {
    const dir = tempDir();
    writeFileSync(join(dir, "highcheck"), "process.exit(0);\n");
    const result = analyzeCheckCommand(dir, 'sh -c "node highcheck"');
    expect(result.complete).toBe(true);
    expect(result.paths).toContain("highcheck");
  });

  it("marks shell globbing as incomplete", () => {
    const dir = tempDir();
    const result = analyzeCheckCommand(dir, 'bash -lc "node high*.js"');
    expect(result.complete).toBe(false);
  });

  it("marks Windows cmd variable expansion as incomplete", () => {
    const dir = tempDir();
    expect(
      analyzeCheckCommand(dir, 'cmd /c "node %CHECK_SCRIPT%"').complete,
    ).toBe(false);
    expect(
      analyzeCheckCommand(dir, 'cmd /v:on /c "node !CHECK_SCRIPT!"').complete,
    ).toBe(false);
  });

  it("marks brace expansion as incomplete", () => {
    const dir = tempDir();
    expect(
      analyzeCheckCommand(dir, 'bash -lc "node high{check,}.js"').complete,
    ).toBe(false);
  });

  it("marks shell command separators as incomplete", () => {
    const dir = tempDir();
    expect(
      analyzeCheckCommand(dir, 'bash -lc "node highcheck.js; echo after-check"')
        .complete,
    ).toBe(false);
  });

  it("marks analysis incomplete past the recursion limit", () => {
    const dir = tempDir();
    expect(analyzeCheckCommand(dir, "sh -c 'node highcheck'", 9).complete).toBe(
      false,
    );
  });

  it("does not treat an output option value as an input", () => {
    const dir = tempDir();
    writeFileSync(join(dir, "highcheck"), "process.exit(0);\n");
    expect(
      claimInputPathsFor(
        [claim("node highcheck --output out.txt")],
        policy,
        dir,
      ),
    ).not.toContain("out.txt");
  });

  it("does not treat an external runner as a file input", () => {
    const dir = tempDir();
    expect(claimInputPathsFor([claim("npx jest")], policy, dir)).toEqual([]);
  });

  it("includes module dependencies passed through node flags", () => {
    const dir = tempDir();
    writeFileSync(join(dir, "highcheck"), "process.exit(0);\n");
    writeFileSync(join(dir, "setup.mjs"), "export {};\n");
    const paths = claimInputPathsFor(
      [claim("node --require setup.mjs highcheck")],
      policy,
      dir,
    );
    expect(paths).toContain("highcheck");
    expect(paths).toContain("setup.mjs");
  });

  it("includes existing data files passed as ordinary arguments", () => {
    const dir = tempDir();
    writeFileSync(join(dir, "highcheck"), "process.exit(0);\n");
    writeFileSync(join(dir, "data.json"), "{}\n");
    expect(
      claimInputPathsFor([claim("node highcheck data.json")], policy, dir),
    ).toContain("data.json");
  });

  it("recognizes the node --check no-value flag", () => {
    const dir = tempDir();
    writeFileSync(join(dir, "highcheck"), "process.exit(0);\n");
    expect(
      claimInputPathsFor([claim("node --check highcheck")], policy, dir),
    ).toContain("highcheck");
  });

  it("ignores an eval string", () => {
    const dir = tempDir();
    expect(
      claimInputPathsFor([claim('node -e "console.log(1)"')], policy, dir),
    ).toEqual([]);
  });
});

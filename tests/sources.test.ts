import {
  appendFileSync,
  chmodSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { checkClaimSources } from "../src/core/sources.js";
import { sha256File } from "../src/core/hash.js";
import type { Claim } from "../src/schema/index.js";

const dirs: string[] = [];

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function claimWithSource(path: string, hash: string): Claim {
  return {
    id: "C-1",
    statement: "A claim.",
    severity: "blocker",
    owner: "human",
    always_run: true,
    check: "true",
    timeout_seconds: 60,
    source: { kind: "test", path, hash },
    artifacts: [],
    tags: [],
  };
}

describe("claim sources", () => {
  it("passes when the source hash matches", () => {
    const dir = mkdtempSync(join(tmpdir(), "vouch-source-"));
    dirs.push(dir);
    const file = join(dir, "test.js");
    writeFileSync(file, "// one\n");
    const claim = claimWithSource("test.js", `sha256:${sha256File(file)}`);
    expect(checkClaimSources([claim], dir)).toEqual([]);
  });

  it("flags a changed source and a missing source", () => {
    const dir = mkdtempSync(join(tmpdir(), "vouch-source-"));
    dirs.push(dir);
    const file = join(dir, "test.js");
    writeFileSync(file, "// one\n");
    const claim = claimWithSource("test.js", `sha256:${sha256File(file)}`);

    appendFileSync(file, "// two\n");
    const changed = checkClaimSources([claim], dir);
    expect(changed[0]?.code).toBe("STALE_CLAIM_SOURCE");

    const missing = checkClaimSources(
      [claimWithSource("missing.js", claim.source!.hash!)],
      dir,
    );
    expect(missing[0]?.code).toBe("CLAIM_SOURCE_MISSING");
  });

  it.skipIf(process.getuid?.() === 0)(
    "reports an unreadable source instead of throwing",
    () => {
      const dir = mkdtempSync(join(tmpdir(), "vouch-source-"));
      dirs.push(dir);
      const file = join(dir, "secret.js");
      writeFileSync(file, "// secret\n");
      chmodSync(file, 0o000);
      const claim = claimWithSource("secret.js", "sha256:whatever");

      try {
        const issues = checkClaimSources([claim], dir);
        expect(issues[0]?.code).toBe("CLAIM_SOURCE_MISSING");
        expect(issues[0]?.message).toContain("not readable");
      } finally {
        chmodSync(file, 0o600);
      }
    },
  );

  it("reports a directory source instead of throwing EISDIR", () => {
    const dir = mkdtempSync(join(tmpdir(), "vouch-source-"));
    dirs.push(dir);
    const nested = join(dir, "tests");
    mkdirSync(nested, { recursive: true });
    const claim = claimWithSource("tests", "sha256:whatever");

    const issues = checkClaimSources([claim], dir);
    expect(issues[0]?.code).toBe("CLAIM_SOURCE_NOT_FILE");
    expect(issues[0]?.message).toContain("not a file");
  });

  it("checks explicit sources[] and reports legacy conflicts", () => {
    const dir = mkdtempSync(join(tmpdir(), "vouch-source-"));
    dirs.push(dir);
    const file = join(dir, "test.js");
    const adr = join(dir, "adr.md");
    writeFileSync(file, "// one\n");
    writeFileSync(adr, "# ADR\n");
    const hash = `sha256:${sha256File(file)}`;

    const explicit: Claim = {
      ...claimWithSource("test.js", hash),
      source: undefined,
      sources: [
        { kind: "code", relation: "implemented_in", path: "test.js", hash },
      ],
    };
    expect(checkClaimSources([explicit], dir)).toEqual([]);

    const conflict: Claim = {
      ...explicit,
      statement_source: {
        kind: "adr",
        path: "adr.md",
        hash: `sha256:${sha256File(adr)}`,
      },
      sources: [
        {
          kind: "adr",
          relation: "derived_from",
          path: "other.md",
          hash: `sha256:${sha256File(adr)}`,
        },
      ],
    };
    const issues = checkClaimSources([conflict], dir);
    expect(issues.some((issue) => issue.code === "CLAIM_SOURCE_CONFLICT")).toBe(
      true,
    );
  });
});

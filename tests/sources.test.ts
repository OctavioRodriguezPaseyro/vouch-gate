import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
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
});

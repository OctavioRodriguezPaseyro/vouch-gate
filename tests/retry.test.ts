import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { runCheckWithRetry, type RunContext } from "../src/core/runner.js";
import { ClaimsFileSchema, type Claim } from "../src/schema/index.js";

const dirs: string[] = [];

function tempRepo(): { dir: string; context: RunContext; claim: Claim } {
  const dir = mkdtempSync(join(tmpdir(), "vouch-retry-"));
  dirs.push(dir);
  mkdirSync(join(dir, ".vouch", "artifacts"), { recursive: true });
  writeFileSync(
    join(dir, "check.mjs"),
    `import { readFileSync, writeFileSync } from "node:fs";
const path = process.env.VOUCH_REPO_ROOT + "/.counter";
let n = 0;
try { n = Number(readFileSync(path, "utf8")); } catch {}
n += 1;
writeFileSync(path, String(n));
const pass = n % 2 === 1;
writeFileSync(
  process.env.VOUCH_RESULT_FILE,
  JSON.stringify({
    status: pass ? "pass" : "fail",
    code: pass ? "OK" : "BAD",
    summary: "attempt " + n
  })
);
process.exit(pass ? 0 : 1);
`,
  );
  return {
    dir,
    context: {
      repoRoot: dir,
      vouchDir: join(dir, ".vouch"),
      commit: "test",
      base: "test",
      artifactRoot: join(dir, ".vouch", "artifacts", "run"),
    },
    claim: {
      id: "RETRY-1",
      statement: "The check is stable enough.",
      severity: "high",
      owner: "human",
      always_run: false,
      check: "node check.mjs",
      timeout_seconds: 30,
      artifacts: [],
      tags: [],
    },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("check retries", () => {
  it("passes an explicit N-of-M and marks it flaky", async () => {
    const { context, claim } = tempRepo();
    const result = await runCheckWithRetry(
      {
        ...claim,
        retry: { attempts: 3, required_passes: 2, on: ["fail", "error"] },
      },
      context,
    );
    expect(result.status).toBe("pass");
    expect(result.flaky).toBe(true);
    expect(result.attempts?.map((item) => item.status)).toEqual([
      "pass",
      "fail",
      "pass",
    ]);
  });

  it("fails closed when a non-retryable status appears", async () => {
    const { context, claim } = tempRepo();
    const result = await runCheckWithRetry(
      {
        ...claim,
        retry: { attempts: 3, required_passes: 2, on: ["error"] },
      },
      context,
    );
    expect(result.status).toBe("error");
    expect(result.code).toBe("CHECK_FLAKY");
    expect(result.flaky).toBe(false);
  });

  it("fails closed when passes are below the requirement", async () => {
    const { context, claim } = tempRepo();
    const result = await runCheckWithRetry(
      {
        ...claim,
        retry: { attempts: 3, required_passes: 3, on: ["fail", "error"] },
      },
      context,
    );
    expect(result.status).toBe("error");
    expect(result.code).toBe("CHECK_FLAKY");
  });

  it("keeps an all-fail result as a failure", async () => {
    const { dir, context, claim } = tempRepo();
    writeFileSync(
      join(dir, "check.mjs"),
      `import { writeFileSync } from "node:fs";
writeFileSync(process.env.VOUCH_RESULT_FILE, JSON.stringify({ status: "fail", code: "BAD", summary: "always fails" }));
process.exit(1);
`,
    );
    const result = await runCheckWithRetry(
      {
        ...claim,
        retry: { attempts: 3, required_passes: 2, on: ["fail"] },
      },
      context,
    );
    expect(result.status).toBe("fail");
    expect(result.code).toBe("CHECK_FAILED");
    expect(result.attempts).toHaveLength(3);
  });

  it("leaves claims without retry unchanged", async () => {
    const { context, claim } = tempRepo();
    const result = await runCheckWithRetry(claim, context);
    expect(result.status).toBe("pass");
    expect(result.attempts).toBeUndefined();
  });

  it("rejects required_passes above attempts", () => {
    const result = ClaimsFileSchema.safeParse({
      version: 1,
      claims: [
        {
          id: "C1",
          statement: "The retry policy is valid.",
          severity: "high",
          owner: "human",
          check: "true",
          retry: { attempts: 2, required_passes: 3, on: ["fail"] },
        },
      ],
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(
        result.error.issues.some((issue) =>
          issue.message.includes("cannot exceed attempts"),
        ),
      ).toBe(true);
    }
  });
});

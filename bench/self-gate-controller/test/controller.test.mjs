import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  runController,
  stableStringify,
  validateEvent,
} from "../controller.mjs";

const head = "a".repeat(40);
const base = "b".repeat(40);
const mergeBase = "c".repeat(40);
const checkSha = "d".repeat(64);
const defaultSha = "e".repeat(40);
const trustBase = {
  policy_sha256: "1".repeat(64),
  claims_sha256: "2".repeat(64),
  waivers_sha256: "3".repeat(64),
  change_sha256: "4".repeat(64),
};

const event = {
  action: "completed",
  repository: { full_name: "owner/repo" },
  workflow_run: {
    id: 42,
    run_attempt: 1,
    name: "vouch",
    path: ".github/workflows/vouch.yml",
    event: "pull_request",
    status: "completed",
    head_sha: head,
    pull_requests: [{ number: 7 }],
  },
};

const pr = {
  number: 7,
  state: "open",
  head: { sha: head },
  base: { sha: base },
};

function evidence(overrides = {}) {
  return {
    authority: "authorized",
    producer: "trusted-supervisor/v1",
    run_id: "run-1",
    created_at: "2026-12-10T00:00:00.000Z",
    runner: { type: "fake", sha256: "f".repeat(64), version: "0" },
    check: { name: "demo", sha256: checkSha },
    image: {
      firecracker_sha256: "1".repeat(64),
      kernel_sha256: "2".repeat(64),
      initramfs_sha256: "3".repeat(64),
      busybox_sha256: "4".repeat(64),
      agent_sha256: "5".repeat(64),
    },
    execution: {
      exit_code: 0,
      stdout_sha256: "6".repeat(64),
      stderr_sha256: "7".repeat(64),
      duration_ms: 1,
      timed_out: false,
      challenge_sha256: "8".repeat(64),
      serial_bytes: 1,
    },
    supervisor_sha256: "9".repeat(64),
    ...overrides,
  };
}

function deps(overrides = {}) {
  return {
    readTrustBaseAt: () => trustBase,
    mergeBase: () => mergeBase,
    hashCheck: () => checkSha,
    controllerSha256: "0".repeat(64),
    now: () => "2026-12-10T00:00:00.000Z",
    ...overrides,
  };
}

async function run(options = {}) {
  const outDir = mkdtempSync(join(tmpdir(), "vouch-controller-test-"));
  const result = await runController({
    event,
    pr,
    repoRoot: "/repo",
    checkPath: "/repo/check.sh",
    checkName: "demo",
    worker: async () => evidence(),
    defaultSha,
    outDir,
    deps: deps(),
    ...options,
  });
  return { result, outDir };
}

test("binds authorized evidence and publishes to the PR head", async () => {
  const { result, outDir } = await run();
  try {
    assert.equal(result.ok, true);
    assert.equal(result.checkResult.conclusion, "success");
    assert.equal(result.checkResult.head_sha, head);
    assert.notEqual(result.checkResult.head_sha, defaultSha);
    assert.equal(result.controllerEvidence.repository, "owner/repo");
    assert.equal(result.controllerEvidence.pull_request, 7);
    assert.equal(result.controllerEvidence.head_sha, head);
    assert.equal(result.controllerEvidence.base_sha, base);
    assert.equal(result.controllerEvidence.merge_base_sha, mergeBase);
    assert.equal(result.controllerEvidence.workflow_run_id, 42);
    assert.equal(result.controllerEvidence.workflow_run_attempt, 1);
    assert.deepEqual(result.controllerEvidence.trust_base, trustBase);
    assert.equal(
      result.controllerEvidence.supervisor.evidence_sha256,
      result.controllerEvidence.supervisor.evidence_sha256,
    );
    const written = JSON.parse(
      readFileSync(result.controllerEvidencePath, "utf8"),
    );
    assert.equal(written.authority, "authorized");
    assert.equal(written.producer, "trusted-controller/v1");
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
});

test("rejects transported evidence", async () => {
  const { result, outDir } = await run({
    worker: async () =>
      evidence({ authority: "transported", producer: "checks" }),
  });
  try {
    assert.equal(result.ok, false);
    assert.equal(result.errorCode, "EVIDENCE_TRANSPORTED");
    assert.equal(result.checkResult.head_sha, head);
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
});

test("rejects a changed trust base", async () => {
  const changed = { ...trustBase, policy_sha256: "f".repeat(64) };
  const { result, outDir } = await run({
    deps: deps({
      readTrustBaseAt: (_, sha) => (sha === base ? trustBase : changed),
    }),
  });
  try {
    assert.equal(result.ok, false);
    assert.equal(result.errorCode, "TRUST_BASE_CHANGED");
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
});

test("rejects a PR head mismatch", async () => {
  const { result, outDir } = await run({
    pr: { ...pr, head: { sha: "f".repeat(40) } },
  });
  try {
    assert.equal(result.ok, false);
    assert.equal(result.errorCode, "PR_HEAD_MISMATCH");
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
});

test("rejects a non-pull_request trigger", async () => {
  const { result, outDir } = await run({
    event: {
      ...event,
      workflow_run: { ...event.workflow_run, event: "push" },
    },
  });
  try {
    assert.equal(result.ok, false);
    assert.equal(result.errorCode, "EVENT_INVALID");
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
});

test("rejects a worker evidence check mismatch", async () => {
  const { result, outDir } = await run({
    worker: async () =>
      evidence({ check: { name: "demo", sha256: "0".repeat(64) } }),
  });
  try {
    assert.equal(result.ok, false);
    assert.equal(result.errorCode, "EVIDENCE_BINDING_MISMATCH");
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
});

test("turns a worker failure into a failed required check", async () => {
  const { result, outDir } = await run({
    worker: async () => {
      throw new Error("VM unavailable");
    },
  });
  try {
    assert.equal(result.ok, false);
    assert.equal(result.errorCode, "WORKER_UNAVAILABLE");
    assert.equal(result.checkResult.conclusion, "failure");
    assert.match(result.checkResult.summary, /WORKER_UNAVAILABLE/);
    assert.equal(result.checkResult.head_sha, head);
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
});

test("a failed check is authorized evidence but a red check result", async () => {
  const { result, outDir } = await run({
    worker: async () =>
      evidence({ execution: { ...evidence().execution, exit_code: 7 } }),
  });
  try {
    assert.equal(result.ok, false);
    assert.equal(result.errorCode, undefined);
    assert.equal(result.checkResult.conclusion, "failure");
    assert.equal(result.controllerEvidence.check.exit_code, 7);
    assert.equal(result.checkResult.head_sha, head);
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
});

test("rejects an invalid workflow_run event before resolving the PR", () => {
  assert.throws(
    () =>
      validateEvent({
        ...event,
        workflow_run: { ...event.workflow_run, pull_requests: [] },
      }),
    /exactly one pull request/,
  );
});

test("stable stringify is deterministic", () => {
  assert.equal(
    stableStringify({ b: 1, a: { d: 2, c: 3 } }),
    stableStringify({ a: { c: 3, d: 2 }, b: 1 }),
  );
});

test("runs the published gate adapter on authorized evidence", async () => {
  const calls = [];
  const { result, outDir } = await run({
    worker: async () => ({
      evidence: evidence(),
      bundlePath: "/repo/bundle.json",
    }),
    gate: async (input) => {
      calls.push(input);
      return {
        ok: true,
        exitCode: 0,
        stdout: "Vouch gate passed.",
        stderr: "",
        timedOut: false,
        cli: { version: "0.13.7", sha256: "f".repeat(64) },
      };
    },
  });
  try {
    assert.equal(result.ok, true);
    assert.equal(result.checkResult.conclusion, "success");
    assert.equal(calls.length, 1);
    assert.equal(calls[0].bundlePath, "/repo/bundle.json");
    assert.equal(calls[0].headSha, head);
    assert.equal(result.controllerEvidence.gate.ok, true);
    assert.equal(result.controllerEvidence.gate.exit_code, 0);
    assert.equal(result.controllerEvidence.gate.cli_version, "0.13.7");
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
});

test("a failed published gate turns the check red", async () => {
  const { result, outDir } = await run({
    worker: async () => ({
      evidence: evidence(),
      bundlePath: "/repo/bundle.json",
    }),
    gate: async () => ({
      ok: false,
      exitCode: 1,
      stdout: "Vouch gate failed.",
      stderr: "BLOCKER SCOPE_VIOLATION",
      timedOut: false,
      cli: { version: "0.13.7", sha256: "f".repeat(64) },
    }),
  });
  try {
    assert.equal(result.ok, false);
    assert.equal(result.errorCode, "GATE_FAILED");
    assert.equal(result.checkResult.conclusion, "failure");
    assert.equal(result.controllerEvidence.gate.ok, false);
    assert.equal(result.checkResult.head_sha, head);
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
});

test("a gate without a bundle fails closed", async () => {
  const { result, outDir } = await run({
    worker: async () => evidence(),
    gate: async () => {
      throw new Error("should not be called");
    },
  });
  try {
    assert.equal(result.ok, false);
    assert.equal(result.errorCode, "EVIDENCE_BUNDLE_MISSING");
    assert.equal(result.checkResult.head_sha, head);
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
});

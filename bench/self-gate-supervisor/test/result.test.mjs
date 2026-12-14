import assert from "node:assert/strict";
import test from "node:test";
import { createAuthorizedEvidence, parseAgentResult } from "../supervisor.mjs";

const challenge = "0123456789abcdef0123456789abcdef";
const validLine =
  `VOUCH_RESULT ${challenge} exit=0 ` +
  "stdout_sha256=" +
  "a".repeat(64) +
  " stderr_sha256=" +
  "b".repeat(64);

test("parses exactly one agent result for the expected challenge", () => {
  const result = parseAgentResult(`boot\n${validLine}\nreached`, challenge);
  assert.deepEqual(result, {
    nonce: challenge,
    exitCode: 0,
    stdoutSha256: "a".repeat(64),
    stderrSha256: "b".repeat(64),
  });
});

test("rejects a missing result", () => {
  assert.throws(
    () => parseAgentResult("boot without result", challenge),
    /expected exactly one/,
  );
});

test("rejects duplicate result lines", () => {
  assert.throws(
    () => parseAgentResult(`${validLine}\n${validLine}`, challenge),
    /expected exactly one/,
  );
});

test("rejects a challenge mismatch", () => {
  assert.throws(
    () => parseAgentResult(validLine, "f".repeat(32)),
    /challenge mismatch/,
  );
});

test("rejects malformed hashes and exit codes", () => {
  assert.throws(
    () =>
      parseAgentResult(validLine.replace("a".repeat(64), "short"), challenge),
    /expected exactly one/,
  );
  assert.throws(
    () => parseAgentResult(validLine.replace("exit=0", "exit=999"), challenge),
    /invalid exit code/,
  );
});

test("rejects an agent timeout marker", () => {
  assert.throws(
    () => parseAgentResult(`VOUCH_TIMEOUT ${challenge}`, challenge),
    /reported a timeout/,
  );
});

test("rejects an agent error marker", () => {
  assert.throws(
    () => parseAgentResult("VOUCH_AGENT_ERROR serial missing", challenge),
    /guest agent error/,
  );
});

test("builds authorized evidence with the trusted producer and runner", () => {
  const evidence = createAuthorizedEvidence({
    checkName: "clean",
    agentResult: {
      exitCode: 0,
      stdoutSha256: "a".repeat(64),
      stderrSha256: "b".repeat(64),
    },
    execution: {
      durationMs: 120,
      timedOut: false,
      serial: validLine,
    },
    artifacts: {
      checkSha256: "c".repeat(64),
      firecrackerSha256: "d".repeat(64),
      kernelSha256: "e".repeat(64),
      initramfsSha256: "f".repeat(64),
      busyboxSha256: "1".repeat(64),
      agentSha256: "2".repeat(64),
    },
    runner: { type: "bwrap", sha256: "4".repeat(64), version: "0.9.0" },
    challengeSha256: "5".repeat(64),
    deadlineMs: 19_000,
    supervisorSha256: "3".repeat(64),
  });
  assert.equal(evidence.authority, "authorized");
  assert.equal(evidence.producer, "trusted-supervisor/v1");
  assert.equal(evidence.execution.exit_code, 0);
  assert.equal(evidence.execution.timed_out, false);
  assert.equal(evidence.execution.deadline_ms, 19_000);
  assert.equal(evidence.runner.type, "bwrap");
  assert.equal(evidence.image.agent_sha256, "2".repeat(64));
  assert.match(evidence.run_id, /^[0-9a-f-]{36}$/);
});

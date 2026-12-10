import assert from "node:assert/strict";
import test from "node:test";
import { createAuthorizedEvidence, parseAgentResult } from "../supervisor.mjs";

const validLine =
  "VOUCH_RESULT 0123456789abcdef0123456789abcdef exit=0 " +
  "stdout_sha256=" +
  "a".repeat(64) +
  " stderr_sha256=" +
  "b".repeat(64);

test("parses exactly one agent result", () => {
  const result = parseAgentResult(`boot\n${validLine}\nreached`);
  assert.deepEqual(result, {
    nonce: "0123456789abcdef0123456789abcdef",
    exitCode: 0,
    stdoutSha256: "a".repeat(64),
    stderrSha256: "b".repeat(64),
  });
});

test("rejects a missing result", () => {
  assert.throws(
    () => parseAgentResult("boot without result"),
    /expected exactly one/,
  );
});

test("rejects duplicate result lines", () => {
  assert.throws(
    () => parseAgentResult(`${validLine}\n${validLine}`),
    /expected exactly one/,
  );
});

test("rejects malformed hashes and exit codes", () => {
  assert.throws(
    () => parseAgentResult(validLine.replace("a".repeat(64), "short")),
    /expected exactly one/,
  );
  assert.throws(
    () => parseAgentResult(validLine.replace("exit=0", "exit=999")),
    /invalid exit code/,
  );
});

test("builds authorized evidence with the trusted producer", () => {
  const evidence = createAuthorizedEvidence({
    checkName: "clean",
    agentResult: {
      exitCode: 0,
      stdoutSha256: "a".repeat(64),
      stderrSha256: "b".repeat(64),
    },
    execution: { durationMs: 120, timedOut: false },
    artifacts: {
      checkSha256: "c".repeat(64),
      firecrackerSha256: "d".repeat(64),
      kernelSha256: "e".repeat(64),
      initramfsSha256: "f".repeat(64),
      busyboxSha256: "1".repeat(64),
      agentSha256: "2".repeat(64),
    },
    supervisorSha256: "3".repeat(64),
  });
  assert.equal(evidence.authority, "authorized");
  assert.equal(evidence.producer, "trusted-supervisor/v1");
  assert.equal(evidence.execution.exit_code, 0);
  assert.equal(evidence.execution.timed_out, false);
  assert.equal(evidence.image.agent_sha256, "2".repeat(64));
  assert.match(evidence.run_id, /^[0-9a-f-]{36}$/);
});

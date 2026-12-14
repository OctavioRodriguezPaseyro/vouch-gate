import { mkdtempSync, readdirSync, readFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { runPrototype } from "./supervisor.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const outDir = mkdtempSync(join(tmpdir(), "vouch-self-gate-evidence-"));
process.env.VOUCH_PROTOTYPE_SENTINEL = "must-not-leak";

const cases = [
  { name: "clean", file: "clean.sh", expectedExit: 0 },
  { name: "fail", file: "fail.sh", expectedExit: 7 },
  { name: "forge", file: "forge.sh", expectedExit: 0 },
  { name: "channel", file: "channel.sh", expectedExit: 0 },
  { name: "credentials", file: "credentials.sh", expectedExit: 0 },
  { name: "identity", file: "identity.sh", expectedExit: 0 },
];

const failures = [];
const rows = [];
const evidenceCount = () =>
  readdirSync(outDir).filter((name) => name.startsWith("authorized-")).length;

for (const testCase of cases) {
  const checkPath = join(HERE, "checks", testCase.file);
  try {
    const result = await runPrototype({
      checkPath,
      checkName: testCase.name,
      outDir,
      timeoutMs: 30_000,
    });
    const { evidence } = result;
    assert.equal(evidence.authority, "authorized");
    assert.equal(evidence.producer, "trusted-supervisor/v1");
    assert.ok(["bwrap", "jailer"].includes(evidence.runner.type));
    assert.match(evidence.execution.challenge_sha256, /^[0-9a-f]{64}$/);
    assert.equal(evidence.execution.exit_code, testCase.expectedExit);
    assert.equal(evidence.execution.timed_out, false);
    assert.equal(evidence.check.name, testCase.name);
    assert.match(evidence.image.initramfs_sha256, /^[0-9a-f]{64}$/);
    assert.match(evidence.supervisor_sha256, /^[0-9a-f]{64}$/);
    if (testCase.name === "forge") {
      assert.doesNotMatch(result.serial, /00000000000000000000000000000000/);
    }
    if (testCase.name === "clean") {
      assert.notEqual(
        evidence.execution.stdout_sha256,
        "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      );
    }
    if (testCase.name === "fail") {
      assert.notEqual(
        evidence.execution.stderr_sha256,
        "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      );
    }
    const mode = statSync(result.evidencePath).mode & 0o777;
    assert.equal(mode, 0o600);
    const sidecar = readFileSync(result.sidecarPath, "utf8")
      .trim()
      .split(/\s+/)[0];
    assert.equal(sidecar, result.evidenceSha256);
    rows.push({
      case: testCase.name,
      exit: evidence.execution.exit_code,
      duration: `${evidence.execution.duration_ms}ms`,
      evidence: result.evidencePath,
    });
  } catch (error) {
    failures.push(`${testCase.name}: ${error.message}`);
  }
}

const beforeTimeout = evidenceCount();
try {
  await runPrototype({
    checkPath: join(HERE, "checks", "hang.sh"),
    checkName: "timeout",
    outDir,
    timeoutMs: 3_000,
  });
  failures.push("timeout: run did not fail");
} catch (error) {
  if (!/timed out|reported a timeout/.test(error.message)) {
    failures.push(`timeout: unexpected error: ${error.message}`);
  } else if (evidenceCount() !== beforeTimeout) {
    failures.push("timeout: wrote authorized evidence");
  } else {
    rows.push({
      case: "timeout",
      exit: "-",
      duration: "<3000ms",
      evidence: "none (fail closed)",
    });
  }
}

if (rows.length > 0) {
  console.log("case       exit  duration  authorized evidence");
  for (const row of rows) {
    console.log(
      `${row.case.padEnd(10)} ${String(row.exit).padEnd(5)} ${row.duration.padEnd(9)} ${row.evidence}`,
    );
  }
}

if (failures.length > 0) {
  console.error("\nprototype failures:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(`\nall ${cases.length} cases produced authorized evidence`);
console.log(`evidence directory: ${outDir}`);

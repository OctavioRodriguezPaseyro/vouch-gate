#!/usr/bin/env node
/**
 * Manual end-to-end check for the approval security properties.
 * Run `npm run build` first. Requires gpg on PATH.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadBaseConfig } from "../dist/core/config.js";
import {
  createApprovalTag,
  evaluateClaimApprovals,
} from "../dist/core/approvals.js";

function fail(message) {
  console.error(`FAIL: ${message}`);
  process.exit(1);
}

function assert(condition, message) {
  if (!condition) fail(message);
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    encoding: "utf8",
    ...options,
  });
  if (result.status !== 0) {
    fail(
      `${command} ${args.join(" ")} failed:\n${result.stderr || result.stdout}`,
    );
  }
  return result.stdout.trim();
}

function git(dir, args) {
  return run("git", args, {
    cwd: dir,
    env: { ...process.env, GNUPGHOME: gnupg },
  });
}

const gpgCheck = spawnSync("gpg", ["--version"], { encoding: "utf8" });
if (gpgCheck.status !== 0) {
  console.log("SKIP: gpg is not available.");
  process.exit(0);
}

const dir = mkdtempSync(join(tmpdir(), "vouch-approval-smoke-"));
const gnupg = mkdtempSync(join(tmpdir(), "vouch-gnupg-"));
process.env.GNUPGHOME = gnupg;
const env = { ...process.env, GNUPGHOME: gnupg };

try {
  run(
    "gpg",
    [
      "--batch",
      "--passphrase",
      "",
      "--quick-generate-key",
      "Vouch Smoke <smoke@example.com>",
      "default",
      "default",
      "never",
    ],
    { env },
  );
  const columns = run("gpg", ["--list-keys", "--with-colons"], { env });
  const fingerprint = columns
    .split("\n")
    .find((line) => line.startsWith("fpr:"))
    ?.split(":")[9];
  assert(fingerprint, "could not read the generated GPG fingerprint");

  mkdirSync(join(dir, ".vouch"), { recursive: true });
  writeFileSync(join(dir, "check.mjs"), "process.exit(0);\n");
  git(dir, ["init", "-q"]);
  git(dir, ["config", "user.name", "Vouch Smoke"]);
  git(dir, ["config", "user.email", "smoke@example.com"]);
  git(dir, ["config", "user.signingkey", fingerprint]);
  git(dir, ["config", "gpg.program", "gpg"]);

  const writePolicy = (allowedSigners, repositoryId = "smoke/repo") => {
    writeFileSync(
      join(dir, ".vouch", "policy.yaml"),
      `version: 1
require:
  severities: [blocker]
  human_owned_blockers: true
  calibration: false
  claim_approval: blockers
approvals:
  repository_id: "${repositoryId}"
  allowed_signers:
${allowedSigners.map((signer) => `    - "${signer}"`).join("\n")}
`,
    );
  };
  writeFileSync(
    join(dir, ".vouch", "claims.yaml"),
    `version: 1
claims:
  - id: SMOKE-001
    statement: "The smoke invariant holds."
    severity: blocker
    owner: human
    always_run: true
    check: "node check.mjs"
    timeout_seconds: 30
`,
  );
  writePolicy([fingerprint]);
  commitAll(dir);

  let config = loadBaseConfig({ cwd: dir });
  let claim = config.claimsFile.claims[0];
  createApprovalTag(dir, claim, config.policy, {
    approver: "Vouch Smoke <smoke@example.com>",
    sign: true,
  });
  let report = evaluateClaimApprovals([claim], config.policy, dir);
  assert(
    report.claims[0]?.status === "approved",
    "authorized signer was not approved",
  );
  console.log("PASS authorized signer -> approved");

  writePolicy(["0000000000000000000000000000000000000000"]);
  config = loadBaseConfig({ cwd: dir });
  claim = config.claimsFile.claims[0];
  report = evaluateClaimApprovals([claim], config.policy, dir);
  assert(
    report.claims[0]?.status === "stale",
    "unauthorized signer was not rejected",
  );
  console.log("PASS unauthorized signer -> stale");

  writePolicy([fingerprint]);
  config = loadBaseConfig({ cwd: dir });
  claim = config.claimsFile.claims[0];
  writeFileSync(join(dir, "check.mjs"), "process.exit(1);\n");
  report = evaluateClaimApprovals([claim], config.policy, dir);
  assert(
    report.claims[0]?.status === "stale",
    "changed check did not stale the approval",
  );
  console.log("PASS changed check -> stale");

  writeFileSync(join(dir, "check.mjs"), "process.exit(0);\n");
  report = evaluateClaimApprovals(
    [{ ...claim, statement: "A different smoke invariant holds." }],
    config.policy,
    dir,
  );
  assert(
    report.claims[0]?.status === "stale",
    "changed claim did not stale the approval",
  );
  console.log("PASS changed claim -> stale");

  const changedPolicy = {
    ...config.policy,
    approvals: { ...config.policy.approvals, repository_id: "smoke/other" },
  };
  report = evaluateClaimApprovals([claim], changedPolicy, dir);
  assert(
    report.claims[0]?.status === "stale",
    "changed repository did not stale the approval",
  );
  console.log("PASS changed repository/policy -> stale");

  git(dir, ["commit", "--allow-empty", "-qm", "unrelated"]);
  report = evaluateClaimApprovals([claim], config.policy, dir);
  assert(
    report.claims[0]?.status === "approved",
    "unrelated commit staled the approval",
  );
  console.log("PASS unrelated commit -> still approved");

  console.log("Approval security smoke: ok");
} finally {
  rmSync(dir, { recursive: true, force: true });
  rmSync(gnupg, { recursive: true, force: true });
}

function commitAll(root) {
  git(root, ["add", "-A"]);
  git(root, ["commit", "-qm", "smoke fixture"]);
}

import { spawnSync } from "node:child_process";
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

const root = process.env.VOUCH_REPO_ROOT ?? process.cwd();
const cli = join(root, "dist", "cli.js");
const proposalFixture = new URL("./fixtures/good.json", import.meta.url)
  .pathname;
const promotedFixture = join(
  root,
  ".vouch",
  "fixtures",
  "check-errors",
  "good.json",
);
const fixturePath =
  process.env.VOUCH_FIXTURE ??
  (existsSync(promotedFixture) ? promotedFixture : proposalFixture);

function emit(status, code, summary, details = {}) {
  const result = { status, code, summary, details };
  const resultFile = process.env.VOUCH_RESULT_FILE;
  if (resultFile) writeFileSync(resultFile, JSON.stringify(result));
  else console.log(JSON.stringify(result));
  process.exit(status === "pass" ? 0 : 1);
}

function run(command, args, cwd) {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (key.startsWith("VOUCH_")) delete env[key];
  }
  return spawnSync(command, args, {
    cwd,
    env,
    encoding: "utf8",
    timeout: 120_000,
    maxBuffer: 10 * 1024 * 1024,
  });
}

function git(cwd, args) {
  const result = run("git", args, cwd);
  if (result.status !== 0) {
    throw new Error(`git ${args.join(" ")} failed: ${result.stderr}`);
  }
  return result.stdout.trim();
}

const policy = `version: 1
require:
  severities: [blocker]
  human_owned_blockers: true
  calibration: false
limits:
  max_files: 20
  max_changed_lines: 600
  max_bundle_age_hours: 24
claim_changes:
  allow_remove: false
  allow_downgrade: false
  allow_change_file: false
waivers:
  enabled: true
  max_days: 7
  require_approver: true
`;

const change = `version: 1
task: CHECK-ERRORS
title: "Check error handling"
scope:
  allow:
    - "src/**"
  deny: []
claims:
  - ERROR-CASE
assumptions: []
not_covered: []
trusted_base: []
rollback: "none"
`;

const scenarios = [
  {
    id: "timeout",
    check: "node .vouch/checks/scenario.mjs",
    script: "setTimeout(() => {}, 5000);\n",
    timeout: 1,
    expected: {
      status: "error",
      code: "CHECK_LAUNCH_ERROR",
      summaryIncludes: "timed out",
    },
  },
  {
    id: "unrunnable-command",
    check: "./definitely-not-a-command-xyz",
    expected: { status: "error", code: "CHECK_ERROR" },
  },
  {
    id: "result-mismatch",
    check: "node .vouch/checks/scenario.mjs",
    script:
      "import { writeFileSync } from 'node:fs';\nwriteFileSync(process.env.VOUCH_RESULT_FILE, JSON.stringify({ status: 'pass', summary: 'ok' }));\nprocess.exit(1);\n",
    expected: { status: "error", code: "CHECK_RESULT_MISMATCH" },
  },
  {
    id: "unknown-exit",
    check: "node .vouch/checks/scenario.mjs",
    script: "process.exit(42);\n",
    expected: { status: "error", code: "CHECK_ERROR" },
  },
  {
    id: "stderr-fail",
    check: "node .vouch/checks/scenario.mjs",
    script: "console.error('boom');\nprocess.exit(1);\n",
    expected: { status: "fail", summaryIncludes: "boom" },
  },
];

function makeRepo(scenario) {
  const dir = mkdtempSync(join(tmpdir(), "vouch-check-errors-"));
  mkdirSync(join(dir, ".vouch", "checks"), { recursive: true });
  mkdirSync(join(dir, "src"), { recursive: true });
  writeFileSync(join(dir, "src", "app.js"), "export const value = 1;\n");
  if (scenario.script) {
    writeFileSync(
      join(dir, ".vouch", "checks", "scenario.mjs"),
      scenario.script,
    );
  }
  writeFileSync(
    join(dir, ".vouch", "claims.yaml"),
    `version: 1
claims:
  - id: ERROR-CASE
    statement: "The check error handling scenario is classified correctly."
    severity: blocker
    owner: human
    always_run: false
    check: "${scenario.check.replace(/"/g, '\\"')}"
    timeout_seconds: ${scenario.timeout ?? 60}
`,
  );
  writeFileSync(join(dir, ".vouch", "change.yaml"), change);
  writeFileSync(join(dir, ".vouch", "policy.yaml"), policy);
  git(dir, ["init", "-q", "-b", "main"]);
  git(dir, ["config", "user.email", "self@example.invalid"]);
  git(dir, ["config", "user.name", "Vouch Self"]);
  git(dir, ["add", "-A"]);
  git(dir, ["commit", "-qm", "base"]);
  return dir;
}

function evidenceClaim(dir) {
  const path = join(dir, ".vouch", "evidence.json");
  if (!existsSync(path)) return null;
  const bundle = JSON.parse(readFileSync(path, "utf8"));
  return bundle.claims?.find((claim) => claim.id === "ERROR-CASE") ?? null;
}

if (!existsSync(cli)) {
  emit("fail", "CLI_NOT_BUILT", "dist/cli.js is missing; run `npm run build`");
}

const fixture = JSON.parse(readFileSync(fixturePath, "utf8"));
const skip = new Set(fixture.skip ?? []);
const records = [];

for (const scenario of scenarios) {
  if (skip.has(scenario.id)) {
    records.push({ id: scenario.id, skipped: true, ok: false });
    continue;
  }

  let dir;
  try {
    dir = makeRepo(scenario);
    const head = git(dir, ["rev-parse", "HEAD"]);
    const result = run(
      process.execPath,
      [cli, "--cwd", dir, "run", "--base", head],
      dir,
    );
    const claim = evidenceClaim(dir);
    const ok =
      claim != null &&
      claim.status === scenario.expected.status &&
      (scenario.expected.code === undefined ||
        claim.code === scenario.expected.code) &&
      (scenario.expected.summaryIncludes === undefined ||
        claim.summary.includes(scenario.expected.summaryIncludes));

    records.push({
      id: scenario.id,
      skipped: false,
      ok,
      runStatus: result.status,
      claim: claim
        ? { status: claim.status, code: claim.code, summary: claim.summary }
        : null,
      expected: scenario.expected,
    });
  } catch (error) {
    records.push({
      id: scenario.id,
      skipped: false,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    });
  } finally {
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
}

const failures = records.filter((record) => !record.ok);
if (failures.length > 0) {
  emit(
    "fail",
    "CHECK_ERROR_HANDLING_VIOLATION",
    `check error handling failed: skipped=[${failures
      .filter((record) => record.skipped)
      .map((record) => record.id)
      .join(",")}] mismatched=[${failures
      .filter((record) => !record.skipped)
      .map((record) => record.id)
      .join(",")}]`,
    { records },
  );
}

emit(
  "pass",
  "OK",
  `${records.length}/${records.length} check-error scenarios classified correctly`,
  { records },
);

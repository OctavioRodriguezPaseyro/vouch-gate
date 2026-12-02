import { execFileSync, spawnSync } from "node:child_process";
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

export function emit(status, code, summary, details = {}) {
  const result = { status, code, summary, details };
  const resultFile = process.env.VOUCH_RESULT_FILE;
  if (resultFile) writeFileSync(resultFile, JSON.stringify(result));
  else console.log(JSON.stringify(result));
  process.exit(status === "pass" ? 0 : 1);
}

export function fixture(defaultPath) {
  const path = process.env.VOUCH_FIXTURE ?? defaultPath;
  return { path, data: JSON.parse(readFileSync(path, "utf8")) };
}

export function vouchRoot() {
  return process.env.VOUCH_REPO_ROOT ?? process.cwd();
}

export function vouch(cwd, args) {
  const cli = join(vouchRoot(), "dist", "cli.js");
  if (!existsSync(cli)) {
    emit(
      "fail",
      "CLI_NOT_BUILT",
      "dist/cli.js is missing; run `npm run build` before this check",
    );
  }
  const env = { ...process.env };
  for (const key of [
    "VOUCH_CLAIM_ID",
    "VOUCH_COMMIT",
    "VOUCH_BASE",
    "VOUCH_REPO_ROOT",
    "VOUCH_ARTIFACT_DIR",
    "VOUCH_RESULT_FILE",
    "VOUCH_MODE",
    "VOUCH_FIXTURE",
  ]) {
    delete env[key];
  }
  const result = spawnSync(
    process.execPath,
    [cli, "--cwd", cwd, ...args],
    { cwd, env, encoding: "utf8" },
  );
  return {
    status: result.status ?? 1,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
  };
}

export function makeRepo({ normalOk = true, withCalibration = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "vouch-meta-"));
  mkdirSync(join(dir, ".vouch", "checks"), { recursive: true });
  mkdirSync(join(dir, ".vouch", "fixtures"), { recursive: true });

  const calibration = withCalibration
    ? `    calibration:
      good: .vouch/fixtures/good.json
      bad: .vouch/fixtures/bad.json
`
    : "";

  writeFileSync(
    join(dir, ".vouch", "claims.yaml"),
    `version: 1
claims:
  - id: META
    statement: "The meta fixture passes."
    severity: blocker
    owner: human
    check: "node .vouch/checks/check.mjs"
${calibration}`,
  );

  writeFileSync(
    join(dir, ".vouch", "change.yaml"),
    `version: 1
task: META
title: "Meta fixture"
scope:
  allow:
    - "src/**"
  deny: []
claims:
  - META
assumptions: []
not_covered: []
trusted_base: []
rollback: "none"
`,
  );

  writeFileSync(
    join(dir, ".vouch", "policy.yaml"),
    `version: 1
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
  require_label: "vouch/allow-claim-change"
waivers:
  enabled: true
  max_days: 7
  require_approver: true
`,
  );

  writeFileSync(
    join(dir, ".vouch", "checks", "check.mjs"),
    `import { readFileSync, writeFileSync } from "node:fs";
const path = process.env.VOUCH_FIXTURE ?? new URL("../fixtures/normal.json", import.meta.url);
const data = JSON.parse(readFileSync(path, "utf8"));
const ok = data.ok !== false;
const result = { status: ok ? "pass" : "fail", code: ok ? "OK" : "META_FAILURE", summary: ok ? "ok" : "meta failure" };
writeFileSync(process.env.VOUCH_RESULT_FILE, JSON.stringify(result));
process.exit(ok ? 0 : 1);
`,
  );

  writeFileSync(
    join(dir, ".vouch", "fixtures", "normal.json"),
    JSON.stringify({ ok: normalOk }),
  );
  writeFileSync(
    join(dir, ".vouch", "fixtures", "good.json"),
    JSON.stringify({ ok: true }),
  );
  writeFileSync(
    join(dir, ".vouch", "fixtures", "bad.json"),
    JSON.stringify({ ok: false }),
  );

  runGit(dir, ["init", "-q"]);
  runGit(dir, ["config", "user.name", "Vouch Meta"]);
  runGit(dir, ["config", "user.email", "meta@example.invalid"]);
  runGit(dir, ["add", "-A"]);
  runGit(dir, ["commit", "-q", "-m", "meta fixture"]);
  return dir;
}

export function removeRepo(dir) {
  rmSync(dir, { recursive: true, force: true });
}

function runGit(cwd, args) {
  execFileSync("git", args, { cwd, stdio: "ignore" });
}

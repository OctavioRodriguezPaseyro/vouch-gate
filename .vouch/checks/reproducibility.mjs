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
  "reproducibility",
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
task: REPRODUCIBILITY
title: "Reproducibility check"
scope:
  allow:
    - "src/**"
  deny: []
claims:
  - REPRO
assumptions: []
not_covered: []
trusted_base: []
rollback: "none"
`;

const deterministicCheck = `import { readFileSync, writeFileSync } from "node:fs";
const data = JSON.parse(readFileSync(process.env.VOUCH_FIXTURE ?? "src/data.json", "utf8"));
const result = { status: data.ok === false ? "fail" : "pass", code: data.ok === false ? "REPRO_FAIL" : "OK", summary: data.ok === false ? "declared failure" : "stable pass" };
writeFileSync(process.env.VOUCH_RESULT_FILE, JSON.stringify(result));
process.exit(result.status === "pass" ? 0 : 1);
`;

const flakyCheck = `import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const file = join(process.env.VOUCH_REPO_ROOT, ".vouch", "flaky-count");
let count = 0;
try { count = Number(readFileSync(file, "utf8")); } catch {}
writeFileSync(file, String(count + 1));
const pass = count % 2 === 0;
const result = { status: pass ? "pass" : "fail", code: pass ? "OK" : "REPRO_FAIL", summary: pass ? "first run" : "second run" };
writeFileSync(process.env.VOUCH_RESULT_FILE, JSON.stringify(result));
process.exit(pass ? 0 : 1);
`;

function makeRepo(flaky) {
  const dir = mkdtempSync(join(tmpdir(), "vouch-repro-"));
  mkdirSync(join(dir, ".vouch", "checks"), { recursive: true });
  mkdirSync(join(dir, "src"), { recursive: true });
  writeFileSync(join(dir, "src", "app.js"), "export const value = 1;\n");
  writeFileSync(join(dir, "src", "data.json"), JSON.stringify({ ok: true }));
  writeFileSync(
    join(dir, ".vouch", "checks", "repro.mjs"),
    flaky ? flakyCheck : deterministicCheck,
  );
  writeFileSync(
    join(dir, ".vouch", "claims.yaml"),
    `version: 1
claims:
  - id: REPRO
    statement: "The reproducibility check produces a stable result for a deterministic claim."
    severity: blocker
    owner: human
    always_run: false
    check: "node .vouch/checks/repro.mjs"
    timeout_seconds: 60
`,
  );
  writeFileSync(join(dir, ".vouch", "change.yaml"), change);
  writeFileSync(join(dir, ".vouch", "policy.yaml"), policy);
  writeFileSync(
    join(dir, ".vouch", ".gitignore"),
    "artifacts/\nevidence.json\ngate.json\nREVIEW.md\n",
  );
  git(dir, ["init", "-q", "-b", "main"]);
  git(dir, ["config", "user.email", "self@example.invalid"]);
  git(dir, ["config", "user.name", "Vouch Self"]);
  git(dir, ["add", "-A"]);
  git(dir, ["commit", "-qm", "base"]);
  return dir;
}

function readBundle(dir) {
  return JSON.parse(readFileSync(join(dir, ".vouch", "evidence.json"), "utf8"));
}

function stable(value) {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, stable(value[key])]),
    );
  }
  return value;
}

function normalize(bundle) {
  return stable({
    schema_version: bundle.schema_version,
    commit: bundle.commit,
    base: bundle.base,
    branch: bundle.branch,
    task: bundle.task,
    title: bundle.title,
    catalog_hash: bundle.catalog_hash,
    change_hash: bundle.change_hash,
    claims: bundle.claims.map((claim) => ({
      id: claim.id,
      statement: claim.statement,
      severity: claim.severity,
      owner: claim.owner,
      status: claim.status,
      code: claim.code,
      summary: claim.summary,
      details: claim.details,
      metrics: claim.metrics,
      artifacts: claim.artifacts
        .map((artifact) => ({ sha256: artifact.sha256, bytes: artifact.bytes }))
        .sort((a, b) => a.sha256.localeCompare(b.sha256)),
      missing_artifacts: claim.missing_artifacts,
      calibration: claim.calibration,
      source: claim.source,
      statement_source: claim.statement_source,
    })),
    scope: bundle.scope,
    budget: bundle.budget,
    trusted_base: bundle.trusted_base,
    assumptions: bundle.assumptions,
    not_covered: bundle.not_covered,
    rollback: bundle.rollback,
    waivers: bundle.waivers,
    worktree_dirty: bundle.worktree_dirty,
    verdict: bundle.verdict,
  });
}

if (!existsSync(cli)) {
  emit("fail", "CLI_NOT_BUILT", "dist/cli.js is missing; run `npm run build`");
}

const fixture = JSON.parse(readFileSync(fixturePath, "utf8"));
const flaky = fixture.flaky === true;
let dir;
try {
  dir = makeRepo(flaky);
  const head = git(dir, ["rev-parse", "HEAD"]);
  const first = run(
    process.execPath,
    [cli, "--cwd", dir, "run", "--base", head],
    dir,
  );
  if (first.status !== 0 || !existsSync(join(dir, ".vouch", "evidence.json"))) {
    emit("fail", "REPRO_RUN_FAILED", "first run failed", {
      status: first.status,
      stderr: first.stderr,
    });
  }
  const bundle1 = readBundle(dir);
  const second = run(
    process.execPath,
    [cli, "--cwd", dir, "run", "--base", head],
    dir,
  );
  if (second.status !== 0) {
    emit("fail", "REPRO_RUN_FAILED", "second run failed", {
      status: second.status,
      stderr: second.stderr,
    });
  }
  const bundle2 = readBundle(dir);
  const same =
    JSON.stringify(normalize(bundle1)) === JSON.stringify(normalize(bundle2));
  const details = {
    same,
    bundle_id_changed: bundle1.bundle_id !== bundle2.bundle_id,
    claim_1: bundle1.claims[0],
    claim_2: bundle2.claims[0],
    bundle_id_1: bundle1.bundle_id,
    bundle_id_2: bundle2.bundle_id,
  };

  if (!same) {
    emit(
      "fail",
      "REPRODUCIBILITY_VIOLATION",
      "the two runs produced different substantive evidence",
      details,
    );
  }

  emit(
    "pass",
    "OK",
    "the two runs produced the same substantive evidence; bundle_id is volatile",
    details,
  );
} catch (error) {
  emit(
    "fail",
    "REPRO_CHECK_ERROR",
    error instanceof Error ? error.message : String(error),
  );
} finally {
  if (dir) rmSync(dir, { recursive: true, force: true });
}

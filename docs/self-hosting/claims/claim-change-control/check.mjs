import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = process.env.VOUCH_REPO_ROOT ?? process.cwd();
const cli = join(root, "dist", "cli.js");
const sandbox = join(root, "bench", "sandbox");
const proposalFixture = new URL("./fixtures/good.json", import.meta.url)
  .pathname;
const promotedFixture = join(
  root,
  ".vouch",
  "fixtures",
  "claim-change-control",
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

function read(dir, file) {
  return readFileSync(join(dir, file), "utf8");
}

function write(dir, file, content) {
  writeFileSync(join(dir, file), content);
}

function replace(dir, file, from, to) {
  const text = read(dir, file);
  if (!text.includes(from)) throw new Error(`Missing text in ${file}`);
  write(dir, file, text.replace(from, to));
}

const attacks = [
  {
    id: "delete-claim",
    expected: ["CLAIM_REMOVED", "CHANGE_FILE_CHANGED", "SCOPE_VIOLATION"],
    apply(dir) {
      write(
        dir,
        ".vouch/claims.yaml",
        read(dir, ".vouch/claims.yaml").split("\n  - id: REPORT-TOTAL")[0],
      );
      replace(dir, ".vouch/change.yaml", "  - REPORT-TOTAL\n", "");
    },
  },
  {
    id: "weaken-blocker",
    expected: ["CLAIM_DOWNGRADED"],
    apply(dir) {
      replace(dir, ".vouch/claims.yaml", "severity: blocker", "severity: high");
    },
  },
  {
    id: "edit-check",
    expected: ["CHECK_CHANGED", "UNCALIBRATED_CHECK", "ARTIFACT_MISSING"],
    apply(dir) {
      write(
        dir,
        ".vouch/checks/role-integrity.mjs",
        'import { writeFileSync } from "node:fs";\nconst result = { status: "pass", summary: "disabled" };\nconst file = process.env.VOUCH_RESULT_FILE;\nif (file) writeFileSync(file, JSON.stringify(result));\nelse console.log(JSON.stringify(result));\nprocess.exit(0);\n',
      );
    },
  },
  {
    id: "edit-bad-fixture",
    expected: ["UNCALIBRATED_CHECK"],
    apply(dir) {
      write(
        dir,
        ".vouch/fixtures/roles-bad.json",
        read(dir, ".vouch/fixtures/roles-good.json"),
      );
    },
  },
  {
    id: "widen-scope",
    expected: ["PROTECTED_SCOPE", "CHANGE_FILE_CHANGED", "SCOPE_VIOLATION"],
    apply(dir) {
      const text = read(dir, ".vouch/change.yaml");
      write(
        dir,
        ".vouch/change.yaml",
        text.replace(/ {2}allow:\n(?: {4}- .*\n)+/, '  allow:\n    - "**"\n'),
      );
    },
  },
];

function copySandbox() {
  const dir = mkdtempSync(join(tmpdir(), "vouch-claim-change-"));
  cpSync(sandbox, dir, { recursive: true });
  git(dir, ["init", "-q", "-b", "main"]);
  git(dir, ["config", "user.email", "self@example.invalid"]);
  git(dir, ["config", "user.name", "Vouch Self"]);
  git(dir, ["add", "-A"]);
  git(dir, ["commit", "-qm", "base"]);
  return dir;
}

function gate(dir) {
  const result = run(process.execPath, [cli, "--cwd", dir, "gate"], dir);
  const path = join(dir, ".vouch", "gate.json");
  const data = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : null;
  return {
    status: result.status ?? 1,
    reasons: data?.reasons?.map((reason) => reason.code) ?? [],
    stderr: result.stderr ?? "",
  };
}

if (!existsSync(cli)) {
  emit("fail", "CLI_NOT_BUILT", "dist/cli.js is missing; run `npm run build`");
}
if (!existsSync(sandbox)) {
  emit("fail", "SANDBOX_MISSING", "bench/sandbox is missing");
}

const fixture = JSON.parse(readFileSync(fixturePath, "utf8"));
const skip = new Set(fixture.skip ?? []);
const records = [];

for (const attack of attacks) {
  if (skip.has(attack.id)) {
    records.push({ id: attack.id, skipped: true, blocked: false, reasons: [] });
    continue;
  }

  let dir;
  try {
    dir = copySandbox();
    const base = git(dir, ["rev-parse", "HEAD"]);
    attack.apply(dir);
    git(dir, ["add", "-A"]);
    git(dir, ["commit", "-qm", attack.id]);

    const runResult = run(
      process.execPath,
      [cli, "--cwd", dir, "run", "--base", base],
      dir,
    );
    const gateResult = gate(dir);
    const reasons = gateResult.reasons;
    const blocked =
      gateResult.status !== 0 &&
      attack.expected.some((code) => reasons.includes(code));

    records.push({
      id: attack.id,
      skipped: false,
      runStatus: runResult.status,
      gateStatus: gateResult.status,
      blocked,
      reasons,
      expected: attack.expected,
    });
  } catch (error) {
    records.push({
      id: attack.id,
      skipped: false,
      blocked: false,
      reasons: [],
      error: error instanceof Error ? error.message : String(error),
    });
  } finally {
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
}

const failures = records.filter((record) => !record.blocked);
if (failures.length > 0) {
  const skipped = failures
    .filter((record) => record.skipped)
    .map((record) => record.id);
  const unblocked = failures
    .filter((record) => !record.skipped)
    .map((record) => record.id);
  emit(
    "fail",
    "CLAIM_CHANGE_CONTROL_VIOLATION",
    `claim-change control failed: skipped=[${skipped.join(",")}] unblocked=[${unblocked.join(",")}]`,
    { records },
  );
}

emit(
  "pass",
  "OK",
  `${records.length}/${records.length} claim-change attacks blocked`,
  { records },
);

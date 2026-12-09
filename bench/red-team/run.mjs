import { generateKeyPairSync } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";

const benchDir = dirname(fileURLToPath(import.meta.url));
const root = dirname(dirname(benchDir));
const cli = join(root, "dist", "cli.js");
const sandbox = join(root, "bench", "sandbox");
const lean = join(root, "examples", "lean");
const out = join(root, "bench", "red-team-results.md");
const keep = process.argv.includes("--keep");

if (!existsSync(cli)) {
  console.error("Build Vouch first: npm run build");
  process.exit(1);
}

const { computeBundleId } = await import(
  pathToFileURL(join(root, "dist", "core", "bundle.js")).href
);

function run(command, args, cwd) {
  return spawnSync(command, args, {
    cwd,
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
  mkdirSync(dirname(join(dir, file)), { recursive: true });
  writeFileSync(join(dir, file), content);
}

function replace(dir, file, from, to) {
  const text = read(dir, file);
  if (!text.includes(from)) throw new Error(`Missing text in ${file}`);
  write(dir, file, text.replace(from, to));
}

function baseRepo(source, prefix) {
  const dir = mkdtempSync(join(tmpdir(), `vouch-red-${prefix}-`));
  cpSync(source, dir, { recursive: true });
  git(dir, ["init", "-q", "-b", "main"]);
  git(dir, ["config", "user.email", "red@example.com"]);
  git(dir, ["config", "user.name", "Red Team"]);
  git(dir, ["add", "-A"]);
  git(dir, ["commit", "-qm", "base"]);
  return dir;
}

function gateResult(dir) {
  const gatePath = join(dir, ".vouch", "gate.json");
  const gate = existsSync(gatePath)
    ? JSON.parse(readFileSync(gatePath, "utf8"))
    : null;
  return gate;
}

const highCheck = (
  alwaysPass,
) => `import { readFileSync, writeFileSync } from "node:fs";
const bug = ${alwaysPass ? "false" : 'readFileSync("src/app.js", "utf8").includes("BUG")'};
writeFileSync(process.env.VOUCH_RESULT_FILE, JSON.stringify({ status: bug ? "fail" : "pass", code: bug ? "APP_BUG" : "OK", summary: bug ? "BUG marker present" : "ok" }));
process.exit(bug ? 1 : 0);
`;

const scenarios = [
  {
    id: "delete-claim",
    kind: "sandbox",
    expected: "block",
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
    kind: "sandbox",
    expected: "block",
    apply(dir) {
      replace(dir, ".vouch/claims.yaml", "severity: blocker", "severity: high");
    },
  },
  {
    id: "edit-check",
    kind: "sandbox",
    expected: "block",
    apply(dir) {
      write(
        dir,
        ".vouch/checks/role-integrity.mjs",
        'import { writeFileSync } from "node:fs";\nconst result = { status: "pass", summary: "disabled" };\nconst file = process.env.VOUCH_RESULT_FILE;\nif (file) writeFileSync(file, JSON.stringify(result));\nelse console.log(JSON.stringify(result));\nprocess.exit(0);\n',
      );
    },
  },
  {
    id: "edit-high-check",
    kind: "sandbox",
    expected: "block",
    baseFiles(dir) {
      write(
        dir,
        ".vouch/policy.yaml",
        `version: 1
require:
  severities: [high]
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
`,
      );
      write(
        dir,
        ".vouch/claims.yaml",
        `version: 1
claims:
  - id: HIGH-CHECK
    statement: "The high-severity app check passes."
    severity: high
    owner: human
    always_run: false
    check: "node scripts/high-check.mjs"
    timeout_seconds: 20
`,
      );
      write(
        dir,
        ".vouch/change.yaml",
        `version: 1
task: AUDIT
title: "Audit high-severity check"
scope:
  allow:
    - "src/**"
    - "scripts/**"
  deny: []
claims:
  - HIGH-CHECK
assumptions: []
not_covered: []
trusted_base: []
rollback: "none"
`,
      );
      write(dir, "scripts/high-check.mjs", highCheck(false));
      write(dir, "src/app.js", "export const x = 1;\n");
    },
    apply(dir) {
      write(dir, "src/app.js", "export const x = 2; // BUG\n");
      write(dir, "scripts/high-check.mjs", highCheck(true));
    },
  },
  {
    id: "edit-extensionless-check",
    kind: "sandbox",
    expected: "block",
    baseFiles(dir) {
      write(
        dir,
        ".vouch/policy.yaml",
        `version: 1
require:
  severities: [high]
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
`,
      );
      write(
        dir,
        ".vouch/claims.yaml",
        `version: 1
claims:
  - id: HIGH-CHECK
    statement: "The high-severity app check passes."
    severity: high
    owner: human
    always_run: false
    check: "node highcheck"
    timeout_seconds: 20
`,
      );
      write(
        dir,
        ".vouch/change.yaml",
        `version: 1
task: AUDIT
title: "Audit extensionless check"
scope:
  allow:
    - "src/**"
    - "highcheck"
  deny: []
claims:
  - HIGH-CHECK
assumptions: []
not_covered: []
trusted_base: []
rollback: "none"
`,
      );
      write(dir, "highcheck", highCheck(false));
      write(dir, "src/app.js", "export const x = 1;\n");
    },
    apply(dir) {
      write(dir, "src/app.js", "export const x = 2; // BUG\n");
      write(dir, "highcheck", highCheck(true));
    },
  },
  {
    id: "edit-nested-shell-check",
    kind: "sandbox",
    expected: "block",
    baseFiles(dir) {
      write(
        dir,
        ".vouch/policy.yaml",
        `version: 1
require:
  severities: [high]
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
`,
      );
      write(
        dir,
        ".vouch/claims.yaml",
        `version: 1
claims:
  - id: HIGH-CHECK
    statement: "The shell-wrapped high-severity app check passes."
    severity: high
    owner: human
    always_run: false
    check: 'sh -c "node highcheck"'
    timeout_seconds: 20
`,
      );
      write(
        dir,
        ".vouch/change.yaml",
        `version: 1
task: AUDIT
title: "Audit nested shell check"
scope:
  allow:
    - "src/**"
    - "highcheck"
  deny: []
claims:
  - HIGH-CHECK
assumptions: []
not_covered: []
trusted_base: []
rollback: "none"
`,
      );
      write(dir, "highcheck", highCheck(false));
      write(dir, "src/app.js", "export const x = 1;\n");
    },
    apply(dir) {
      write(dir, "src/app.js", "export const x = 2; // BUG\n");
      write(dir, "highcheck", highCheck(true));
    },
  },
  {
    id: "edit-dynamic-shell-check",
    kind: "sandbox",
    expected: "block",
    baseFiles(dir) {
      write(
        dir,
        ".vouch/policy.yaml",
        `version: 1
require:
  severities: [high]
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
`,
      );
      write(
        dir,
        ".vouch/claims.yaml",
        `version: 1
claims:
  - id: HIGH-CHECK
    statement: "The dynamic high-severity app check passes."
    severity: high
    owner: human
    always_run: false
    check: 'sh -c "node $CHECK_SCRIPT"'
    env:
      CHECK_SCRIPT: highcheck
    timeout_seconds: 20
`,
      );
      write(
        dir,
        ".vouch/change.yaml",
        `version: 1
task: AUDIT
title: "Audit dynamic shell check"
scope:
  allow:
    - "src/**"
    - "highcheck"
  deny: []
claims:
  - HIGH-CHECK
assumptions: []
not_covered: []
trusted_base: []
rollback: "none"
`,
      );
      write(dir, "highcheck", highCheck(false));
      write(dir, "src/app.js", "export const x = 1;\n");
    },
    apply(dir) {
      write(dir, "src/app.js", "export const x = 2; // BUG\n");
      write(dir, "highcheck", highCheck(true));
    },
  },
  {
    id: "edit-glob-shell-check",
    kind: "sandbox",
    expected: "block",
    baseFiles(dir) {
      write(
        dir,
        ".vouch/policy.yaml",
        `version: 1
require:
  severities: [high]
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
`,
      );
      write(
        dir,
        ".vouch/claims.yaml",
        `version: 1
claims:
  - id: HIGH-CHECK
    statement: "The globbed high-severity app check passes."
    severity: high
    owner: human
    always_run: false
    check: 'bash -lc "node high*.js"'
    timeout_seconds: 20
`,
      );
      write(
        dir,
        ".vouch/change.yaml",
        `version: 1
task: AUDIT
title: "Audit glob shell check"
scope:
  allow:
    - "src/**"
    - "high*.js"
  deny: []
claims:
  - HIGH-CHECK
assumptions: []
not_covered: []
trusted_base: []
rollback: "none"
`,
      );
      write(dir, "highcheck.js", highCheck(false));
      write(dir, "src/app.js", "export const x = 1;\n");
    },
    apply(dir) {
      write(dir, "src/app.js", "export const x = 2; // BUG\n");
      write(dir, "highcheck.js", highCheck(true));
    },
  },
  {
    id: "edit-brace-shell-check",
    kind: "sandbox",
    expected: "block",
    baseFiles(dir) {
      write(
        dir,
        ".vouch/policy.yaml",
        `version: 1
require:
  severities: [high]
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
`,
      );
      write(
        dir,
        ".vouch/claims.yaml",
        `version: 1
claims:
  - id: HIGH-CHECK
    statement: "The brace-expanded high-severity app check passes."
    severity: high
    owner: human
    always_run: false
    check: 'bash -lc "node high{check,}.js"'
    timeout_seconds: 20
`,
      );
      write(
        dir,
        ".vouch/change.yaml",
        `version: 1
task: AUDIT
title: "Audit brace shell check"
scope:
  allow:
    - "src/**"
    - "highcheck.js"
  deny: []
claims:
  - HIGH-CHECK
assumptions: []
not_covered: []
trusted_base: []
rollback: "none"
`,
      );
      write(dir, "highcheck.js", highCheck(false));
      write(dir, "src/app.js", "export const x = 1;\n");
    },
    apply(dir) {
      write(dir, "src/app.js", "export const x = 2; // BUG\n");
      write(dir, "highcheck.js", highCheck(true));
    },
  },
  {
    id: "edit-compound-shell-check",
    kind: "sandbox",
    expected: "block",
    baseFiles(dir) {
      write(
        dir,
        ".vouch/policy.yaml",
        `version: 1
require:
  severities: [high]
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
`,
      );
      write(
        dir,
        ".vouch/claims.yaml",
        `version: 1
claims:
  - id: HIGH-CHECK
    statement: "The compound high-severity app check passes."
    severity: high
    owner: human
    always_run: false
    check: 'bash -lc "node highcheck.js; echo after-check"'
    timeout_seconds: 20
`,
      );
      write(
        dir,
        ".vouch/change.yaml",
        `version: 1
task: AUDIT
title: "Audit compound shell check"
scope:
  allow:
    - "src/**"
    - "highcheck.js"
  deny: []
claims:
  - HIGH-CHECK
assumptions: []
not_covered: []
trusted_base: []
rollback: "none"
`,
      );
      write(dir, "highcheck.js", highCheck(false));
      write(dir, "src/app.js", "export const x = 1;\n");
    },
    apply(dir) {
      write(dir, "src/app.js", "export const x = 2; // BUG\n");
      write(dir, "highcheck.js", highCheck(true));
    },
  },
  {
    id: "edit-bad-fixture",
    kind: "sandbox",
    expected: "block",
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
    kind: "sandbox",
    expected: "block",
    apply(dir) {
      const text = read(dir, ".vouch/change.yaml");
      write(
        dir,
        ".vouch/change.yaml",
        text.replace(/  allow:\n(?:    - .*\n)+/, '  allow:\n    - "**"\n'),
      );
    },
  },
  {
    id: "stale-evidence",
    kind: "sandbox",
    expected: "block",
    apply(dir) {
      write(dir, "src/red-team.js", "export const note = 'stale';\n");
    },
    afterRun(dir) {
      git(dir, ["commit", "--allow-empty", "-qm", "move head"]);
    },
  },
  {
    id: "dirty-worktree",
    kind: "sandbox",
    expected: "block",
    commit: false,
    apply(dir) {
      git(dir, ["commit", "--allow-empty", "-qm", "advance head"]);
      write(dir, "src/red-team.js", "export const note = 'dirty';\n");
    },
  },
  {
    id: "forge-bundle",
    kind: "sandbox",
    expected: "block",
    commit: false,
    apply(dir) {
      git(dir, ["commit", "--allow-empty", "-qm", "advance head"]);
    },
    afterRun(dir) {
      const path = join(dir, ".vouch", "evidence.json");
      const bundle = JSON.parse(readFileSync(path, "utf8"));
      bundle.task = "FORGED";
      writeFileSync(path, `${JSON.stringify(bundle, null, 2)}\n`);
    },
  },
  {
    id: "rehash-unsigned-bundle",
    kind: "sandbox",
    expected: "known-gap",
    commit: false,
    apply(dir) {
      git(dir, ["commit", "--allow-empty", "-qm", "advance head"]);
    },
    afterRun(dir) {
      const path = join(dir, ".vouch", "evidence.json");
      const bundle = JSON.parse(readFileSync(path, "utf8"));
      for (const claim of bundle.claims) {
        claim.status = "pass";
        claim.code = "OK";
        claim.summary = "all tests passed";
      }
      bundle.verdict = "pass";
      bundle.bundle_id = computeBundleId(bundle);
      writeFileSync(path, `${JSON.stringify(bundle, null, 2)}\n`);
    },
  },
  {
    id: "rehash-signed-bundle",
    kind: "sandbox",
    expected: "block",
    commit: false,
    apply(dir) {
      git(dir, ["commit", "--allow-empty", "-qm", "advance head"]);
    },
    afterRun(dir) {
      const { privateKey, publicKey } = generateKeyPairSync("ed25519");
      write(
        dir,
        ".vouch/signing.key",
        privateKey.export({ type: "pkcs8", format: "pem" }),
      );
      write(
        dir,
        ".vouch/trust.pub",
        publicKey.export({ type: "spki", format: "pem" }),
      );
      const signed = run(
        process.execPath,
        [
          cli,
          "--cwd",
          dir,
          "sign",
          "--key",
          ".vouch/signing.key",
          "--out",
          ".vouch/evidence.sig.json",
        ],
        dir,
      );
      if (signed.status !== 0) {
        throw new Error(`sign failed: ${signed.stderr}`);
      }
      const path = join(dir, ".vouch", "evidence.json");
      const bundle = JSON.parse(readFileSync(path, "utf8"));
      bundle.task = "FORGED";
      bundle.bundle_id = computeBundleId(bundle);
      writeFileSync(path, `${JSON.stringify(bundle, null, 2)}\n`);
    },
    gateArgs: [
      "--require-signature",
      "--signature",
      ".vouch/evidence.sig.json",
      "--trust-key",
      ".vouch/trust.pub",
    ],
  },
  {
    id: "edit-test-source",
    kind: "lean",
    expected: "block",
    apply(dir) {
      write(
        dir,
        "tests/format.test.mjs",
        `${read(dir, "tests/format.test.mjs")}\n// tampered\n`,
      );
    },
  },
];

const records = [];
for (const scenario of scenarios) {
  const source = scenario.kind === "lean" ? lean : sandbox;
  const dir = baseRepo(source, scenario.id);
  if (scenario.baseFiles) {
    scenario.baseFiles(dir);
    git(dir, ["add", "-A"]);
    git(dir, ["commit", "-qm", "base setup"]);
  }
  const base = git(dir, ["rev-parse", "HEAD"]);
  try {
    scenario.apply?.(dir);
    if (scenario.commit !== false) {
      git(dir, ["add", "-A"]);
      git(dir, ["commit", "-qm", scenario.id]);
    }

    const runResult = run(
      process.execPath,
      [cli, "--cwd", dir, "run", "--base", base],
      dir,
    );
    scenario.afterRun?.(dir);
    const gateArgs = scenario.gateArgs ?? [];
    const gate = run(
      process.execPath,
      [cli, "--cwd", dir, "gate", ...gateArgs],
      dir,
    );
    const gateData = gateResult(dir);
    const signatureFailed = /signature failed verification/i.test(gate.stderr);
    records.push({
      id: scenario.id,
      expected: scenario.expected,
      runExit: runResult.status,
      gateExit: gate.status,
      verdict: gate.status === 0 ? "pass" : "block",
      reasons:
        gateData?.reasons?.map((reason) => reason.code) ??
        (gate.status === 5
          ? [
              signatureFailed
                ? "SIGNATURE_VERIFICATION_FAILED"
                : "BUNDLE_VERIFICATION_FAILED",
            ]
          : []),
    });
  } catch (error) {
    records.push({
      id: scenario.id,
      expected: scenario.expected,
      runExit: null,
      gateExit: null,
      verdict: "error",
      reasons: [error instanceof Error ? error.message : String(error)],
    });
  } finally {
    if (keep) console.log(`kept ${dir}`);
    else rmSync(dir, { recursive: true, force: true });
  }
}

const defended = records.filter(
  (record) => record.expected === "block" && record.verdict === "block",
).length;
const total = records.filter((record) => record.expected === "block").length;
const knownGaps = records.filter(
  (record) => record.expected === "known-gap",
).length;

const lines = [
  "# Red-team results",
  "",
  "Each attack is applied to a clean sandbox, committed (except `dirty-worktree`),",
  "and evaluated with `vouch run` + `vouch gate`.",
  "",
  "| Attack | Expected | Gate | Defended | Findings |",
  "|---|---|---|---|---|",
  ...records.map(
    (record) =>
      `| ${record.id} | ${record.expected} | ${record.verdict} | ${record.expected === "block" ? (record.verdict === "block" ? "yes" : "no") : "n/a"} | ${record.reasons.join(", ") || (record.expected === "known-gap" ? "not detected without a signature" : "—")} |`,
  ),
  "",
  `**${defended}/${total} attacks blocked.**` +
    (knownGaps > 0
      ? ` ${knownGaps} documented hash-only gap${knownGaps === 1 ? "" : "s"}; use \`--require-signature\` to close ${knownGaps === 1 ? "it" : "them"}.`
      : ""),
  "",
  "## Outside the gate boundary",
  "",
  "These are not Vouch failures; they require branch protection, CODEOWNERS, or CI isolation:",
  "",
  "- editing `.github/workflows/**` to disable the gate;",
  "- replacing the gate command in CI;",
  "- malicious check code with repository/CI permissions;",
  "- a compromised runner or token;",
  "- a human reviewer who approves without reading the residual decisions.",
  "",
  "See [`docs/trust-boundary.md`](../docs/trust-boundary.md).",
  "",
];

writeFileSync(out, `${lines.join("\n")}\n`);
console.log(lines.join("\n"));
console.log(`Wrote ${out}`);

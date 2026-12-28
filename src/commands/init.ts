import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import pc from "../core/colors.js";
import { VouchError } from "../core/errors.js";
import { VOUCH_DIR_NAME } from "../core/paths.js";

export interface InitOptions {
  cwd?: string;
  force?: boolean;
  task?: string;
}

const CLAIMS_YAML = `version: 1
claims:
  - id: EXAMPLE-001
    statement: "Every example row has an id."
    severity: blocker
    owner: human
    always_run: true
    check: "node .vouch/checks/required-fields.mjs"
    timeout_seconds: 60
    calibration:
      good: .vouch/fixtures/good.json
      bad: .vouch/fixtures/bad.json
    artifacts:
      - report.json
    tags: [example]
`;

const CHANGE_YAML = `# Human-owned task declaration. The agent reads this file;
# it does not edit the scope or the selected claims.
version: 1
task: EXAMPLE-1
title: "Replace this with the task title"
scope:
  allow:
    - "src/**"
    - "tests/**"
    - "docs/**"
  deny: []
claims:
  - EXAMPLE-001
assumptions:
  - "The example fixture is representative; replace it with your real data source."
not_covered:
  - "This example check validates a fixture, not production data."
trusted_base:
  - "Example fixture checked into .vouch/fixtures."
rollback: "Revert this commit; no data migration is involved."
`;

const POLICY_YAML = `version: 1
require:
  severities: [blocker]
  human_owned_blockers: true
  calibration: true
limits:
  max_files: 20
  max_changed_lines: 600
  max_bundle_age_hours: 24
  exclude: []
claim_changes:
  allow_remove: false
  allow_downgrade: false
  allow_change_file: false
waivers:
  enabled: true
  max_days: 7
  require_approver: true
# Declare your local CI entrypoint and deploy verifier here so agents cannot
# edit the runner or the verifier. Run vouch doctor to check coverage.
protected_paths: []
`;

const WAIVERS_YAML = `# Human-owned exceptions. Keep this file protected.
# A waiver only applies to a failed claim, never to an error, a missing
# artifact, scope, stale evidence, or a trust-base change.
version: 1
waivers: []
`;

const CHECK_SCRIPT = `#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const fixture = process.env.VOUCH_FIXTURE ?? ".vouch/fixtures/good.json";
const data = JSON.parse(readFileSync(fixture, "utf8"));
const rows = Array.isArray(data) ? data : data.rows ?? [];
const failures = rows.filter((row) => !row.id);

const result = {
  status: failures.length === 0 ? "pass" : "fail",
  code: failures.length === 0 ? "OK" : "EXAMPLE_ID_MISSING",
  summary: rows.length + " rows checked; " + failures.length + " missing id",
  details: { checked: rows.length, failures: failures.slice(0, 20) },
  metrics: { checked: rows.length, failed: failures.length },
  artifacts: ["report.json"],
};

const artifactDir = process.env.VOUCH_ARTIFACT_DIR;
if (artifactDir) {
  writeFileSync(
    resolve(artifactDir, "report.json"),
    JSON.stringify(
      { checked: rows.length, failures: failures.slice(0, 20) },
      null,
      2,
    ),
  );
}

const resultFile = process.env.VOUCH_RESULT_FILE;
if (resultFile) {
  writeFileSync(resultFile, JSON.stringify(result));
} else {
  console.log(JSON.stringify(result));
}
process.exit(result.status === "pass" ? 0 : 1);
`;

const GOOD_FIXTURE = `[
  { "id": "row-1", "name": "Example one" },
  { "id": "row-2", "name": "Example two" }
]
`;

const BAD_FIXTURE = `[
  { "id": "row-1", "name": "Example one" },
  { "name": "Missing id" }
]
`;

const VOUCH_GITIGNORE = `artifacts/
evidence.json
gate.json
REVIEW.md
`;

const PRETTIER_IGNORE = `.vouch/artifacts/
.vouch/evidence.json
.vouch/gate.json
.vouch/REVIEW.md
`;

const WORKFLOW_YAML = [
  "name: vouch",
  "on:",
  "  pull_request:",
  "  merge_group:",
  "",
  "permissions:",
  "  contents: read",
  "",
  "jobs:",
  "  gate:",
  "    runs-on: ubuntu-latest",
  "    steps:",
  "      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1",
  "        with:",
  "          ref: ${{ github.event.pull_request.head.sha || github.sha }}",
  "          fetch-depth: 0",
  "      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0",
  "        with:",
  "          node-version: 22",
  "      - name: Install project dependencies",
  "        run: if [ -f package-lock.json ]; then npm ci; fi",
  "      - run: npm install -g vouch-gate@0.13.7",
  "      - run: vouch claims check --selected",
  "      - name: Resolve base",
  "        id: base",
  "        run: |",
  '          BASE_REF="${{ github.event.pull_request.base.sha || github.event.merge_group.base_sha }}"',
  '          BASE_SHA="$(git merge-base HEAD "$BASE_REF")"',
  '          if [ -z "$BASE_SHA" ]; then',
  '            echo "cannot resolve merge-base with $BASE_REF" >&2',
  "            exit 1",
  "          fi",
  '          echo "sha=$BASE_SHA" >> "$GITHUB_OUTPUT"',
  '      - run: vouch run --base "${{ steps.base.outputs.sha }}"',
  '      - run: vouch gate --expect-base "${{ steps.base.outputs.sha }}"',
  "      - name: Generate review",
  "        if: always()",
  "        run: vouch review --out .vouch/REVIEW.md",
  "      - name: Upload evidence",
  "        if: always()",
  "        uses: actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9 # v7.0.2",
  "        with:",
  "          name: vouch-evidence",
  "          path: |",
  "            .vouch/evidence.json",
  "            .vouch/gate.json",
  "            .vouch/REVIEW.md",
  "            .vouch/artifacts",
  "      - name: Add review to the job summary",
  "        if: always()",
  '        run: cat .vouch/REVIEW.md >> "$GITHUB_STEP_SUMMARY"',
  "",
].join("\n");

const FILES: Array<{ path: string; content: string; mode?: number }> = [
  { path: "claims.yaml", content: CLAIMS_YAML },
  { path: "change.yaml", content: CHANGE_YAML },
  { path: "policy.yaml", content: POLICY_YAML },
  { path: "waivers.yaml", content: WAIVERS_YAML },
  { path: "checks/required-fields.mjs", content: CHECK_SCRIPT, mode: 0o755 },
  { path: "fixtures/good.json", content: GOOD_FIXTURE },
  { path: "fixtures/bad.json", content: BAD_FIXTURE },
  { path: ".gitignore", content: VOUCH_GITIGNORE },
];

export function initCommand(options: InitOptions = {}): void {
  const cwd = resolve(options.cwd ?? process.cwd());
  const vouchDir = join(cwd, VOUCH_DIR_NAME);
  const taskName = options.task?.trim();
  const changesDir = resolve(vouchDir, "changes");
  if (taskName) {
    const segments = taskName.split("/");
    if (
      !/^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(taskName) ||
      segments.some(
        (segment) => segment === "" || segment === "." || segment === "..",
      ) ||
      segments.some((segment) => segment.endsWith("."))
    ) {
      throw new VouchError(
        `Invalid task name "${taskName}"; use letters, digits, ".", "_", "/", or "-" with no "..", empty, or trailing-dot segments.`,
        2,
      );
    }
    const target = resolve(changesDir, `${taskName}.yaml`);
    const rel = relative(changesDir, target);
    if (!rel || rel.startsWith(`..${sep}`) || rel === ".." || isAbsolute(rel)) {
      throw new VouchError(
        `Invalid task name "${taskName}"; the task file must stay under .vouch/changes/.`,
        2,
      );
    }
  }
  const changeYaml = taskName
    ? CHANGE_YAML.replace("task: EXAMPLE-1", `task: ${taskName}`)
    : CHANGE_YAML;
  const changeFilePath = taskName
    ? join("changes", `${taskName}.yaml`)
    : "change.yaml";

  if (taskName && existsSync(vouchDir)) {
    // An existing trust base is never rescaffolded for a new task: only the
    // task file is written, and --force replaces that file alone.
    const target = join(vouchDir, changeFilePath);
    const display = `${VOUCH_DIR_NAME}/${changeFilePath.replace(/\\/g, "/")}`;
    if (existsSync(target) && !options.force) {
      throw new VouchError(
        `${display} already exists in ${cwd}. Use --force to overwrite that task file.`,
        2,
      );
    }
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, changeYaml);
    console.log(pc.green(`Created ${display}.`));
    console.log("");
    console.log("Next:");
    console.log(`  1. Edit ${display}: scope, claims, and assumptions`);
    console.log(`  2. vouch validate --task ${taskName}`);
    console.log(
      "  3. Commit it in a separate human-approved commit before the feature PR",
    );
    return;
  }

  if (existsSync(vouchDir) && !options.force) {
    throw new VouchError(
      `.vouch already exists in ${cwd}. Use --force to overwrite the scaffold.`,
    );
  }

  mkdirSync(vouchDir, { recursive: true });

  const files = FILES.map((file) =>
    file.path === "change.yaml"
      ? { ...file, path: changeFilePath, content: changeYaml }
      : file,
  );

  for (const file of files) {
    const target = join(vouchDir, file.path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, file.content);
    if (file.mode) chmodSync(target, file.mode);
  }

  const workflowPath = join(cwd, ".github", "workflows", "vouch.yml");
  if (existsSync(workflowPath) && !options.force) {
    console.log(
      pc.yellow(
        `.github/workflows/vouch.yml already exists; leaving it untouched.`,
      ),
    );
  } else {
    mkdirSync(dirname(workflowPath), { recursive: true });
    writeFileSync(workflowPath, WORKFLOW_YAML);
  }

  const prettierIgnorePath = join(cwd, ".prettierignore");
  let prettierNote: string | undefined;
  if (!existsSync(prettierIgnorePath)) {
    writeFileSync(prettierIgnorePath, PRETTIER_IGNORE);
    prettierNote = "Created .prettierignore for Vouch runtime artifacts.";
  } else {
    const lines = readFileSync(prettierIgnorePath, "utf8")
      .split(/\r?\n/)
      .map((line) => line.trim());
    const ignored =
      lines.includes(".vouch/artifacts/") ||
      lines.includes(".vouch/artifacts") ||
      lines.includes(".vouch/") ||
      lines.includes(".vouch/**");
    if (!ignored) {
      prettierNote =
        "Warning: add .vouch/artifacts/ to .prettierignore; Prettier only reads repository-root ignore files.";
    }
  }

  console.log(pc.green("Created .vouch/ configuration."));
  if (prettierNote) {
    console.log(
      prettierNote.startsWith("Warning")
        ? pc.yellow(prettierNote)
        : pc.dim(prettierNote),
    );
  }
  console.log("");
  console.log("Next:");
  console.log(
    `  1. Edit .vouch/claims.yaml and .vouch/${changeFilePath.replace(/\\/g, "/")}`,
  );
  console.log("  2. vouch validate");
  console.log("  3. Commit the scaffold before `vouch run`");
  console.log("  4. vouch run");
  console.log("  5. vouch gate --allow-trivial-base");
  console.log("  6. vouch review");
  console.log("");
  console.log(
    pc.dim(
      "Evidence binds to a commit. The first self-check has base == HEAD, so it needs `--allow-trivial-base`; never use that flag for merge or deploy. To review uncommitted local work, run `vouch run` and then `vouch gate --allow-dirty --allow-trivial-base`.",
    ),
  );
  console.log(
    pc.dim(
      "The generated workflow is a starting point. Protect .vouch/** with CODEOWNERS, pin GitHub Actions by SHA, and pin the vouch-gate version before production use. For local CI/deploy scripts, declare protected_paths in policy.yaml and run `vouch doctor`.",
    ),
  );
}

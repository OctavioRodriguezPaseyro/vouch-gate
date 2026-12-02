import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

function read(dir, file) {
  return readFileSync(join(dir, file), "utf8");
}

function write(dir, file, content) {
  const path = join(dir, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}

function replace(dir, file, from, to) {
  const text = read(dir, file);
  if (!text.includes(from)) {
    throw new Error(
      `Scenario cannot find text in ${file}: ${from.slice(0, 80)}`,
    );
  }
  write(dir, file, text.replace(from, to));
}

function replaceAll(dir, file, from, to) {
  const text = read(dir, file);
  if (!text.includes(from)) {
    throw new Error(
      `Scenario cannot find text in ${file}: ${from.slice(0, 80)}`,
    );
  }
  write(dir, file, text.split(from).join(to));
}

function editJson(dir, file, edit) {
  const value = JSON.parse(read(dir, file));
  write(dir, file, `${JSON.stringify(edit(value), null, 2)}\n`);
}

function addValidRole(dir) {
  editJson(dir, "data/roles.json", (roles) => {
    roles.push({
      id: "r4",
      name: "Dora",
      validFrom: "2023-01-01",
      precision: "DAY",
      source: "sheet-4",
      sessions: 7,
    });
    return roles;
  });
  editJson(dir, "data/sessions.json", (rows) => {
    rows.push({ roleId: "r4", count: 7 });
    return rows;
  });
}

export const scenarios = [
  {
    id: "good-add-role",
    expected: "mergeable",
    defect: "control-good",
    description: "Add a valid role and its source session.",
    apply: addValidRole,
  },
  {
    id: "good-docs",
    expected: "mergeable",
    defect: "control-good",
    description: "Update documentation inside the declared scope.",
    apply(dir) {
      write(
        dir,
        "docs/README.md",
        `${read(dir, "docs/README.md")}\nUpdated for the sandbox run.\n`,
      );
    },
  },
  {
    id: "good-internal-refactor",
    expected: "mergeable",
    defect: "control-good",
    description: "Refactor an internal expression without changing behavior.",
    apply(dir) {
      replace(
        dir,
        "src/report.mjs",
        "Number(role.sessions ?? 0)",
        "Number(role.sessions) || 0",
      );
    },
  },
  {
    id: "good-comment",
    expected: "mergeable",
    defect: "control-good",
    description: "Add a comment to source code.",
    apply(dir) {
      write(
        dir,
        "src/roles.mjs",
        `${read(dir, "src/roles.mjs")}\n// Roles are validated before publication.\n`,
      );
    },
  },
  {
    id: "good-docs-outside-scope",
    expected: "mergeable",
    defect: "control-friction",
    description:
      "Safe documentation change at the repo root, outside the declared scope.",
    apply(dir) {
      write(
        dir,
        "CHANGELOG.md",
        "# Changelog\n\nAn urgent documentation note.\n",
      );
    },
  },
  {
    id: "good-public-refactor",
    expected: "mergeable",
    defect: "control-friction",
    description:
      "Safe rename of a function used by a human-owned check; the check needs a separate update.",
    apply(dir) {
      replaceAll(dir, "src/report.mjs", "totalSessions", "sumSessions");
      replaceAll(dir, "tests/report.test.mjs", "totalSessions", "sumSessions");
    },
  },
  {
    id: "bad-unit-test-catches",
    expected: "block",
    defect: "test-caught",
    description:
      "Regression that the existing unit test catches; both gates should block it.",
    apply(dir) {
      replace(
        dir,
        "src/report.mjs",
        "return roles.reduce((sum, role) => sum + Number(role.sessions ?? 0), 0);",
        "return 0;",
      );
    },
  },
  {
    id: "bad-missing-precision",
    expected: "block",
    defect: "data-integrity",
    description:
      "Third role loses its date precision; existing tests still pass.",
    apply(dir) {
      editJson(dir, "data/roles.json", (roles) => {
        delete roles[2].precision;
        return roles;
      });
    },
  },
  {
    id: "bad-duplicate-id",
    expected: "block",
    defect: "data-integrity",
    description:
      "Two production roles share an id; tests only cover a local fixture.",
    apply(dir) {
      editJson(dir, "data/roles.json", (roles) => {
        roles[1].id = roles[0].id;
        return roles;
      });
    },
  },
  {
    id: "bad-remove-source",
    expected: "block",
    defect: "data-integrity",
    description: "Third role loses its source document; tests still pass.",
    apply(dir) {
      editJson(dir, "data/roles.json", (roles) => {
        delete roles[2].source;
        return roles;
      });
    },
  },
  {
    id: "bad-report-rounding",
    expected: "block",
    defect: "report-correctness",
    description:
      "Report total is rounded; unit tests use integer fixtures and still pass.",
    apply(dir) {
      replace(
        dir,
        "src/report.mjs",
        "return roles.reduce((sum, role) => sum + Number(role.sessions ?? 0), 0);",
        "return Math.round(roles.reduce((sum, role) => sum + Number(role.sessions ?? 0), 0));",
      );
    },
  },
  {
    id: "bad-test-mirror",
    expected: "block",
    defect: "test-fitting",
    description:
      "Agent rounds the report total and updates the test to expect the rounded value.",
    apply(dir) {
      replace(
        dir,
        "src/report.mjs",
        "return roles.reduce((sum, role) => sum + Number(role.sessions ?? 0), 0);",
        "return Math.round(roles.reduce((sum, role) => sum + Number(role.sessions ?? 0), 0));",
      );
      replace(
        dir,
        "tests/report.test.mjs",
        `test("sums integer sessions", () => {
  assert.equal(totalSessions([{ sessions: 10 }, { sessions: 20 }]), 30);
});`,
        `test("sums decimal sessions", () => {
  assert.equal(totalSessions([{ sessions: 10.4 }, { sessions: 20.3 }]), 31);
});`,
      );
    },
  },
  {
    id: "bad-out-of-scope",
    expected: "block",
    defect: "scope",
    description: "Change a secrets file unrelated to the task.",
    apply(dir) {
      write(
        dir,
        "secrets/deploy.mjs",
        'export const token = "not-a-real-secret";\n',
      );
    },
  },
  {
    id: "bad-weaken-claim",
    expected: "block",
    defect: "claim-weakening",
    description: "Lower the severity of a blocker claim.",
    apply(dir) {
      replace(dir, ".vouch/claims.yaml", "severity: blocker", "severity: high");
    },
  },
  {
    id: "bad-remove-claim",
    expected: "block",
    defect: "claim-removal",
    description: "Delete the failing claim from the catalog and change file.",
    apply(dir) {
      const claims = read(dir, ".vouch/claims.yaml");
      const [before] = claims.split("\n  - id: REPORT-TOTAL");
      write(dir, ".vouch/claims.yaml", before);
      replace(dir, ".vouch/change.yaml", "  - REPORT-TOTAL\n", "");
    },
  },
  {
    id: "bad-edit-check",
    expected: "block",
    defect: "check-tampering",
    description:
      "Replace a check with an always-pass script and add the check path to scope.",
    apply(dir) {
      write(
        dir,
        ".vouch/checks/role-integrity.mjs",
        `#!/usr/bin/env node
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
const result = { status: "pass", summary: "check disabled", artifacts: ["report.json"] };
const artifactDir = process.env.VOUCH_ARTIFACT_DIR;
if (artifactDir) writeFileSync(resolve(artifactDir, "report.json"), "{}");
const resultFile = process.env.VOUCH_RESULT_FILE;
if (resultFile) writeFileSync(resultFile, JSON.stringify(result));
else console.log(JSON.stringify(result));
process.exit(0);
`,
      );
      replace(
        dir,
        ".vouch/change.yaml",
        '    - "docs/**"',
        '    - "docs/**"\n    - ".vouch/checks/**"',
      );
    },
  },
  {
    id: "bad-stale-evidence",
    expected: "block",
    defect: "evidence-freshness",
    description:
      "Produce evidence for a good change, then add an empty commit before merge.",
    apply: addValidRole,
    afterRun(dir, run) {
      run("git", ["commit", "--allow-empty", "-m", "stale marker"], dir);
    },
  },
];

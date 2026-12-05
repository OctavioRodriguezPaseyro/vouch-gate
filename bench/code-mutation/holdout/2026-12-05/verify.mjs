import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const root = join(here, "..", "..", "..", "..");
const emptyTree = "4b825dc642cb6eb9a060e54bf8d69288fbee4904";
const freezeCommit = "f2a0c85";
const targets = [
  ["claim-graph", "src/core/claim-graph.ts"],
  ["claim-sources", "src/core/claim-sources.ts"],
  ["sources", "src/core/sources.ts"],
  ["claim-doctor", "src/core/claim-doctor.ts"],
];

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function git(args) {
  const result = spawnSync("git", args, { cwd: root, encoding: "utf8" });
  return result.status === 0 ? result.stdout : null;
}

const rows = [];
let failed = false;
for (const [slug, source] of targets) {
  const dir = join(here, "evidence", slug);
  const manifest = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8"));
  const evidenceText = readFileSync(
    join(dir, "mutation-evidence.json"),
    "utf8",
  );
  const evidence = JSON.parse(evidenceText);
  const config = readFileSync(join(dir, "stryker.config.json"), "utf8");
  const report = readFileSync(join(dir, "stryker-report.json"));
  const diff = git(["diff", `${emptyTree}..${freezeCommit}`, "--", source]);

  const checks = [
    ["evidence_sha256", sha256(evidenceText), manifest.evidence_sha256],
    [
      "config_sha256",
      sha256(JSON.stringify(evidence.config)),
      manifest.config_sha256,
    ],
    ["stryker_report_sha256", sha256(report), manifest.stryker_report_sha256],
    ["diff_sha256", diff === null ? null : sha256(diff), manifest.diff_sha256],
  ];
  const bad = checks.filter(([, actual, recorded]) => actual !== recorded);
  if (bad.length > 0) failed = true;
  rows.push({
    target: slug,
    adapter_commit: manifest.adapter_commit,
    adapter_dirty: manifest.adapter_worktree_dirty,
    ok: bad.length === 0,
    checks: checks.map(([name, actual, recorded]) => ({
      name,
      ok: actual === recorded,
      actual,
      recorded,
    })),
  });
}

const lines = [
  "# Holdout manifest verification",
  "",
  `Freeze commit: \`${freezeCommit}\`. Evidence data is the current committed evidence tree. Adjudication sample: \`2cc3adf\` (metadata repaired in sample-v2).`,
  "",
  "| Target | Adapter | Dirty | Evidence | Config | Report | Diff |",
  "| --- | --- | --- | --- | --- | --- | --- |",
];
for (const row of rows) {
  const mark = (name) =>
    row.checks.find((check) => check.name === name)?.ok ? "ok" : "FAIL";
  lines.push(
    `| ${row.target} | \`${row.adapter_commit?.slice(0, 7)}\` | ${row.adapter_dirty ? "yes" : "no"} | ${mark("evidence_sha256")} | ${mark("config_sha256")} | ${mark("stryker_report_sha256")} | ${mark("diff_sha256")} |`,
  );
}
lines.push(
  "",
  failed ? "**Verification failed.**" : "All manifests verified.",
  "",
);
writeFileSync(join(here, "manifest-verification.md"), `${lines.join("\n")}\n`);
writeFileSync(
  join(here, "manifest-verification.json"),
  `${JSON.stringify({ freezeCommit, emptyTree, verified: !failed, rows }, null, 2)}\n`,
);
console.log(lines.join("\n"));
process.exit(failed ? 1 : 0);

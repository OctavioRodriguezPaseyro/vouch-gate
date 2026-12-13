// Read-only first-run proxy for `vouch claims discover`. Build first.
// `node bench/claims-discover/run.mjs [--write]`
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
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const cli = join(root, "dist", "cli.js");
if (!existsSync(cli)) {
  console.error("Build Vouch first: npm run build");
  process.exit(1);
}
const write = process.argv.includes("--write");

function run(args, cwd) {
  const started = performance.now();
  const result = spawnSync(process.execPath, [cli, ...args], {
    cwd,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.status !== 0) throw new Error(result.stderr);
  return {
    report: JSON.parse(result.stdout),
    ms: Math.round(performance.now() - started),
  };
}

function freshRepo() {
  const dir = mkdtempSync(join(tmpdir(), "vouch-discover-bench-"));
  for (const [path, text] of [
    [
      "docs/adr/0001-api.md",
      "<!-- vouch:claim id=API-404 severity=blocker -->\nThe API returns 404 for unknown ids.\n<!-- /vouch:claim -->\n",
    ],
    [
      "tests/api.test.mjs",
      '// @vouch claim=API-404 test="returns 404"\nimport test from "node:test";\n',
    ],
    [
      "tests/format.test.mjs",
      'import test from "node:test";\ntest("trims whitespace", () => {});\n',
    ],
  ]) {
    mkdirSync(join(dir, dirname(path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  return dir;
}

const scenarios = [
  [
    "lean example",
    join(root, "examples/lean"),
    ["--catalog", "catalog.md", "--tests", "tests", "--runner", "node-test"],
  ],
  ["fresh repo", freshRepo(), []],
  ["vouch-gate itself", root, []],
];
const fields = ["declared", "suggested", "candidate", "coverage-gap", "gap"];
const head = [
  "Case",
  "ms",
  "tests",
  "ADRs",
  "candidates",
  ...fields,
  "draft",
  "calibrated",
  "placeholders",
];
const rows = [];
for (const [label, cwd, args] of scenarios) {
  try {
    const { report, ms } = run(["claims", "discover", "--json", ...args], cwd);
    const c = Object.fromEntries(
      report.candidates.reduce(
        (map, item) =>
          map.set(item.strength, (map.get(item.strength) ?? 0) + 1),
        new Map(),
      ),
    );
    rows.push([
      label,
      ms,
      report.scanned.test_files,
      report.scanned.adr_documents,
      report.candidates.length,
      ...fields.map((f) => c[f] ?? 0),
      report.claims.length,
      report.claims.filter((claim) => claim.calibration).length,
      report.claims.filter((claim) => claim.tags.includes("test-only")).length,
    ]);
  } finally {
    if (cwd.startsWith(tmpdir())) rmSync(cwd, { recursive: true, force: true });
  }
}
const table = [
  `| ${head.join(" | ")} |`,
  `| ${head.map(() => "---").join(" | ")} |`,
  ...rows.map((row) => `| ${row.join(" | ")} |`),
].join("\n");
console.log(table);
if (write) {
  const version = JSON.parse(
    readFileSync(join(root, "package.json"), "utf8"),
  ).version;
  writeFileSync(
    join(root, "bench/claims-discover/results.md"),
    [
      "# Claim discovery: first-run proxy",
      "",
      `Author-run on ${new Date().toISOString().slice(0, 10)} with vouch-gate ${version}. Not independent adoption evidence.`,
      "Read-only `vouch claims discover --json` runs; `placeholders` need a human rewrite and `calibrated` mutants still need `vouch run`.",
      "",
      table,
      "",
      "Measure human time-to-first-green twice (hand-written vs reviewed draft) with an external operator; see README.md.",
      "",
    ].join("\n"),
  );
  console.log("Wrote bench/claims-discover/results.md");
}

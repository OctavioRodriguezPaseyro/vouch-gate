import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const args = process.argv.slice(2);
const option = (name) => {
  const index = args.indexOf(name);
  return index === -1 ? undefined : args[index + 1];
};
const evidencePath = option("--evidence");
const root = resolve(option("--root") ?? process.cwd());
const outDir = resolve(option("--out") ?? dirname(evidencePath));
const anchorPath = resolve(option("--anchor") ?? join(outDir, "anchor.json"));
if (!evidencePath) {
  console.error(
    "Usage: node bench/code-mutation/normalize.mjs --evidence <mutation-evidence.json> --root <repo> --out <dir> [--anchor <path>]",
  );
  process.exit(2);
}
mkdirSync(outDir, { recursive: true });

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const sha256File = (path) => sha256(readFileSync(join(root, path)));
const evidence = JSON.parse(readFileSync(evidencePath, "utf8"));

const source = evidence.source;
const tests = evidence.tests;
const base = evidence.base;
const commit = evidence.commit;
const diff = spawnSync(
  "git",
  ["diff", "--no-color", `${base}..${commit}`, "--", source],
  { cwd: root, encoding: "utf8" },
);
if (diff.status !== 0) {
  console.error(`Could not compute diff for ${source}: ${diff.stderr}`);
  process.exit(2);
}
const diffPath = "mutation/diff.patch";
writeFileSync(join(outDir, "diff.patch"), diff.stdout);

const config = {
  tool: "stryker",
  runner: evidence.runner,
  coverage_analysis: evidence.coverage_analysis,
  source,
  tests,
  mutation_ranges: evidence.changed_ranges,
};
const identity = {
  source,
  source_sha256: sha256File(source),
  tests,
  tests_sha256: sha256File(tests),
  diff: diffPath,
  diff_sha256: sha256(diff.stdout),
  base,
  commit,
};
const mutants = evidence.mutation_execution.mutants.map((mutant) => ({
  id: mutant.id,
  line: mutant.line,
  column: mutant.column,
  mutator: mutant.mutator ?? mutant.mutatorName,
  replacement: mutant.replacement,
  status: mutant.status,
  fingerprint: mutant.fingerprint,
}));

const survivors = mutants.filter((mutant) => mutant.status === "Survived");
const inputDecisions = evidence.adjudication?.decisions ?? {};
const decisions = {};
for (const mutant of survivors) {
  const key = `${mutant.fingerprint}@${mutant.line}`;
  const decision =
    inputDecisions[key] ??
    inputDecisions[mutant.fingerprint] ??
    inputDecisions[`${source}:${mutant.line}:${mutant.mutator}`];
  if (!decision) continue;
  const behaviorChange =
    decision.behavior_change ??
    (decision.status === "equivalent" ? "equivalent" : "indeterminate");
  const contractScope = decision.contract_scope ?? "indeterminate";
  decisions[mutant.id] = {
    behavior_change: behaviorChange,
    contract_scope: contractScope,
    reviewer_agreement: decision.reviewer_agreement ?? {
      behavior_change: "disagreed",
      contract_scope: "disagreed",
    },
    source: "provisional_ai",
  };
}
const decisionCount = Object.keys(decisions).length;
const adjudication = {
  source: "provisional_ai",
  status: "provisional",
  reviewers:
    decisionCount > 0
      ? ["provisional_adjudication"]
      : ["not_required_no_survivors"],
  agreement: {
    behavior_change: {
      agreed: Object.values(decisions).filter(
        (item) => item.reviewer_agreement.behavior_change === "agreed",
      ).length,
      total: decisionCount,
    },
    contract_scope: {
      agreed: Object.values(decisions).filter(
        (item) => item.reviewer_agreement.contract_scope === "agreed",
      ).length,
      total: decisionCount,
    },
  },
  decisions,
  human_calibration: "pending",
};

const report = {
  schema_version: "0.1",
  generated_at: evidence.generated_at,
  adapter: {
    name: "vouch-diff-scoped-stryker",
    version: evidence.tool_version ?? "unknown",
    config,
    config_sha256: sha256(JSON.stringify(config)),
  },
  identity,
  execution: {
    runner: "stryker",
    totals: evidence.mutation_execution.totals,
    mutants,
  },
  adjudication,
  integrity: {},
};
report.integrity.adjudication_sha256 = sha256(JSON.stringify(adjudication));
const clone = structuredClone(report);
delete clone.integrity.report_sha256;
report.integrity.report_sha256 = sha256(JSON.stringify(clone));

const anchor = {
  schema_version: "0.1",
  report_sha256: report.integrity.report_sha256,
  adjudication_sha256: report.integrity.adjudication_sha256,
  source_sha256: report.identity.source_sha256,
  tests_sha256: report.identity.tests_sha256,
  diff_sha256: report.identity.diff_sha256,
};

writeFileSync(
  join(outDir, "mutation-evidence.json"),
  `${JSON.stringify(report, null, 2)}\n`,
);
writeFileSync(anchorPath, `${JSON.stringify(anchor, null, 2)}\n`);
console.log(
  JSON.stringify(
    {
      source,
      base,
      commit,
      mutants: report.execution.totals,
      report_sha256: report.integrity.report_sha256,
      anchor: anchorPath,
    },
    null,
    2,
  ),
);

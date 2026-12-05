import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const targets = ["claim-graph", "claim-sources", "sources", "claim-doctor"];
const rows = [];
const summary = {};
for (const target of targets) {
  const evidence = JSON.parse(
    readFileSync(
      join(here, "evidence", target, "mutation-evidence.json"),
      "utf8",
    ),
  );
  const cases = evidence.mutation_execution.mutants.filter(
    (mutant) => mutant.status === "NoCoverage" || mutant.status === "Timeout",
  );
  const byMutator = {};
  for (const mutant of cases) {
    byMutator[mutant.mutator] = (byMutator[mutant.mutator] ?? 0) + 1;
    rows.push({
      target,
      status: mutant.status,
      line: mutant.line,
      column: mutant.column,
      mutator: mutant.mutator,
      replacement: mutant.replacement,
      source_line: mutant.source_line,
    });
  }
  summary[target] = {
    no_coverage: evidence.mutation_execution.mutants.filter(
      (mutant) => mutant.status === "NoCoverage",
    ).length,
    timeout: evidence.mutation_execution.mutants.filter(
      (mutant) => mutant.status === "Timeout",
    ).length,
    by_mutator: byMutator,
  };
}
const payload = {
  generated_at: new Date().toISOString(),
  adapter_commit: "befbccd",
  note: "These cases are outside the 24-case adjudication sample. No coverage is not a pass; timeouts are a separate category.",
  summary,
  rows,
};
writeFileSync(
  join(here, "no-coverage-and-timeouts.json"),
  `${JSON.stringify(payload, null, 2)}\n`,
);
const lines = [
  "# No-coverage and timeout analysis",
  "",
  "These cases are outside the 24-case adjudication sample. They are not equivalent mutants and not passes.",
  "",
  "| Target | No coverage | Timeouts |",
  "| --- | ---: | ---: |",
];
for (const target of targets) {
  lines.push(
    `| ${target} | ${summary[target].no_coverage} | ${summary[target].timeout} |`,
  );
}
lines.push(
  "",
  "## Cases",
  "",
  "| Target | Status | Line | Mutator | Source line |",
  "| --- | --- | ---: | --- | --- |",
);
for (const row of rows) {
  const source = String(row.source_line)
    .trim()
    .replaceAll("|", "\\|")
    .slice(0, 120);
  lines.push(
    `| ${row.target} | ${row.status} | ${row.line} | ${row.mutator} | \`${source}\` |`,
  );
}
lines.push(
  "",
  "## Interpretation",
  "",
  "No-coverage mutants are code paths without a related test. They need either a new test or an explicit decision that the behavior is not covered by the claim. Timeouts need investigation of the mutation or harness, not classification as equivalent.",
  "",
);
writeFileSync(
  join(here, "no-coverage-and-timeouts.md"),
  `${lines.join("\n")}\n`,
);
console.log(JSON.stringify(summary, null, 2));

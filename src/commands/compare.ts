import { isAbsolute, resolve } from "node:path";
import pc from "../core/colors.js";
import {
  computeBundleId,
  readBundle,
  type LoadedBundle,
} from "../core/bundle.js";
import { compareBundles, type ClaimComparisonKind } from "../core/compare.js";
import { VouchError } from "../core/errors.js";
import type { EvidenceBundle } from "../schema/index.js";

export interface CompareOptions {
  cwd?: string;
  base?: string;
  head?: string;
  json?: boolean;
  strict?: boolean;
}

const KIND_LABELS: Record<ClaimComparisonKind, string> = {
  unchanged: "unchanged",
  pre_existing_failure: "pre-existing failure",
  fixed: "fixed",
  new_failure: "new failure",
  changed_failure: "changed failure",
  new_claim: "new claim",
  removed_claim: "removed claim",
};

function resolvePath(cwd: string, path: string): string {
  return isAbsolute(path) ? path : resolve(cwd, path);
}

function assertBundleIntegrity(loaded: LoadedBundle, label: string): void {
  const expected = computeBundleId(loaded.raw as unknown as EvidenceBundle);
  if (loaded.bundle.bundle_id !== expected) {
    throw new VouchError(
      `${label} evidence bundle failed integrity check.`,
      2,
      [`recorded ${loaded.bundle.bundle_id}`, `computed ${expected}`],
    );
  }
}

function colorKind(kind: ClaimComparisonKind, value: string): string {
  if (kind === "new_failure" || kind === "changed_failure") {
    return pc.red(value);
  }
  if (kind === "pre_existing_failure" || kind === "removed_claim") {
    return pc.yellow(value);
  }
  if (kind === "fixed") return pc.green(value);
  if (kind === "unchanged") return pc.dim(value);
  return value;
}

function formatSnapshot(
  snapshot: { status: string; code?: string } | undefined,
): string {
  if (!snapshot) return "—";
  return snapshot.code
    ? `${snapshot.status}/${snapshot.code}`
    : snapshot.status;
}

function renderTable(
  rows: Array<{
    id: string;
    base: string;
    head: string;
    kind: ClaimComparisonKind;
  }>,
): string {
  const headers = ["Claim", "Base", "Head", "Classification"];
  const widths = [
    Math.max(headers[0]!.length, ...rows.map((row) => row.id.length)),
    Math.max(headers[1]!.length, ...rows.map((row) => row.base.length)),
    Math.max(headers[2]!.length, ...rows.map((row) => row.head.length)),
    Math.max(
      headers[3]!.length,
      ...rows.map((row) => KIND_LABELS[row.kind].length),
    ),
  ];
  const line = (cells: string[]): string =>
    cells
      .map((cell, index) => cell.padEnd(widths[index]!))
      .join("  ")
      .trimEnd();

  const output = [line(headers)];
  for (const row of rows) {
    const cells = [
      row.id.padEnd(widths[0]!),
      row.base.padEnd(widths[1]!),
      row.head.padEnd(widths[2]!),
      colorKind(row.kind, KIND_LABELS[row.kind].padEnd(widths[3]!)),
    ];
    output.push(cells.join("  ").trimEnd());
  }
  return output.join("\n");
}

export function compareCommand(options: CompareOptions = {}): number {
  if (!options.base || !options.head) {
    throw new VouchError(
      "compare requires --base and --head evidence bundle paths.",
    );
  }

  const cwd = options.cwd ?? process.cwd();
  const base = readBundle(resolvePath(cwd, options.base));
  const head = readBundle(resolvePath(cwd, options.head));
  assertBundleIntegrity(base, "Base");
  assertBundleIntegrity(head, "Head");

  const comparison = compareBundles(base.bundle, head.bundle);

  if (options.json) {
    process.stdout.write(`${JSON.stringify(comparison, null, 2)}\n`);
  } else {
    const rows = comparison.claims.map((claim) => ({
      id: claim.id,
      base: formatSnapshot(claim.base),
      head: formatSnapshot(claim.head),
      kind: claim.kind,
    }));
    console.log("Evidence comparison");
    console.log(
      `  base  ${comparison.base.bundle_id} @ ${comparison.base.commit.slice(0, 12)} (${comparison.base.verdict})`,
    );
    console.log(
      `  head  ${comparison.head.bundle_id} @ ${comparison.head.commit.slice(0, 12)} (${comparison.head.verdict})`,
    );
    if (rows.length > 0) {
      console.log();
      console.log(renderTable(rows));
    }
    console.log();
    console.log("Summary");
    console.log(`  new failures:          ${comparison.summary.new_failures}`);
    console.log(
      `  changed failures:      ${comparison.summary.changed_failures}`,
    );
    console.log(
      `  pre-existing failures: ${comparison.summary.pre_existing_failures}`,
    );
    console.log(`  fixed:                 ${comparison.summary.fixed}`);
    console.log(`  unchanged:             ${comparison.summary.unchanged}`);
    console.log(`  new claims:            ${comparison.summary.new_claims}`);
    console.log(
      `  removed claims:        ${comparison.summary.removed_claims}`,
    );
    console.log();
    if (comparison.has_new_failures) {
      console.log(pc.red("New or changed failures found."));
    } else {
      console.log(pc.green("No new failures."));
    }
  }

  return options.strict && comparison.has_new_failures ? 1 : 0;
}

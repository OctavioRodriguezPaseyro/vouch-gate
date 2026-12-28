/**
 * Read-only discovery of claim candidates from what a repository already has:
 * ADR decisions, Markdown catalog rows, and tests (annotated or not).
 *
 * Strength follows RFC 0002: declared, candidate, suggested, gap, coverage-gap.
 * Discovery never writes the claim lock; `--out` writes a separate draft whose
 * claims are inert (unselected, non-human-owned where inferred).
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { basename, join, relative, resolve } from "node:path";
import type { Calibration, Claim, Severity } from "../schema/index.js";
import { ClaimsFileSchema } from "../schema/index.js";
import { VouchError } from "../core/errors.js";
import { sha256File } from "../core/hash.js";
import { toPosix } from "../core/paths.js";
import { formatSchemaIssues } from "../core/yaml.js";
import {
  buildCommand,
  compileClaim,
  detectRunner,
  listTestFiles,
  parseAdrBlocks,
  parseAnnotationLine,
  parseCatalog,
  scanAnnotations,
  type CatalogRow,
  type Runner,
  type VouchAnnotation,
} from "./importer.js";

export type DiscoveryStrength =
  "declared" | "suggested" | "candidate" | "coverage-gap" | "gap";

export interface DiscoveryCandidate {
  id: string;
  strength: DiscoveryStrength;
  statement?: string;
  statement_source?: string;
  test?: string;
  match?: "annotation" | "path-mention" | "id-mention";
  severity?: Severity;
  check?: string;
  calibration?: string;
  hint?: string;
}

export interface DiscoveryOptions {
  repoRoot: string;
  catalog?: string[];
  adr?: string[];
  tests?: string[];
  runner?: Runner;
  includeGaps?: boolean;
}

export interface DiscoveryReport {
  version: 1;
  scanned: {
    test_files: number;
    adr_documents: number;
    statement_sources: number;
    annotations: number;
  };
  candidates: DiscoveryCandidate[];
  /** Draft only. Nothing here is enabled in the active claim lock. */
  claims: Claim[];
  warnings: string[];
}

interface StatementSource extends CatalogRow {
  fullText: string;
}

interface AdrTarget {
  path: string;
  auto: boolean;
}

const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  "coverage",
  "build",
  "out",
  ".venv",
  "venv",
  "__pycache__",
  ".tox",
]);
const ADR_DIRS = new Set(["adr", "adrs", "decisions"]);
const TEST_FILE = /\.(test|spec)\.(js|mjs|cjs|ts|tsx|jsx|py)$/;
const PYTHON_TEST = /^(test_[A-Za-z0-9_]+|[A-Za-z0-9_]+_test)\.py$/;
const CLAIM_ID = /^[A-Za-z0-9][A-Za-z0-9._:/-]*$/;
const SEVERITIES = new Set<Severity>(["blocker", "high", "medium", "low"]);
const STRENGTH_ORDER: DiscoveryStrength[] = [
  "declared",
  "suggested",
  "candidate",
  "coverage-gap",
  "gap",
];

export function discoverClaims(options: DiscoveryOptions): DiscoveryReport {
  const repoRoot = resolve(options.repoRoot);
  const runner = options.runner ?? detectRunner(repoRoot);
  const warnings: string[] = [];
  const candidates: DiscoveryCandidate[] = [];
  const claims: Claim[] = [];
  const usedIds = new Set<string>();
  const linkedTests = new Set<string>();
  const testText = new Map<string, string>();
  let mutants: MutantIndex = {
    repoRoot,
    addedBy: new Map(),
    changedBy: new Map(),
  };

  const catalogs = (options.catalog ?? []).map((path) =>
    requirePath(repoRoot, path, "Catalog not found"),
  );
  const adrTargets: AdrTarget[] = options.adr
    ? options.adr
        .map((path) => {
          const absolute = requirePath(repoRoot, path, "ADR path not found");
          return statSync(absolute).isDirectory()
            ? listMarkdown(absolute).map((p) => ({ path: p, auto: false }))
            : [{ path: absolute, auto: false }];
        })
        .flat()
    : discoverAdrTargets(repoRoot);

  const sources = new Map<string, StatementSource>();
  for (const path of catalogs) {
    const fullText = readFileSync(path, "utf8");
    for (const row of parseCatalog(fullText, path)) {
      addSource(sources, row, fullText, warnings);
    }
  }
  for (const target of adrTargets) {
    const raw = readFileSync(target.path, "utf8");
    // Docs contain ADR examples in fenced blocks; auto-scanned examples are not
    // declarations. Explicit --adr input is trusted as-is, like `claims import`.
    const fullText = target.auto ? stripFenced(raw) : raw;
    let blocks = 0;
    try {
      blocks = parseAdrBlocks(fullText, target.path).length;
      for (const row of parseAdrBlocks(fullText, target.path)) {
        addSource(sources, row, fullText, warnings);
      }
    } catch (error) {
      warnings.push(
        `${toPosix(relative(repoRoot, target.path))}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
    if (blocks === 0) {
      const title = firstHeading(fullText);
      if (title) {
        candidates.push({
          id: provisionalId("ADR", basename(target.path), usedIds),
          strength: "candidate",
          statement: title,
          statement_source: toPosix(relative(repoRoot, target.path)),
          hint: "add a <!-- vouch:claim id=... --> block to declare this decision as a claim",
        });
      }
    }
  }

  const testRoots = options.tests?.map((path) =>
    requirePath(repoRoot, path, "Tests path not found"),
  ) ?? [repoRoot];
  const testFiles = new Set<string>();
  for (const root of testRoots) {
    for (const file of listTestFiles(root)) testFiles.add(file);
  }
  const sortedTests = [...testFiles].sort((a, b) => a.localeCompare(b));
  mutants = buildMutantIndex(
    repoRoot,
    sortedTests.map((test) => toPosix(relative(repoRoot, test))),
  );
  const annotationList = scanAnnotations(
    options.tests ?? ["."],
    repoRoot,
  ).filter((annotation) => testFiles.has(annotation.file));
  const annotationsById = new Map<string, VouchAnnotation>();
  for (const annotation of annotationList) {
    if (!annotationsById.has(annotation.claim)) {
      annotationsById.set(annotation.claim, annotation);
    } else {
      warnings.push(`duplicate @vouch annotation for ${annotation.claim}`);
    }
  }

  for (const source of [...sources.values()].sort((a, b) =>
    a.id.localeCompare(b.id),
  )) {
    const annotation = annotationsById.get(source.id);
    if (annotation && testFiles.has(annotation.file)) {
      const declared = compileClaim(source, annotation, repoRoot, runner);
      const test = toPosix(relative(repoRoot, annotation.file));
      claims.push(applyCalibration(declared, test, mutants));
      usedIds.add(declared.id);
      linkedTests.add(annotation.file);
      candidates.push(
        candidateFor(declared, "declared", {
          test,
          match: "annotation",
          statement_source: toPosix(relative(repoRoot, source.catalogPath)),
        }),
      );
      continue;
    }

    const matches = sortedTests.filter(
      (test) =>
        mentionsId(readTest(test, testText), source.id) ||
        mentionsTest(source, test, repoRoot),
    );
    if (matches.length === 0) {
      candidates.push({
        id: source.id,
        strength: "coverage-gap",
        statement: source.description,
        statement_source: toPosix(relative(repoRoot, source.catalogPath)),
        severity: source.severity as Severity,
        hint: "no test found: add a @vouch claim=<id> annotation or name a test in the statement source",
      });
      continue;
    }

    const test = matches[0] as string;
    const match = mentionsId(readTest(test, testText), source.id)
      ? "id-mention"
      : "path-mention";
    const suggested = compileClaim(
      source,
      { file: test, claim: source.id },
      repoRoot,
      runner,
    );
    suggested.owner = "agent";
    suggested.tags = [...(suggested.tags ?? []), "suggested", match];
    const testPath = toPosix(relative(repoRoot, test));
    claims.push(applyCalibration(suggested, testPath, mutants));
    usedIds.add(suggested.id);
    linkedTests.add(test);
    candidates.push(
      candidateFor(suggested, "suggested", {
        test: testPath,
        match,
        statement_source: toPosix(relative(repoRoot, source.catalogPath)),
      }),
    );
  }

  for (const test of sortedTests) {
    if (linkedTests.has(test)) continue;
    const testPath = toPosix(relative(repoRoot, test));
    const annotation = annotationList.find((item) => item.file === test);
    if (annotation) {
      const statement = annotation.statement;
      if (!CLAIM_ID.test(annotation.claim)) {
        candidates.push({
          id: truncate(annotation.claim, 40),
          strength: "gap",
          test: testPath,
          hint: "annotation has an invalid claim id; use a stable slug before enabling",
        });
      } else if (statement && statement.length >= 10) {
        const severity = validSeverity(annotation.severity ?? "") ?? "low";
        const draft: Claim = {
          id: usedIds.has(annotation.claim)
            ? provisionalId("TEST", annotation.claim, usedIds)
            : annotation.claim,
          statement,
          severity,
          owner: "agent",
          always_run: false,
          check: buildCommand(annotation, runner, repoRoot),
          timeout_seconds: 180,
          source: {
            kind: "test",
            path: testPath,
            ...(annotation.test ? { locator: annotation.test } : {}),
            hash: `sha256:${sha256File(test)}`,
          },
          artifacts: [],
          tags: ["suggested", "annotation-statement"],
        };
        usedIds.add(draft.id);
        claims.push(applyCalibration(draft, testPath, mutants));
        candidates.push(
          candidateFor(draft, "gap", {
            test: testPath,
            match: "annotation",
            hint: "no statement source: add an ADR block/catalog row or confirm the annotation statement",
          }),
        );
      } else {
        candidates.push({
          id: annotation.claim,
          strength: "gap",
          test: testPath,
          hint: "annotation has no statement: add statement= or a catalog/ADR row before enabling",
        });
      }
      continue;
    }

    const names = testNames(readTest(test, testText), basename(test));
    const statement =
      names.length > 0
        ? `Tests in ${testPath} pass: ${names.slice(0, 3).join("; ")}.`
        : `All tests in ${testPath} pass.`;
    const id = provisionalId("TEST", testPath, usedIds);
    candidates.push({
      id,
      strength: "gap",
      statement,
      test: testPath,
      hint: "statement built from test names; rewrite it as an invariant before enabling",
    });
    if (options.includeGaps) {
      const draft: Claim = {
        id,
        statement,
        severity: "low",
        owner: "agent",
        always_run: false,
        check: buildCommand({ file: test, claim: id }, runner, repoRoot),
        timeout_seconds: 180,
        source: {
          kind: "test",
          path: testPath,
          hash: `sha256:${sha256File(test)}`,
        },
        artifacts: [],
        tags: ["suggested", "test-only"],
      };
      claims.push(applyCalibration(draft, testPath, mutants));
    }
  }

  candidates.sort((a, b) => {
    const byStrength =
      STRENGTH_ORDER.indexOf(a.strength) - STRENGTH_ORDER.indexOf(b.strength);
    return byStrength !== 0 ? byStrength : a.id.localeCompare(b.id);
  });

  const report: DiscoveryReport = {
    version: 1,
    scanned: {
      test_files: sortedTests.length,
      adr_documents: adrTargets.length,
      statement_sources: sources.size,
      annotations: annotationList.length,
    },
    candidates,
    claims,
    warnings,
  };
  // An empty draft is legitimate: candidates can be report-only. Validate the
  // draft only when discovery produced claims.
  if (claims.length > 0) {
    const parsed = ClaimsFileSchema.safeParse({ version: 1, claims });
    if (!parsed.success) {
      throw new VouchError(
        "Discovery produced an invalid claim draft.",
        2,
        formatSchemaIssues(parsed.error),
      );
    }
  }
  return report;
}

function requirePath(repoRoot: string, path: string, label: string): string {
  const absolute = resolve(repoRoot, path);
  if (!existsSync(absolute)) {
    throw new VouchError(`${label}: ${path}`, 2);
  }
  return absolute;
}

function addSource(
  sources: Map<string, StatementSource>,
  row: CatalogRow,
  fullText: string,
  warnings: string[],
): void {
  if (!CLAIM_ID.test(row.id)) {
    warnings.push(`skipped catalog row with invalid id: ${row.id}`);
    return;
  }
  if (sources.has(row.id)) {
    warnings.push(`duplicate statement source ${row.id}; keeping the first`);
    return;
  }
  const severity = validSeverity(row.severity) ?? "high";
  if (!validSeverity(row.severity)) {
    warnings.push(`${row.id}: invalid severity ${row.severity}; using high`);
  }
  sources.set(row.id, { ...row, severity, fullText });
}

function validSeverity(value: string): Severity | undefined {
  const severity = value.toLowerCase() as Severity;
  return SEVERITIES.has(severity) ? severity : undefined;
}

function candidateFor(
  claim: Claim,
  strength: DiscoveryStrength,
  extra: Partial<DiscoveryCandidate>,
): DiscoveryCandidate {
  return {
    id: claim.id,
    strength,
    statement: claim.statement,
    severity: claim.severity,
    check: claim.check,
    calibration: claim.calibration
      ? "suggested mutant case (review before running)"
      : undefined,
    ...extra,
  };
}

function discoverAdrTargets(repoRoot: string): AdrTarget[] {
  const targets: AdrTarget[] = [];
  for (const file of walkAll(repoRoot)) {
    if (!file.endsWith(".md")) continue;
    const rel = toPosix(relative(repoRoot, file));
    const parts = rel.split("/");
    if (parts.some((part) => ADR_DIRS.has(part.toLowerCase()))) {
      targets.push({ path: file, auto: true });
    }
  }
  return targets;
}

function listMarkdown(dir: string): string[] {
  return walkAll(dir).filter((file) => file.endsWith(".md"));
}

function walkAll(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name),
  )) {
    if (SKIP_DIRS.has(entry.name) || entry.name.startsWith(".")) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walkAll(path));
    else if (entry.isFile()) files.push(path);
  }
  return files;
}

function stripFenced(text: string): string {
  const kept: string[] = [];
  let fenced = false;
  for (const line of text.split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) {
      fenced = !fenced;
      continue;
    }
    if (!fenced) kept.push(line);
  }
  return kept.join("\n");
}

function firstHeading(text: string): string | undefined {
  const match = /^#\s+(.+)$/m.exec(text);
  const title = match?.[1]?.trim();
  return title && title.length >= 10 ? title : undefined;
}

function readTest(path: string, cache: Map<string, string>): string {
  let text = cache.get(path);
  if (text === undefined) {
    text = readFileSync(path, "utf8");
    cache.set(path, text);
  }
  return text;
}

function mentionsId(text: string, id: string): boolean {
  const withoutAnnotations = text
    .split("\n")
    .filter((line) => !line.includes("@vouch "))
    .join("\n");
  const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\b${escaped}\\b`).test(withoutAnnotations);
}

function mentionsTest(
  source: StatementSource,
  test: string,
  repoRoot: string,
): boolean {
  const path = toPosix(relative(repoRoot, test));
  const file = basename(test);
  const text = `${source.description} ${source.expected ?? ""} ${source.fullText}`;
  return (
    (path.length > 8 && text.includes(path)) ||
    (file.length > 12 && text.includes(file))
  );
}

function testNames(text: string, file: string): string[] {
  const names: string[] = [];
  const js =
    /\b(?:it|test)(?:\.(?:skip|only|todo|concurrent|fails))?(?:\.\([^)]*\))?\s*\(\s*(['"`])((?:\\.|(?!\1)[^\\])+)\1/g;
  for (const match of text.matchAll(js)) {
    const name = match[2]?.trim();
    if (name) names.push(name);
  }
  if (names.length === 0 && PYTHON_TEST.test(file)) {
    for (const match of text.matchAll(/^def\s+(test_[A-Za-z0-9_]+)\s*\(/gm)) {
      names.push(
        (match[1] as string)
          .replace(/^test_/, "")
          .replace(/_/g, " ")
          .trim(),
      );
    }
  }
  return [...new Set(names)].filter((name) => name.length > 0);
}

function provisionalId(
  prefix: string,
  source: string,
  used: Set<string>,
): string {
  const slug = source
    .split("/")
    .filter(
      (part) =>
        part &&
        !["tests", "test", "__tests__", "spec", "specs", "src", "e2e"].includes(
          part,
        ),
    )
    .join("-")
    .replace(/\.(test|spec)\.[A-Za-z0-9]+$/i, "")
    .replace(/\.md$/i, "")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toUpperCase();
  const base = `${prefix}-${slug || "FILE"}`;
  let id = base;
  let suffix = 2;
  while (used.has(id)) {
    id = `${base}-${suffix}`;
    suffix += 1;
  }
  used.add(id);
  return id;
}

interface MutantIndex {
  repoRoot: string;
  addedBy: Map<string, string>;
  changedBy: Map<string, string[]>;
}

const LOG_PATHS = [
  "log",
  "--diff-filter=A",
  "--no-renames",
  "--format=%x00%H",
  "--name-only",
  "--",
];

// Two git calls for the whole repo, not one per test file: a 417-test repo
// previously spawned thousands of processes and took ~70s.
function buildMutantIndex(repoRoot: string, tests: string[]): MutantIndex {
  const index: MutantIndex = {
    repoRoot,
    addedBy: new Map(),
    changedBy: new Map(),
  };
  if (tests.length === 0) return index;
  // git log is newest-first; overwriting leaves the oldest adding commit.
  parsePaths(git(repoRoot, [...LOG_PATHS, ...tests]), (c, p) =>
    index.addedBy.set(p, c),
  );
  const commits = [...new Set(index.addedBy.values())];
  if (commits.length > 0) {
    parsePaths(
      git(repoRoot, [
        "log",
        "--no-walk",
        "--no-renames",
        "--format=%x00%H",
        "--name-only",
        ...commits,
      ]),
      (c, p) => index.changedBy.set(c, [...(index.changedBy.get(c) ?? []), p]),
    );
  }
  return index;
}

function parsePaths(
  output: string,
  visit: (commit: string, path: string) => void,
): void {
  let commit = "";
  for (const line of output.split("\n")) {
    if (line[0] === "\u0000") commit = line.slice(1).trim();
    else if (commit && line.trim()) visit(commit, toPosix(line.trim()));
  }
}

function applyCalibration(
  claim: Claim,
  test: string,
  index: MutantIndex,
): Claim {
  const mutant = suggestRevert(index, test);
  if (!mutant) return claim;
  const calibration: Calibration = {
    cases: [{ name: "pre-fix-revert", mutant }],
    runs: 1,
  };
  return { ...claim, calibration };
}

function suggestRevert(
  index: MutantIndex,
  test: string,
): { revert: string; paths: string[] } | undefined {
  const commit = index.addedBy.get(test);
  if (!commit) return undefined;
  const changed = [...new Set(index.changedBy.get(commit) ?? [])].filter(
    (path) =>
      path !== test &&
      !TEST_FILE.test(path) &&
      !path.endsWith(".md") &&
      !/(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|poetry\.lock|uv\.lock)$/.test(
        path,
      ) &&
      existsSync(join(index.repoRoot, path)),
  );
  if (changed.length === 0 || changed.length > 5) return undefined;
  return { revert: commit, paths: changed };
}

function git(repoRoot: string, args: string[]): string {
  const result = spawnSync("git", args, {
    cwd: repoRoot,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
  });
  return result.status === 0 ? (result.stdout ?? "").trim() : "";
}

function truncate(value: string, width: number): string {
  const flat = value.replace(/\s+/g, " ").trim();
  return flat.length > width ? `${flat.slice(0, width - 1)}…` : flat;
}

export function renderDiscoveryReport(report: DiscoveryReport): string {
  const s = report.scanned;
  const lines = [
    "# Claim discovery",
    "",
    `Scanned ${s.test_files} test(s), ${s.adr_documents} ADR(s), ${s.statement_sources} statement source(s), ${s.annotations} annotation(s).`,
    `Draft: ${report.claims.length} claim(s). Nothing was enabled; review each statement before copying it into .vouch/claims.yaml.`,
    "",
  ];
  if (report.candidates.length === 0) lines.push("No candidates found.");
  else {
    lines.push("ID  STRENGTH  SEVERITY  STATEMENT / HINT");
    for (const c of report.candidates) {
      lines.push(
        `${c.id.padEnd(24)} ${c.strength.padEnd(12)} ${(c.severity ?? "—").padEnd(8)} ${truncate(c.statement ?? c.hint ?? c.test ?? "", 88)}`,
      );
    }
  }
  if (report.warnings.length > 0) {
    lines.push("", "Warnings", ...report.warnings.map((w) => `  - ${w}`));
  }
  lines.push(
    "",
    "Next steps",
    "  1. Rewrite suggested statements as invariants a human owns.",
    "  2. Copy accepted claims into .vouch/claims.yaml in a human-reviewed change.",
    "  3. Review suggested mutants with `vouch run`; replace weak ones with fixtures.",
    "",
  );
  return lines.join("\n");
}

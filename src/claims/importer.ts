import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";
import type { Claim, ClaimSource, Severity } from "../schema/index.js";
import { VouchError } from "../core/errors.js";
import { sha256File } from "../core/hash.js";
import { stringifyYaml } from "../core/yaml.js";

export type Runner = "auto" | "jest" | "vitest" | "node-test" | "pytest";

export interface CatalogRow {
  id: string;
  area?: string;
  requirement?: string;
  severity: string;
  phase?: string;
  description: string;
  expected?: string;
  catalogPath: string;
  kind: "catalog" | "adr";
}

export interface VouchAnnotation {
  file: string;
  claim: string;
  severity?: string;
  statement?: string;
  test?: string;
  env?: string;
  check?: string;
  always?: string;
  timeout?: string;
}

export interface ImportOptions {
  catalogs?: string[];
  adrs?: string[];
  tests: string[];
  repoRoot: string;
  runner?: Runner;
}

export interface ImportResult {
  claims: Claim[];
  warnings: string[];
  annotations: VouchAnnotation[];
}

const HEADER_ALIASES: Record<string, string> = {
  id: "id",
  area: "area",
  área: "area",
  requisito: "requirement",
  requirement: "requirement",
  severidad: "severity",
  severity: "severity",
  fase: "phase",
  phase: "phase",
  descripcion: "description",
  descripción: "description",
  description: "description",
  esperado: "expected",
  expected: "expected",
};

export function importClaims(options: ImportOptions): ImportResult {
  if (
    options.runner &&
    !["auto", "jest", "vitest", "node-test", "pytest"].includes(options.runner)
  ) {
    throw new VouchError(`Unknown runner: ${options.runner}`);
  }

  const rows = new Map<string, CatalogRow>();
  const warnings: string[] = [];

  for (const catalogPath of options.catalogs ?? []) {
    const absolute = resolve(options.repoRoot, catalogPath);
    if (!existsSync(absolute)) {
      throw new VouchError(`Catalog not found: ${catalogPath}`);
    }
    const parsed = parseCatalog(readFileSync(absolute, "utf8"), absolute);
    for (const row of parsed) {
      if (rows.has(row.id)) {
        warnings.push(`duplicate catalog id ${row.id}; keeping the first`);
        continue;
      }
      rows.set(row.id, row);
    }
  }

  for (const adrPath of options.adrs ?? []) {
    const absolute = resolve(options.repoRoot, adrPath);
    if (!existsSync(absolute)) {
      throw new VouchError(`ADR path not found: ${adrPath}`);
    }
    const files = statSync(absolute).isDirectory()
      ? walkMarkdown(absolute)
      : [absolute];
    for (const file of files) {
      for (const row of parseAdrBlocks(readFileSync(file, "utf8"), file)) {
        if (rows.has(row.id)) {
          warnings.push(`duplicate catalog id ${row.id}; keeping the first`);
          continue;
        }
        rows.set(row.id, row);
      }
    }
  }

  if (rows.size === 0) {
    throw new VouchError(
      "No claim rows found in the supplied catalogs or ADRs.",
    );
  }

  const annotations = scanAnnotations(options.tests, options.repoRoot);
  if (annotations.length === 0) {
    throw new VouchError(
      "No @vouch annotations found. Add one above each test that should be a check.",
    );
  }

  const runner = options.runner ?? detectRunner(options.repoRoot);
  const claims: Claim[] = [];
  const seen = new Set<string>();

  for (const annotation of annotations) {
    const row = rows.get(annotation.claim);
    if (!row) {
      throw new VouchError(
        `Annotation for ${annotation.claim} has no row in the catalog.`,
      );
    }
    if (seen.has(annotation.claim)) {
      throw new VouchError(
        `Multiple @vouch annotations for ${annotation.claim}; use one check per claim.`,
      );
    }
    seen.add(annotation.claim);

    claims.push(compileClaim(row, annotation, options.repoRoot, runner));

    if (annotation.statement) {
      warnings.push(
        `${annotation.claim}: statement narrowed from the catalog; review the derived claim.`,
      );
    }
  }

  return { claims, warnings, annotations };
}

/** Compile one declared statement source plus one annotated test into a claim. */
export function compileClaim(
  row: CatalogRow,
  annotation: VouchAnnotation,
  repoRoot: string,
  runner: Runner,
): Claim {
  const statement = annotation.statement ?? row.description;
  if (statement.length < 10) {
    throw new VouchError(
      `${annotation.claim}: statement is too short to be falsifiable.`,
    );
  }

  const severity = (
    annotation.severity ?? row.severity
  ).toLowerCase() as Severity;
  if (!["blocker", "high", "medium", "low"].includes(severity)) {
    throw new VouchError(`${annotation.claim}: invalid severity ${severity}.`);
  }

  const timeout = annotation.timeout ? Number(annotation.timeout) : 180;
  if (!Number.isInteger(timeout) || timeout < 1) {
    throw new VouchError(
      `${annotation.claim}: timeout must be a positive integer.`,
    );
  }

  const tags = [
    row.area?.toLowerCase(),
    row.phase?.toLowerCase(),
    "imported",
  ].filter((tag): tag is string => Boolean(tag));
  if (annotation.statement) tags.push("derived");

  const source: ClaimSource = {
    kind: "test",
    path: toRepoPath(repoRoot, annotation.file),
    ...(annotation.test ? { locator: annotation.test } : {}),
    hash: `sha256:${sha256File(annotation.file)}`,
  };
  const statementSource: ClaimSource = {
    kind: row.kind,
    path: toRepoPath(repoRoot, row.catalogPath),
    locator: row.id,
    hash: `sha256:${sha256File(row.catalogPath)}`,
  };

  return {
    id: row.id,
    statement,
    severity,
    owner: "human",
    always_run: annotation.always === "true",
    check: annotation.check ?? buildCommand(annotation, runner, repoRoot),
    timeout_seconds: timeout,
    source,
    statement_source: statementSource,
    artifacts: [],
    tags,
  };
}

const DEFAULT_CLAIMS_HEADER = [
  "# Generated by `vouch claims import`.",
  "# Source: the Markdown check catalog plus @vouch test annotations.",
  "# Review this lock, commit it, and let Vouch gate it. Generated entries are overwritten; manual claims without a source are preserved.",
  "",
].join("\n");

export function renderClaims(
  claims: Claim[],
  header = DEFAULT_CLAIMS_HEADER,
): string {
  return header + stringifyYaml({ version: 1, claims });
}

export function parseCatalog(text: string, catalogPath: string): CatalogRow[] {
  const lines = text.split("\n");
  let header: string[] | null = null;
  const columns: Record<string, number> = {};
  const rows: CatalogRow[] = [];

  for (const line of lines) {
    if (!line.trim().startsWith("|")) continue;
    const cells = splitTableRow(line);
    if (cells.every((cell) => /^:?-{2,}:?$/.test(cell))) continue;

    if (!header) {
      const normalized = cells.map(
        (cell) => HEADER_ALIASES[cell.toLowerCase()],
      );
      if (normalized.includes("id") && normalized.includes("severity")) {
        header = cells;
        normalized.forEach((name, index) => {
          if (name) columns[name] = index;
        });
      }
      continue;
    }

    const id = cells[columns.id];
    if (!id) continue;

    const description =
      cells[columns.description] ?? cells[columns.requirement] ?? "";
    if (!description) continue;

    rows.push({
      id,
      area: cells[columns.area],
      requirement: cells[columns.requirement],
      severity: (cells[columns.severity] ?? "high").toLowerCase(),
      phase: cells[columns.phase],
      description,
      expected: cells[columns.expected],
      catalogPath,
      kind: "catalog",
    });
  }

  return rows;
}

export function parseAdrBlocks(text: string, adrPath: string): CatalogRow[] {
  const rows: CatalogRow[] = [];
  const pattern =
    /<!--\s*vouch:claim\s+([^>]*?)\s*-->\s*([\s\S]*?)\s*<!--\s*\/vouch:claim\s*-->/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    const fields = parseKeyValues(match[1]);
    if (!fields.id) continue;
    const description = match[2].replace(/\s+/g, " ").trim();
    if (!description) {
      throw new VouchError(`ADR claim ${fields.id} has no statement.`);
    }
    rows.push({
      id: fields.id,
      area: fields.area,
      severity: (fields.severity ?? "high").toLowerCase(),
      phase: fields.phase,
      description,
      catalogPath: adrPath,
      kind: "adr",
    });
  }
  return rows;
}

export function scanAnnotations(
  roots: string[],
  repoRoot: string,
): VouchAnnotation[] {
  const annotations: VouchAnnotation[] = [];
  for (const root of roots) {
    const absolute = resolve(repoRoot, root);
    if (!existsSync(absolute)) {
      throw new VouchError(`Tests path not found: ${root}`);
    }
    for (const file of walk(absolute)) {
      const text = readFileSync(file, "utf8");
      for (const line of text.split("\n")) {
        const parsed = parseAnnotationLine(line);
        if (parsed) annotations.push({ file, ...parsed });
      }
    }
  }
  return annotations;
}

export function parseAnnotationLine(
  line: string,
): Omit<VouchAnnotation, "file"> | null {
  const index = line.indexOf("@vouch ");
  if (index === -1) return null;
  const fields = parseKeyValues(line.slice(index + "@vouch ".length).trim());
  if (!fields.claim) return null;
  return fields as unknown as Omit<VouchAnnotation, "file">;
}

function parseKeyValues(body: string): Record<string, string> {
  const fields: Record<string, string> = {};
  const pattern = /([a-zA-Z][\w-]*)=(?:"([^"]*)"|(\S+))/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(body)) !== null) {
    fields[match[1]] = match[2] ?? match[3];
  }
  return fields;
}

export function buildCommand(
  annotation: VouchAnnotation,
  runner: Runner,
  repoRoot: string,
): string {
  if (annotation.check) return annotation.check;
  const relativeFile = toRepoPath(repoRoot, annotation.file);
  const quotedFile = shellQuote(relativeFile);
  const test = annotation.test
    ? ` ${runner === "pytest" ? "-k" : runner === "node-test" ? "--test-name-pattern" : "-t"} ${shellQuote(annotation.test)}`
    : "";
  const testName = annotation.test
    ? ` --name ${shellQuote(annotation.test)}`
    : "";
  const env = annotation.env ? `${annotation.env} ` : "";
  const ext = extname(annotation.file);

  if (runner === "pytest" || ext === ".py") {
    return `${env}pytest ${quotedFile}${test}`;
  }
  if (runner === "vitest") {
    return `${env}npx vitest run ${quotedFile}${test}`;
  }
  if (runner === "node-test" || ext === ".mjs" || ext === ".cjs") {
    return `${env}node --test ${quotedFile}${test}`;
  }
  return `${env}vouch test --runner jest --file ${quotedFile}${testName} --min-tests 1`;
}

export function detectRunner(repoRoot: string): Runner {
  const packagePath = join(repoRoot, "package.json");
  if (existsSync(packagePath)) {
    try {
      const pkg = JSON.parse(readFileSync(packagePath, "utf8")) as {
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      };
      const deps = { ...pkg.dependencies, ...pkg.devDependencies };
      if (deps.vitest) return "vitest";
      if (deps.jest) return "jest";
    } catch {
      // Fall through to node:test.
    }
  }
  if (
    existsSync(join(repoRoot, "pyproject.toml")) ||
    existsSync(join(repoRoot, "pytest.ini"))
  ) {
    return "pytest";
  }
  return "node-test";
}

export function listTestFiles(dir: string): string[] {
  return walk(dir);
}

function walk(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir).sort()) {
    if (
      entry === "node_modules" ||
      entry === ".git" ||
      entry === "dist" ||
      entry === "coverage"
    ) {
      continue;
    }
    const path = join(dir, entry);
    const stat = statSync(path);
    if (stat.isDirectory()) {
      files.push(...walk(path));
    } else if (/\.(test|spec)\.(js|mjs|cjs|ts|tsx|jsx|py)$/.test(entry)) {
      files.push(path);
    }
  }
  return files;
}

function walkMarkdown(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir).sort()) {
    if (
      entry === "node_modules" ||
      entry === ".git" ||
      entry === "dist" ||
      entry === "coverage"
    ) {
      continue;
    }
    const path = join(dir, entry);
    const stat = statSync(path);
    if (stat.isDirectory()) files.push(...walkMarkdown(path));
    else if (entry.endsWith(".md")) files.push(path);
  }
  return files;
}

function splitTableRow(line: string): string[] {
  const cells: string[] = [];
  let cell = "";
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  for (let index = 0; index < trimmed.length; index += 1) {
    const char = trimmed[index];
    if (char === "\\" && trimmed[index + 1] === "|") {
      cell += "|";
      index += 1;
    } else if (char === "|") {
      cells.push(cell.trim().replace(/`/g, ""));
      cell = "";
    } else {
      cell += char;
    }
  }
  cells.push(cell.trim().replace(/`/g, ""));
  return cells;
}

function toRepoPath(repoRoot: string, path: string): string {
  return relative(repoRoot, path).split("\\").join("/");
}

function shellQuote(value: string): string {
  if (/^[A-Za-z0-9_./:@%+=,-]+$/.test(value)) return value;
  return `'${value.replace(/'/g, "'\\''")}'`;
}

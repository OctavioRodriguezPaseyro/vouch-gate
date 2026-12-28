import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import pc from "../core/colors.js";
import { importClaims, renderClaims, type Runner } from "../claims/importer.js";
import { discoverClaims, renderDiscoveryReport } from "../claims/discover.js";
import { checkClaimSources } from "../core/sources.js";
import { loadBaseConfig, loadConfig } from "../core/config.js";
import { diagnoseClaims, type DoctorReport } from "../core/claim-doctor.js";
import {
  computeClaimSubject,
  createApprovalTag,
  deleteApprovalTag,
  evaluateClaimApprovals,
} from "../core/approvals.js";
import { sha256File } from "../core/hash.js";
import {
  buildClaimGraph,
  renderClaimGraphDot,
  type ClaimGraph,
} from "../core/claim-graph.js";
import { VouchError } from "../core/errors.js";
import { getRepoRoot } from "../core/git.js";
import { displayPath, resolveVouchDir, toPosix } from "../core/paths.js";
import {
  ClaimsFileSchema,
  type Claim,
  type ClaimSource,
  type ClaimsFile,
} from "../schema/index.js";
import { parseYamlText } from "../core/yaml.js";

export interface ClaimsOptions {
  cwd?: string;
  vouchDir?: string;
  repo?: string;
  catalog?: string[];
  adr?: string[];
  tests?: string[];
  out?: string;
  runner?: Runner;
  selected?: boolean;
  task?: string;
  claim?: string;
  write?: boolean;
}

export interface ClaimsDoctorOptions {
  cwd?: string;
  vouchDir?: string;
  repo?: string;
  json?: boolean;
  strict?: boolean;
}

export interface ClaimsDiscoverOptions {
  cwd?: string;
  repo?: string;
  catalog?: string[];
  adr?: string[];
  tests?: string[];
  out?: string;
  runner?: Runner;
  json?: boolean;
  includeGaps?: boolean;
}

export interface ClaimsApproveOptions {
  cwd?: string;
  vouchDir?: string;
  repo?: string;
  claim?: string;
  approver?: string;
  sign?: boolean;
}

export interface ClaimsGraphOptions {
  cwd?: string;
  vouchDir?: string;
  repo?: string;
  json?: boolean;
  dot?: boolean;
  markdown?: boolean;
}

export function claimsImportCommand(options: ClaimsOptions): number {
  const { repoRoot, vouchDir } = resolveRoot(options);
  const catalogs = options.catalog ?? [];
  const adrs = options.adr ?? [];
  const tests = options.tests ?? [];

  if ((catalogs.length === 0 && adrs.length === 0) || tests.length === 0) {
    throw new VouchError(
      "claims import requires --catalog or --adr, plus --tests.",
    );
  }

  const result = importClaims({
    catalogs,
    adrs,
    tests,
    repoRoot,
    runner: options.runner,
  });
  const outPath = options.out
    ? isAbsolute(options.out)
      ? options.out
      : resolve(repoRoot, options.out)
    : join(vouchDir, "claims.yaml");

  let manual: Claim[] = [];
  if (existsSync(outPath)) {
    try {
      const existing = parseYamlText(
        readFileSync(outPath, "utf8"),
        ClaimsFileSchema,
        outPath,
      );
      manual = existing.claims.filter(
        (claim) =>
          !claim.source &&
          !claim.statement_source &&
          !result.claims.some((generated) => generated.id === claim.id),
      );
    } catch {
      console.log(
        pc.yellow(
          "Existing claims lock is invalid; regenerating without preserving manual claims.",
        ),
      );
    }
  }

  writeFileSync(outPath, renderClaims([...result.claims, ...manual]));
  console.log(
    pc.green(
      `Wrote ${result.claims.length} generated claims to ${outPath}` +
        (manual.length > 0 ? ` (preserved ${manual.length} manual)` : ""),
    ),
  );
  for (const warning of result.warnings) {
    console.log(pc.yellow(`  warning: ${warning}`));
  }
  console.log(
    pc.dim(
      "Review the lock, then run `vouch validate` and `vouch gate`. Source files are hashed; a later edit makes the claim stale.",
    ),
  );
  console.log(
    pc.dim(
      "New claims are not selected automatically; update .vouch/change.yaml if needed.",
    ),
  );
  return 0;
}

export function claimsCheckCommand(options: ClaimsOptions): number {
  const { repoRoot, vouchDir } = resolveRoot(options);
  const outPath = options.out
    ? isAbsolute(options.out)
      ? options.out
      : resolve(repoRoot, options.out)
    : join(vouchDir, "claims.yaml");

  if (!existsSync(outPath)) {
    throw new VouchError(
      `Claims lock not found: ${outPath}. Run \`vouch claims import\` first.`,
    );
  }

  const claimsFile = parseYamlText(
    readFileSync(outPath, "utf8"),
    ClaimsFileSchema,
    outPath,
  );

  let selectedIds: Set<string> | null = null;
  if (options.selected) {
    const config = loadConfig({
      cwd: options.repo ?? options.cwd,
      vouchDir: options.vouchDir,
      task: options.task,
    });
    selectedIds = new Set([
      ...config.changeFile.claims,
      ...config.claimsFile.claims
        .filter((claim) => claim.always_run)
        .map((claim) => claim.id),
    ]);
  }
  const checkedClaims = selectedIds
    ? claimsFile.claims.filter((claim) => selectedIds!.has(claim.id))
    : claimsFile.claims;

  const issues = checkClaimSources(checkedClaims, repoRoot);

  if (
    (options.catalog?.length || options.adr?.length) &&
    options.tests?.length
  ) {
    const current = importClaims({
      catalogs: options.catalog,
      adrs: options.adr,
      tests: options.tests,
      repoRoot,
      runner: options.runner,
    });
    issues.push(
      ...compareLock(
        { ...claimsFile, claims: checkedClaims },
        current.claims.filter((claim) =>
          selectedIds
            ? selectedIds.has(claim.id)
            : checkedClaims.some((checked) => checked.id === claim.id),
        ),
      ),
    );
  }

  if (issues.length > 0) {
    console.error(pc.red("Claims lock is stale:"));
    for (const issue of issues) {
      console.error(pc.red(`  - ${issue.message}`));
    }
    return 1;
  }

  console.log(
    pc.green(`Claims lock is current (${claimsFile.claims.length} claims).`),
  );
  return 0;
}

/**
 * Read-only discovery. `--out` writes a separate draft; it never touches the
 * active lock, the change file, or any other trust-base file.
 */
export async function claimsDiscoverCommand(
  options: ClaimsDiscoverOptions = {},
): Promise<number> {
  const cwd = resolve(options.cwd ?? process.cwd());
  let repoRoot = cwd;
  if (options.repo) {
    repoRoot = resolve(cwd, options.repo);
  } else {
    try {
      // Match the other claims commands when a scaffold exists.
      repoRoot = resolveVouchDir({ cwd }).repoRoot;
    } catch {
      try {
        // A first-run repository may have no .vouch scaffold yet.
        repoRoot = await getRepoRoot(cwd);
      } catch {
        repoRoot = cwd;
      }
    }
  }

  const report = discoverClaims({
    repoRoot,
    ...(options.catalog ? { catalog: options.catalog } : {}),
    ...(options.adr ? { adr: options.adr } : {}),
    ...(options.tests ? { tests: options.tests } : {}),
    ...(options.runner ? { runner: options.runner } : {}),
    includeGaps: options.includeGaps === true,
  });

  if (options.out) {
    const out = resolve(repoRoot, options.out);
    const rel = toPosix(relative(repoRoot, out));
    if (rel === ".vouch" || rel.startsWith(".vouch/")) {
      throw new VouchError(
        "A discovery draft must stay outside the trust base; choose a path outside .vouch/.",
        2,
      );
    }
    if (report.claims.length === 0) {
      throw new VouchError(
        "No claim candidates were drafted. Review the report before writing a draft.",
        2,
      );
    }
    if (existsSync(out)) {
      throw new VouchError(
        `Discovery draft already exists: ${displayPath(repoRoot, out)}. Remove it before regenerating.`,
        2,
      );
    }
    const header = [
      "# DRAFT from `vouch claims discover` — not the active claim lock.",
      "# Review every statement. Inferred claims are owner: agent and are not enabled.",
      "# Copy accepted claims into .vouch/claims.yaml in a human-reviewed change.",
      "",
    ].join("\n");
    writeFileSync(out, renderClaims(report.claims, header));
  }

  if (options.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(renderDiscoveryReport(report));
  }
  if (options.out) {
    console.log(
      `Draft written to ${displayPath(repoRoot, resolve(repoRoot, options.out))}`,
    );
  }
  return 0;
}

export function claimsRehashCommand(options: ClaimsOptions = {}): number {
  const { repoRoot, vouchDir } = resolveRoot(options);
  const claimId = options.claim;
  if (!claimId) {
    throw new VouchError("claims rehash requires --claim <id>.");
  }
  const outPath = options.out
    ? isAbsolute(options.out)
      ? options.out
      : resolve(repoRoot, options.out)
    : join(vouchDir, "claims.yaml");
  if (!existsSync(outPath)) {
    throw new VouchError(
      `Claims lock not found: ${outPath}. Run \`vouch claims import\` first.`,
    );
  }
  const claimsFile = parseYamlText(
    readFileSync(outPath, "utf8"),
    ClaimsFileSchema,
    outPath,
  );
  const claim = claimsFile.claims.find((entry) => entry.id === claimId);
  if (!claim) {
    throw new VouchError(`Unknown claim: ${claimId}`);
  }

  const changes = new Map<string, { oldHash?: string; newHash: string }>();
  const rehash = (source: ClaimSource | undefined) => {
    if (!source) return;
    const path = isAbsolute(source.path)
      ? source.path
      : resolve(repoRoot, source.path);
    if (!existsSync(path)) {
      throw new VouchError(`Claim source is missing: ${source.path}`);
    }
    const newHash = `sha256:${sha256File(path)}`;
    const existing = changes.get(source.path);
    if (existing && existing.newHash !== newHash) {
      throw new VouchError(
        `Conflicting source hashes for ${source.path}; fix the claim before rehashing.`,
      );
    }
    changes.set(source.path, { oldHash: source.hash, newHash });
    source.hash = newHash;
  };

  for (const source of claim.sources ?? []) rehash(source);
  rehash(claim.source);
  rehash(claim.statement_source);

  if (changes.size === 0) {
    throw new VouchError(`Claim ${claimId} has no sources to rehash.`);
  }

  console.log(pc.bold(`Rehash ${claimId}`));
  let changed = 0;
  for (const [path, entry] of changes) {
    const before = entry.oldHash ?? "(missing)";
    const status = entry.oldHash === entry.newHash ? "unchanged" : "changed";
    if (status === "changed") changed += 1;
    console.log(`  ${status}: ${path}`);
    console.log(`    ${before} -> ${entry.newHash}`);
    const diffPath = relative(repoRoot, path).split("\\").join("/");
    const diff = spawnSync("git", ["diff", "--no-color", "--", diffPath], {
      cwd: repoRoot,
      encoding: "utf8",
    });
    if (diff.status === 0 && diff.stdout.trim() !== "") {
      console.log(
        diff.stdout
          .trimEnd()
          .split("\n")
          .map((line) => `    ${line}`)
          .join("\n"),
      );
    } else if (status === "changed") {
      console.log("    no working-tree diff; hash refresh only");
    }
  }

  if (changed === 0) {
    console.log(pc.green("No source hashes changed."));
    return 0;
  }
  if (!options.write) {
    console.log(
      pc.yellow(
        "Dry run. Pass --write to update claims.yaml after reviewing the source diff.",
      ),
    );
    return 0;
  }

  const updated = rewriteSourceHashes(
    readFileSync(outPath, "utf8"),
    claimId,
    changes,
  );
  const reparsed = parseYamlText(updated, ClaimsFileSchema, outPath);
  const reparsedClaim = reparsed.claims.find((entry) => entry.id === claimId);
  for (const source of [
    ...(reparsedClaim?.sources ?? []),
    reparsedClaim?.source,
    reparsedClaim?.statement_source,
  ]) {
    if (!source) continue;
    const expected = changes.get(source.path);
    if (expected && source.hash !== expected.newHash) {
      throw new VouchError(
        `Could not rewrite the hash for ${source.path}; the claims file layout is not supported.`,
      );
    }
  }
  writeFileSync(outPath, updated);
  console.log(pc.green(`Updated ${outPath}.`));
  console.log(pc.dim("Run `vouch validate` and review the lock diff."));
  return 0;
}

function rewriteSourceHashes(
  text: string,
  claimId: string,
  changes: Map<string, { oldHash?: string; newHash: string }>,
): string {
  const lines = text.split("\n");
  const claimStart = lines.findIndex((line) => {
    const match = /^(\s*)-\s+id:\s*(.+?)\s*$/.exec(line);
    return match !== null && unquoteYamlValue(match[2] as string) === claimId;
  });
  if (claimStart < 0) {
    throw new VouchError(
      `Could not locate claim ${claimId} in the claims file.`,
    );
  }

  const claimIndent = leadingSpaces(lines[claimStart] as string);
  let claimEnd = lines.length;
  for (let index = claimStart + 1; index < lines.length; index += 1) {
    const line = lines[index] as string;
    const trimmed = line.trim();
    if (trimmed === "" || trimmed.startsWith("#")) continue;
    const indent = leadingSpaces(line);
    if (indent < claimIndent) {
      claimEnd = index;
      break;
    }
    if (indent === claimIndent && /^-\s+/.test(trimmed)) {
      claimEnd = index;
      break;
    }
  }

  for (let index = claimStart; index < claimEnd; index += 1) {
    const line = lines[index] as string;
    const match = /^(\s*)(-\s+)?path:\s*(.+?)\s*$/.exec(line);
    if (!match) continue;
    const path = unquoteYamlValue(match[3] as string);
    const change = changes.get(path);
    if (!change) continue;

    const pathIndent = (match[1] as string).length;
    const hashIndent = match[2] ? `${match[1]}  ` : (match[1] as string);
    let hashIndex = -1;
    for (let probe = index + 1; probe < claimEnd; probe += 1) {
      const candidate = lines[probe] as string;
      const candidateTrimmed = candidate.trim();
      if (candidateTrimmed === "" || candidateTrimmed.startsWith("#")) {
        continue;
      }
      const candidateIndent = leadingSpaces(candidate);
      if (candidateIndent < pathIndent) break;
      if (candidateIndent === pathIndent && /^-\s+/.test(candidateTrimmed)) {
        break;
      }
      if (/^\s*hash:\s*/.test(candidate)) {
        hashIndex = probe;
        break;
      }
    }

    if (hashIndex >= 0) {
      lines[hashIndex] = (lines[hashIndex] as string).replace(
        /^(\s*hash:\s*)[^\s#]+(.*)$/,
        `$1${change.newHash}$2`,
      );
    } else {
      lines.splice(index + 1, 0, `${hashIndent}hash: ${change.newHash}`);
      index += 1;
      claimEnd += 1;
    }
  }

  return lines.join("\n");
}

function leadingSpaces(value: string): number {
  let count = 0;
  while (value[count] === " ") count += 1;
  return count;
}

function unquoteYamlValue(value: string): string {
  const trimmed = value.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

export async function claimsApproveCommand(
  options: ClaimsApproveOptions = {},
): Promise<number> {
  const { repoRoot } = resolveRoot({
    cwd: options.cwd,
    vouchDir: options.vouchDir,
    repo: options.repo,
  });
  const config = loadBaseConfig({
    cwd: options.repo ?? options.cwd,
    vouchDir: options.vouchDir,
  });
  if (!options.claim) {
    throw new VouchError("claims approve requires --claim <id>.");
  }
  const claim = config.claimsFile.claims.find(
    (entry) => entry.id === options.claim,
  );
  if (!claim) {
    throw new VouchError(`Unknown claim: ${options.claim}`);
  }

  const status = spawnSync("git", ["status", "--porcelain"], {
    cwd: repoRoot,
    encoding: "utf8",
  });
  if (status.status !== 0) {
    throw new VouchError(
      `Could not inspect the worktree: ${status.stderr.trim()}`,
    );
  }
  if (status.stdout.trim().length > 0) {
    throw new VouchError(
      "claims approve requires a clean worktree; commit the claim, check, and policy before approving.",
    );
  }

  const name = spawnSync("git", ["config", "user.name"], {
    cwd: repoRoot,
    encoding: "utf8",
  }).stdout.trim();
  const email = spawnSync("git", ["config", "user.email"], {
    cwd: repoRoot,
    encoding: "utf8",
  }).stdout.trim();
  const approver =
    options.approver ?? (name && email ? `${name} <${email}>` : "");
  if (!approver) {
    throw new VouchError(
      "No approver identity. Set git user.name/user.email or pass --approver.",
    );
  }

  const sign = options.sign ?? !config.policy.approvals?.verify_command;
  const subject = computeClaimSubject(claim, config.policy, repoRoot);
  if (!subject.complete) {
    throw new VouchError(
      `Approval subject is incomplete: ${subject.gaps.join("; ")}. Declare sources[] or use a check command with a file path.`,
    );
  }
  if (sign) {
    if (!process.stdin.isTTY) {
      throw new VouchError(
        "Local signing requires an interactive terminal. Use an external approvals.verify_command in CI, or run the command as the human owner.",
      );
    }
    const readline = createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    const answer = await readline.question(
      `Type "approve ${claim.id}" to sign this claim with the local git key: `,
    );
    readline.close();
    if (answer.trim() !== `approve ${claim.id}`) {
      throw new VouchError("Approval cancelled.");
    }
  }

  let created: ReturnType<typeof createApprovalTag>;
  try {
    created = createApprovalTag(repoRoot, claim, config.policy, {
      approver,
      sign,
    });
  } catch (error) {
    throw new VouchError(
      error instanceof Error ? error.message : String(error),
    );
  }
  const report = evaluateClaimApprovals([claim], config.policy, repoRoot);
  const approval = report.claims[0];
  if (approval?.status !== "approved") {
    deleteApprovalTag(repoRoot, created.tag);
    throw new VouchError(
      `The approval tag was created but did not verify: ${approval?.reason ?? "unknown error"}. The tag was removed.`,
    );
  }

  console.log(pc.green(`Approved ${claim.id}.`));
  console.log(`  repository: ${created.subject.repository_id}`);
  console.log(`  subject: ${created.subject.subject_hash}`);
  console.log(`  tag:     ${created.tag}`);
  console.log(`  approver: ${created.manifest.approver}`);
  console.log(`  signer:  ${approval.signer ?? "(external verifier)"}`);
  console.log("");
  console.log(pc.dim(`Push the tag: git push origin refs/tags/${created.tag}`));
  return 0;
}

export function claimsDoctorCommand(options: ClaimsDoctorOptions = {}): number {
  const { repoRoot } = resolveRoot(options);
  const config = loadBaseConfig({
    cwd: options.repo ?? options.cwd,
    vouchDir: options.vouchDir,
  });
  const approvalReport = evaluateClaimApprovals(
    config.claimsFile.claims,
    config.policy,
    repoRoot,
  );
  const approvals = new Map(
    approvalReport.claims.map((approval) => [approval.claim_id, approval]),
  );
  const report = diagnoseClaims(
    config.claimsFile.claims,
    repoRoot,
    approvals,
    (config.policy.require.claim_approval ?? "off") !== "off",
  );
  for (const issue of approvalReport.issues) {
    report.diagnostics.push({
      code: issue.code,
      severity: "warning",
      message: issue.message,
      ...(issue.claim_id ? { claim_id: issue.claim_id } : {}),
    });
  }
  report.counts.diagnostics += approvalReport.issues.length;

  if (options.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    printDoctor(report);
  }

  if (!options.strict) return 0;

  const hasFindings =
    report.counts.fresh !== report.counts.claims ||
    report.diagnostics.some((diagnostic) => diagnostic.severity !== "info");
  return hasFindings ? 1 : 0;
}

export function claimsGraphCommand(options: ClaimsGraphOptions = {}): number {
  const { repoRoot } = resolveRoot(options);
  const config = loadBaseConfig({
    cwd: options.repo ?? options.cwd,
    vouchDir: options.vouchDir,
  });
  const graph = buildClaimGraph(config.claimsFile.claims);

  if (options.json) {
    console.log(JSON.stringify(graph, null, 2));
  } else if (options.dot) {
    process.stdout.write(renderClaimGraphDot(graph));
  } else if (options.markdown) {
    console.log(renderClaimGraphMarkdown(graph));
  } else {
    printGraphSummary(graph);
  }

  return 0;
}

function printDoctor(report: DoctorReport): void {
  console.log(pc.bold("Claim doctor"));
  console.log(`  claims:       ${report.counts.claims}`);
  console.log(`  fresh:        ${report.counts.fresh}`);
  console.log(`  needs-review: ${report.counts.needs_review}`);
  console.log(`  unsupported:  ${report.counts.unsupported}`);
  console.log(`  superseded:   ${report.counts.superseded}`);
  console.log(`  pending:      ${report.counts.pending}`);
  console.log(`  diagnostics:  ${report.counts.diagnostics}`);

  const header = [
    "CLAIM".padEnd(28),
    "SOURCE".padEnd(13),
    "CALIBRATION".padEnd(12),
    "LIFECYCLE".padEnd(11),
    "APPROVAL".padEnd(10),
    "SUMMARY",
  ].join("  ");
  console.log(`\n${header}`);
  for (const claim of report.claims) {
    console.log(
      [
        claim.claim_id.padEnd(28),
        claim.source.padEnd(13),
        claim.calibration.padEnd(12),
        claim.lifecycle.padEnd(11),
        claim.approval.padEnd(10),
        claim.summary,
      ].join("  "),
    );
  }

  if (report.diagnostics.length > 0) {
    console.log("\nDiagnostics");
    for (const diagnostic of report.diagnostics) {
      const label =
        diagnostic.severity === "blocker"
          ? pc.red("BLOCKER")
          : diagnostic.severity === "warning"
            ? pc.yellow("WARN")
            : pc.dim("INFO");
      console.log(
        `  ${label} ${diagnostic.code}${diagnostic.claim_id ? ` [${diagnostic.claim_id}]` : ""}: ${diagnostic.message}`,
      );
    }
  }
}

function printGraphSummary(graph: ClaimGraph): void {
  const declared = graph.edges.filter((edge) => edge.declared).length;
  const derived = graph.edges.length - declared;
  console.log(pc.bold("Claim graph"));
  console.log(`  nodes:    ${graph.nodes.length}`);
  console.log(`  edges:    ${graph.edges.length}`);
  console.log(`  declared: ${declared}`);
  console.log(`  derived:  ${derived}`);
  console.log("\nRelations");
  for (const edge of graph.edges) {
    const marker = edge.declared ? "" : pc.dim(" (derived)");
    console.log(`  ${edge.from} --${edge.relation}--> ${edge.to}${marker}`);
  }
}

function renderClaimGraphMarkdown(graph: ClaimGraph): string {
  const lines = [
    "# Claim graph",
    "",
    "## Nodes",
    "",
    "| ID | Type | Label |",
    "|---|---|---|",
  ];
  for (const node of graph.nodes) {
    lines.push(`| \`${node.id}\` | ${node.type} | ${node.label} |`);
  }
  lines.push(
    "",
    "## Edges",
    "",
    "| From | Relation | To | Declared |",
    "|---|---|---|---|",
  );
  for (const edge of graph.edges) {
    lines.push(
      `| \`${edge.from}\` | ${edge.relation} | \`${edge.to}\` | ${edge.declared ? "yes" : "no"} |`,
    );
  }
  return `${lines.join("\n")}\n`;
}

function resolveRoot(options: ClaimsOptions): {
  repoRoot: string;
  vouchDir: string;
} {
  const cwd = options.repo ?? options.cwd ?? process.cwd();
  return resolveVouchDir({ cwd, vouchDir: options.vouchDir });
}

function compareLock(
  lock: ClaimsFile,
  current: ClaimsFile["claims"],
): ReturnType<typeof checkClaimSources> {
  const issues: ReturnType<typeof checkClaimSources> = [];
  const lockById = new Map(lock.claims.map((claim) => [claim.id, claim]));
  const currentById = new Map(current.map((claim) => [claim.id, claim]));

  for (const claim of current) {
    const previous = lockById.get(claim.id);
    if (!previous) {
      issues.push({
        code: "STALE_CLAIM_SOURCE",
        claim_id: claim.id,
        path: claim.source?.path ?? "",
        message: `${claim.id}: annotation exists but the lock does not; run vouch claims import`,
      });
      continue;
    }
    if (previous.check !== claim.check) {
      issues.push({
        code: "STALE_CLAIM_SOURCE",
        claim_id: claim.id,
        path: claim.source?.path ?? "",
        message: `${claim.id}: check command changed; run vouch claims import`,
      });
    }
    if (previous.statement !== claim.statement) {
      issues.push({
        code: "STALE_CLAIM_SOURCE",
        claim_id: claim.id,
        path: claim.source?.path ?? "",
        message: `${claim.id}: statement changed; run vouch claims import`,
      });
    }
  }

  for (const claim of lock.claims) {
    if (!claim.source && !claim.statement_source) continue;
    if (!currentById.has(claim.id)) {
      issues.push({
        code: "STALE_CLAIM_SOURCE",
        claim_id: claim.id,
        path: claim.source?.path ?? "",
        message: `${claim.id}: lock contains a claim with no current annotation`,
      });
    }
  }

  return issues;
}

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import pc from "picocolors";
import { importClaims, renderClaims, type Runner } from "../claims/importer.js";
import { checkClaimSources } from "../core/sources.js";
import { loadConfig } from "../core/config.js";
import { VouchError } from "../core/errors.js";
import { resolveVouchDir } from "../core/paths.js";
import {
  ClaimsFileSchema,
  type Claim,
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

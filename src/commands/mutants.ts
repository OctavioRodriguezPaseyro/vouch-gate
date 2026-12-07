import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import pc from "../core/colors.js";
import { calibrationCases } from "../core/calibration.js";
import { loadBaseConfig, type ConfigOptions } from "../core/config.js";
import { VouchError } from "../core/errors.js";
import { displayPath } from "../core/paths.js";

export interface MutantsRefreshOptions extends ConfigOptions {
  claim?: string;
  caseName?: string;
  write?: boolean;
  force?: boolean;
}

export function mutantsRefreshCommand(
  options: MutantsRefreshOptions = {},
): number {
  const config = loadBaseConfig({
    cwd: options.cwd,
    vouchDir: options.vouchDir,
  });
  const claims = options.claim
    ? config.claimsFile.claims.filter((claim) => claim.id === options.claim)
    : config.claimsFile.claims;
  if (options.claim && claims.length === 0) {
    throw new VouchError(`Unknown claim: ${options.claim}`);
  }

  let found = 0;
  let written = 0;
  for (const claim of claims) {
    if (!claim.calibration) continue;
    for (const item of calibrationCases(claim.calibration)) {
      if (!item.mutant || !("revert" in item.mutant)) continue;
      if (options.caseName && item.name !== options.caseName) continue;
      found += 1;

      const parent = `${item.mutant.revert}^`;
      const diff = spawnSync(
        "git",
        ["diff", "HEAD", parent, "--", ...item.mutant.paths],
        { cwd: config.repoRoot, encoding: "utf8" },
      );
      if (diff.status !== 0) {
        throw new VouchError(
          `git diff for ${claim.id} ${item.name} failed: ${diff.stderr.trim()}`,
        );
      }
      if (diff.stdout.trim() === "") {
        console.log(
          pc.yellow(
            `${claim.id} ${item.name}: no diff between HEAD and ${parent}`,
          ),
        );
        continue;
      }

      const fileName = `${safeName(claim.id)}-${safeName(item.name)}.patch`;
      const target = join(config.vouchDir, "mutants", fileName);
      const targetDisplay = displayPath(config.repoRoot, target);
      console.log(pc.bold(`${claim.id} ${item.name}`));
      console.log(
        pc.dim(
          `source: revert ${item.mutant.revert.slice(0, 12)} (${item.mutant.paths.join(", ")})`,
        ),
      );
      console.log(diff.stdout.trimEnd());
      console.log("");
      console.log("Replace the case with:");
      console.log("  mutant:");
      console.log(`    patch: ${targetDisplay}`);
      console.log("");

      if (options.write) {
        if (existsSync(target) && !options.force) {
          throw new VouchError(
            `${targetDisplay} already exists; pass --force to overwrite`,
          );
        }
        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(target, `${diff.stdout.trimEnd()}\n`);
        written += 1;
      }
    }
  }

  if (found === 0) {
    throw new VouchError("No revert mutant cases matched.");
  }
  if (options.write) {
    console.log(
      pc.green(
        `Wrote ${written} mutant patch(es). Review them, update claims.yaml, and rerun vouch validate.`,
      ),
    );
  } else {
    console.log(
      pc.dim(
        "Dry run. Pass --write to save the patch under .vouch/mutants/ after review.",
      ),
    );
  }
  return 0;
}

function safeName(value: string): string {
  return value.replace(/[^A-Za-z0-9._-]/g, "-");
}

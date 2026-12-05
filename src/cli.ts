#!/usr/bin/env node
import { Command } from "commander";
import pc from "./core/colors.js";
import { initCommand } from "./commands/init.js";
import {
  claimsCheckCommand,
  claimsDoctorCommand,
  claimsGraphCommand,
  claimsImportCommand,
} from "./commands/claims.js";
import type { Runner } from "./claims/importer.js";
import { validateCommand } from "./commands/validate.js";
import { runCommand } from "./commands/run.js";
import { gateCommand } from "./commands/gate.js";
import { reviewCommand } from "./commands/review.js";
import { verifyCommand } from "./commands/verify.js";
import { VouchError } from "./core/errors.js";
import { VERSION } from "./version.js";

const program = new Command();

program
  .name("vouch")
  .description(
    "Proof-carrying pull requests: claims, evidence, and gates for agent-written changes.",
  )
  .version(VERSION, "-v, --version")
  .option("--cwd <path>", "run as if Vouch was started in <path>")
  .option("--vouch-dir <path>", "path to the .vouch directory")
  .showHelpAfterError();

program
  .command("init")
  .description("create a .vouch scaffold and a GitHub Actions workflow")
  .option("--force", "overwrite an existing .vouch scaffold")
  .action((options: { force?: boolean }) => {
    const global = program.opts<{ cwd?: string; vouchDir?: string }>();
    initCommand({ cwd: global.cwd, force: options.force });
  });

const claims = program
  .command("claims")
  .description(
    "compile and check the claim lock from catalogs, ADRs, and test annotations",
  );

claims
  .command("import")
  .description(
    "generate .vouch/claims.yaml from catalogs, ADRs, and @vouch annotations",
  )
  .option("--catalog <path...>", "Markdown check catalog(s)")
  .option("--adr <path...>", "ADR files or directories with vouch:claim blocks")
  .option(
    "--tests <path...>",
    "test directories to scan for @vouch annotations",
  )
  .option("--out <path>", "output lock path")
  .option("--repo <path>", "repository root")
  .option("--runner <runner>", "jest, vitest, node-test, pytest, or auto")
  .action(
    (options: {
      catalog?: string[];
      adr?: string[];
      tests?: string[];
      out?: string;
      repo?: string;
      runner?: string;
    }) => {
      const global = program.opts<{ cwd?: string; vouchDir?: string }>();
      process.exitCode = claimsImportCommand({
        ...global,
        ...options,
        runner: options.runner as Runner | undefined,
      });
    },
  );

claims
  .command("check")
  .description("verify the claim lock and its source hashes")
  .option("--catalog <path...>", "Markdown check catalog(s)")
  .option("--adr <path...>", "ADR files or directories with vouch:claim blocks")
  .option(
    "--tests <path...>",
    "test directories to scan for @vouch annotations",
  )
  .option("--out <path>", "lock path")
  .option("--repo <path>", "repository root")
  .option("--runner <runner>", "jest, vitest, node-test, pytest, or auto")
  .option("--selected", "only check claims selected by change.yaml")
  .action(
    (options: {
      catalog?: string[];
      adr?: string[];
      tests?: string[];
      out?: string;
      repo?: string;
      runner?: string;
      selected?: boolean;
    }) => {
      const global = program.opts<{ cwd?: string; vouchDir?: string }>();
      process.exitCode = claimsCheckCommand({
        ...global,
        ...options,
        runner: options.runner as Runner | undefined,
      });
    },
  );

claims
  .command("doctor")
  .description("diagnose claim sources, calibration, lifecycle, and approval")
  .option("--json", "print the doctor report as JSON")
  .option("--strict", "exit non-zero when maintenance diagnostics are present")
  .option("--repo <path>", "repository root")
  .action((options: { json?: boolean; strict?: boolean; repo?: string }) => {
    const global = program.opts<{ cwd?: string; vouchDir?: string }>();
    process.exitCode = claimsDoctorCommand({ ...global, ...options });
  });

claims
  .command("graph")
  .description("inspect the derived claim graph")
  .option("--json", "print the graph as JSON")
  .option("--dot", "print the graph as Graphviz DOT")
  .option("--markdown", "print the graph as Markdown tables")
  .option("--repo <path>", "repository root")
  .action(
    (options: {
      json?: boolean;
      dot?: boolean;
      markdown?: boolean;
      repo?: string;
    }) => {
      const global = program.opts<{ cwd?: string; vouchDir?: string }>();
      process.exitCode = claimsGraphCommand({ ...global, ...options });
    },
  );

program
  .command("validate")
  .description("validate claims, change selection, policy, and fixture paths")
  .action(() => {
    const global = program.opts<{ cwd?: string; vouchDir?: string }>();
    process.exitCode = validateCommand(global);
  });

program
  .command("run")
  .description("run the selected claims and write an evidence bundle")
  .option("--all", "run every claim in the catalog")
  .option("--claim <id...>", "run specific claim ids")
  .option("--base <ref>", "base commit or ref for the diff")
  .option("--json", "print the evidence bundle as JSON")
  .action(
    async (options: {
      all?: boolean;
      claim?: string[];
      base?: string;
      json?: boolean;
    }) => {
      const global = program.opts<{ cwd?: string; vouchDir?: string }>();
      await runCommand({
        ...global,
        all: options.all,
        claims: options.claim,
        base: options.base,
        json: options.json,
      });
    },
  );

program
  .command("gate")
  .description("evaluate the policy against the latest evidence bundle")
  .option("--bundle <path>", "path to an evidence bundle")
  .action(async (options: { bundle?: string }) => {
    const global = program.opts<{ cwd?: string; vouchDir?: string }>();
    process.exitCode = await gateCommand({ ...global, bundle: options.bundle });
  });

program
  .command("review")
  .description("render a human review from the bundle and gate result")
  .option("--bundle <path>", "path to an evidence bundle")
  .option("--out <path>", "write the review to a file instead of stdout")
  .action((options: { bundle?: string; out?: string }) => {
    const global = program.opts<{ cwd?: string; vouchDir?: string }>();
    process.exitCode = reviewCommand({
      ...global,
      bundle: options.bundle,
      out: options.out,
    });
  });

program
  .command("verify")
  .description("verify bundle hashes, artifacts, and commit binding")
  .option("--bundle <path>", "path to an evidence bundle")
  .action(async (options: { bundle?: string }) => {
    const global = program.opts<{ cwd?: string; vouchDir?: string }>();
    process.exitCode = await verifyCommand({
      ...global,
      bundle: options.bundle,
    });
  });

async function main(): Promise<void> {
  await program.parseAsync(process.argv);
}

main().catch((error: unknown) => {
  if (error instanceof VouchError) {
    console.error(pc.red(error.message));
    for (const detail of error.details) {
      console.error(pc.dim(`  - ${detail}`));
    }
    process.exitCode = error.exitCode;
    return;
  }

  console.error(
    pc.red(
      error instanceof Error ? (error.stack ?? error.message) : String(error),
    ),
  );
  process.exitCode = 1;
});

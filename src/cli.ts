#!/usr/bin/env node
import pc from "./core/colors.js";
import { initCommand } from "./commands/init.js";
import { doctorCommand } from "./commands/doctor.js";
import {
  claimsApproveCommand,
  claimsCheckCommand,
  claimsDoctorCommand,
  claimsGraphCommand,
  claimsImportCommand,
  claimsRehashCommand,
} from "./commands/claims.js";
import type { Runner } from "./claims/importer.js";
import { validateCommand } from "./commands/validate.js";
import { runCommand } from "./commands/run.js";
import { checkCommand } from "./commands/check.js";
import { gateCommand } from "./commands/gate.js";
import { reviewCommand } from "./commands/review.js";
import { attestCommand } from "./commands/attest.js";
import { overrideCommand } from "./commands/override.js";
import { signCommand } from "./commands/sign.js";
import { verifyCommand } from "./commands/verify.js";
import { compareCommand } from "./commands/compare.js";
import { mutantsRefreshCommand } from "./commands/mutants.js";
import { testCommand } from "./commands/test.js";
import { VouchError } from "./core/errors.js";
import { VERSION } from "./version.js";
import {
  CliError,
  commandAt,
  formatHelp,
  optionBool,
  optionString,
  optionStrings,
  parseInvocation,
  type CommandSpec,
  type ParsedInvocation,
  type OptionSpec,
} from "./core/args.js";

const catalogOption: OptionSpec = {
  key: "catalog",
  long: "catalog",
  valueName: "path",
  multiple: true,
  description: "Markdown check catalog(s)",
};

const adrOption: OptionSpec = {
  key: "adr",
  long: "adr",
  valueName: "path",
  multiple: true,
  description: "ADR files or directories with vouch:claim blocks",
};

const testsOption: OptionSpec = {
  key: "tests",
  long: "tests",
  valueName: "path",
  multiple: true,
  description: "test directories to scan for @vouch annotations",
};

const repoOption: OptionSpec = {
  key: "repo",
  long: "repo",
  valueName: "path",
  description: "repository root",
};

const outOption: OptionSpec = {
  key: "out",
  long: "out",
  valueName: "path",
  description: "output path",
};

const runnerOption: OptionSpec = {
  key: "runner",
  long: "runner",
  valueName: "runner",
  description: "jest, vitest, node-test, pytest, or auto",
};

const taskOption: OptionSpec = {
  key: "task",
  long: "task",
  valueName: "name",
  description: "task change file under .vouch/changes/",
};

const claimOption: OptionSpec = {
  key: "claim",
  long: "claim",
  valueName: "id",
  description: "claim id",
};

const approverOption: OptionSpec = {
  key: "approver",
  long: "approver",
  valueName: "identity",
  description: "approver identity (default: git user.name/email)",
};

const testRunnerOption: OptionSpec = {
  key: "runner",
  long: "runner",
  valueName: "runner",
  description: "jest (other runners are not supported yet)",
};

const bundleOption: OptionSpec = {
  key: "bundle",
  long: "bundle",
  valueName: "path",
  description: "path to an evidence bundle",
};

const sinceOption: OptionSpec = {
  key: "since",
  long: "since",
  valueName: "ref",
  description:
    "verify every attested commit after this ref through HEAD (git-notes range mode)",
};

const notesRefOption: OptionSpec = {
  key: "notesRef",
  long: "notes-ref",
  valueName: "ref",
  description: "git notes ref (default refs/notes/vouch)",
};
const expectBaseOption: OptionSpec = {
  key: "expectBase",
  long: "expect-base",
  valueName: "ref",
  description: "require the bundle base to resolve to this commit",
};

const allowTrivialBaseOption: OptionSpec = {
  key: "allowTrivialBase",
  long: "allow-trivial-base",
  description:
    "allow base == commit for local self-validation only; never for merge or deploy",
};

const postMergeOption: OptionSpec = {
  key: "postMerge",
  long: "post-merge",
  description:
    "use the pre-merge base for post-merge evidence; for a rebase or fast-forward, pass the base explicitly with --base or --expect-base",
};

const signingKeyOption: OptionSpec = {
  key: "key",
  long: "key",
  valueName: "path",
  description: "Ed25519 private key (PEM) for bundle signing",
};

const gateOption: OptionSpec = {
  key: "gate",
  long: "gate",
  valueName: "path",
  description: "gate result to cover with the bundle signature",
};

const signatureOption: OptionSpec = {
  key: "signature",
  long: "signature",
  valueName: "path",
  description: "detached bundle signature (JSON)",
};

const trustKeyOption: OptionSpec = {
  key: "trustKey",
  long: "trust-key",
  valueName: "path",
  description: "trusted Ed25519 public key (PEM)",
};

const requireSignatureOption: OptionSpec = {
  key: "requireSignature",
  long: "require-signature",
  description: "fail closed when the bundle is not signed",
};

const allowMissingServicesOption: OptionSpec = {
  key: "allowMissingServices",
  long: "allow-missing-services",
  description:
    "local-only: downgrade SERVICE_UNAVAILABLE claims to a warning; never valid for merge or deploy",
};

const root: CommandSpec = {
  name: "vouch",
  description:
    "Proof-carrying pull requests: claims, evidence, and gates for agent-written changes.",
  options: [
    {
      key: "cwd",
      long: "cwd",
      valueName: "path",
      description: "run as if Vouch was started in <path>",
    },
    {
      key: "vouchDir",
      long: "vouch-dir",
      valueName: "path",
      description: "path to the .vouch directory",
    },
  ],
  commands: [
    {
      name: "init",
      description: "create a .vouch scaffold and a GitHub Actions workflow",
      options: [
        {
          key: "force",
          long: "force",
          description: "overwrite an existing .vouch scaffold",
        },
        {
          ...taskOption,
          description:
            "scaffold .vouch/changes/<task>.yaml for parallel work instead of change.yaml",
        },
      ],
      action: (options, context) => {
        initCommand({
          cwd: context.cwd,
          force: optionBool(options, "force"),
          task: optionString(options, "task"),
        });
      },
    },
    {
      name: "claims",
      description:
        "compile and check the claim lock from catalogs, ADRs, and test annotations",
      options: [],
      commands: [
        {
          name: "import",
          description:
            "generate .vouch/claims.yaml from catalogs, ADRs, and @vouch annotations",
          options: [
            catalogOption,
            adrOption,
            testsOption,
            { ...outOption, description: "output lock path" },
            repoOption,
            runnerOption,
          ],
          action: (options, context) => {
            process.exitCode = claimsImportCommand({
              cwd: context.cwd,
              vouchDir: context.vouchDir,
              catalog: optionStrings(options, "catalog"),
              adr: optionStrings(options, "adr"),
              tests: optionStrings(options, "tests"),
              out: optionString(options, "out"),
              repo: optionString(options, "repo"),
              runner: optionString(options, "runner") as Runner | undefined,
            });
          },
        },
        {
          name: "check",
          description: "verify the claim lock and its source hashes",
          options: [
            catalogOption,
            adrOption,
            testsOption,
            { ...outOption, description: "lock path" },
            repoOption,
            runnerOption,
            {
              key: "selected",
              long: "selected",
              description: "only check claims selected by the task change file",
            },
            taskOption,
          ],
          action: (options, context) => {
            process.exitCode = claimsCheckCommand({
              cwd: context.cwd,
              vouchDir: context.vouchDir,
              catalog: optionStrings(options, "catalog"),
              adr: optionStrings(options, "adr"),
              tests: optionStrings(options, "tests"),
              out: optionString(options, "out"),
              repo: optionString(options, "repo"),
              runner: optionString(options, "runner") as Runner | undefined,
              selected: optionBool(options, "selected"),
              task: optionString(options, "task"),
            });
          },
        },
        {
          name: "rehash",
          description:
            "refresh source hashes for one claim; dry-run unless --write",
          options: [
            {
              key: "claim",
              long: "claim",
              valueName: "id",
              description: "claim id to rehash",
            },
            {
              key: "write",
              long: "write",
              description: "write the updated claims lock",
            },
            repoOption,
            { ...outOption, description: "lock path" },
          ],
          action: (options, context) => {
            process.exitCode = claimsRehashCommand({
              cwd: context.cwd,
              vouchDir: context.vouchDir,
              claim: optionString(options, "claim"),
              write: optionBool(options, "write"),
              repo: optionString(options, "repo"),
              out: optionString(options, "out"),
            });
          },
        },
        {
          name: "approve",
          description:
            "create a signed approval tag for the exact claim, policy, and check files at HEAD",
          options: [
            claimOption,
            approverOption,
            {
              key: "sign",
              long: "sign",
              description:
                "force a git-signed tag even when a custom verifier is configured",
            },
            repoOption,
          ],
          action: async (options, context) => {
            process.exitCode = await claimsApproveCommand({
              cwd: context.cwd,
              vouchDir: context.vouchDir,
              claim: optionString(options, "claim"),
              approver: optionString(options, "approver"),
              sign: optionBool(options, "sign") || undefined,
              repo: optionString(options, "repo"),
            });
          },
        },
        {
          name: "doctor",
          description:
            "diagnose claim sources, calibration, lifecycle, and approval",
          options: [
            {
              key: "json",
              long: "json",
              description: "print the doctor report as JSON",
            },
            {
              key: "strict",
              long: "strict",
              description:
                "exit non-zero when maintenance diagnostics are present",
            },
            repoOption,
          ],
          action: (options, context) => {
            process.exitCode = claimsDoctorCommand({
              cwd: context.cwd,
              vouchDir: context.vouchDir,
              json: optionBool(options, "json"),
              strict: optionBool(options, "strict"),
              repo: optionString(options, "repo"),
            });
          },
        },
        {
          name: "graph",
          description: "inspect the derived claim graph",
          options: [
            {
              key: "json",
              long: "json",
              description: "print the graph as JSON",
            },
            {
              key: "dot",
              long: "dot",
              description: "print the graph as Graphviz DOT",
            },
            {
              key: "markdown",
              long: "markdown",
              description: "print the graph as Markdown tables",
            },
            repoOption,
          ],
          action: (options, context) => {
            process.exitCode = claimsGraphCommand({
              cwd: context.cwd,
              vouchDir: context.vouchDir,
              json: optionBool(options, "json"),
              dot: optionBool(options, "dot"),
              markdown: optionBool(options, "markdown"),
              repo: optionString(options, "repo"),
            });
          },
        },
      ],
    },
    {
      name: "mutants",
      description: "maintain code-mutant calibration cases",
      options: [],
      commands: [
        {
          name: "refresh",
          description:
            "print a current-context patch for revert mutants; --write saves it for review",
          options: [
            {
              key: "claim",
              long: "claim",
              valueName: "id",
              description: "claim id to refresh",
            },
            {
              key: "case",
              long: "case",
              valueName: "name",
              description: "calibration case name to refresh",
            },
            {
              key: "write",
              long: "write",
              description: "write the suggested patch under .vouch/mutants/",
            },
            {
              key: "force",
              long: "force",
              description: "overwrite an existing mutant patch",
            },
            repoOption,
          ],
          action: (options, context) => {
            process.exitCode = mutantsRefreshCommand({
              cwd: context.cwd,
              vouchDir: context.vouchDir,
              claim: optionString(options, "claim"),
              caseName: optionString(options, "case"),
              write: optionBool(options, "write"),
              force: optionBool(options, "force"),
            });
          },
        },
      ],
    },
    {
      name: "doctor",
      description:
        "diagnose CI trust-base protection, entrypoints, and git history",
      options: [
        {
          key: "json",
          long: "json",
          description: "print the doctor report as JSON",
        },
        {
          key: "strict",
          long: "strict",
          description: "exit non-zero when warnings are present",
        },
      ],
      action: async (options, context) => {
        process.exitCode = await doctorCommand({
          cwd: context.cwd,
          vouchDir: context.vouchDir,
          json: optionBool(options, "json"),
          strict: optionBool(options, "strict"),
        });
      },
    },
    {
      name: "validate",
      description:
        "validate claims, change selection, policy, and fixture paths",
      options: [taskOption],
      action: (options, context) => {
        process.exitCode = validateCommand({
          cwd: context.cwd,
          vouchDir: context.vouchDir,
          task: optionString(options, "task"),
        });
      },
    },
    {
      name: "run",
      description: "run the selected claims and write an evidence bundle",
      options: [
        {
          key: "all",
          long: "all",
          description: "run every claim in the catalog",
        },
        {
          key: "claim",
          long: "claim",
          valueName: "id",
          multiple: true,
          description: "run specific claim ids",
        },
        {
          key: "base",
          long: "base",
          valueName: "ref",
          description: "base commit or ref for the diff",
        },
        {
          key: "json",
          long: "json",
          description: "print the evidence bundle as JSON",
        },
        postMergeOption,
        taskOption,
        allowMissingServicesOption,
      ],
      action: async (options, context) => {
        await runCommand({
          cwd: context.cwd,
          vouchDir: context.vouchDir,
          all: optionBool(options, "all"),
          claims: optionStrings(options, "claim"),
          base: optionString(options, "base"),
          postMerge: optionBool(options, "postMerge"),
          json: optionBool(options, "json"),
          task: optionString(options, "task"),
          allowMissingServices: optionBool(options, "allowMissingServices"),
        });
      },
    },
    {
      name: "test",
      description:
        "run a test-backed check and emit Vouch evidence with failing test names",
      options: [
        testRunnerOption,
        {
          key: "file",
          long: "file",
          valueName: "path",
          description: "test file to run",
        },
        {
          key: "name",
          long: "name",
          valueName: "pattern",
          description: "test name pattern",
        },
        {
          key: "minTests",
          long: "min-tests",
          valueName: "count",
          description: "minimum number of tests that must run (default 1)",
        },
        {
          key: "env",
          long: "env",
          valueName: "KEY=VALUE",
          multiple: true,
          description: "extra environment variable for the test process",
        },
      ],
      action: async (options, context) => {
        const minTests = optionString(options, "minTests");
        process.exitCode = await testCommand({
          cwd: context.cwd,
          runner: optionString(options, "runner"),
          file: optionString(options, "file"),
          name: optionString(options, "name"),
          minTests: minTests === undefined ? undefined : Number(minTests),
          env: optionStrings(options, "env"),
        });
      },
    },
    {
      name: "check",
      description:
        "run the selected claims and gate the result in one agent-friendly step",
      options: [
        {
          key: "all",
          long: "all",
          description: "run every claim in the catalog",
        },
        {
          key: "claim",
          long: "claim",
          valueName: "id",
          multiple: true,
          description: "run specific claim ids",
        },
        {
          key: "base",
          long: "base",
          valueName: "ref",
          description: "base commit or ref for the diff",
        },
        postMergeOption,
        {
          key: "json",
          long: "json",
          description: "print the combined bundle and gate result as JSON",
        },
        taskOption,
        allowTrivialBaseOption,
        allowMissingServicesOption,
        {
          key: "allowDirty",
          long: "allow-dirty",
          description:
            "downgrade a dirty worktree to a local-only warning; never for merge or deploy",
        },
      ],
      action: async (options, context) => {
        process.exitCode = await checkCommand({
          cwd: context.cwd,
          vouchDir: context.vouchDir,
          all: optionBool(options, "all"),
          claims: optionStrings(options, "claim"),
          base: optionString(options, "base"),
          postMerge: optionBool(options, "postMerge"),
          json: optionBool(options, "json"),
          task: optionString(options, "task"),
          allowTrivialBase: optionBool(options, "allowTrivialBase"),
          allowDirty: optionBool(options, "allowDirty"),
          allowMissingServices: optionBool(options, "allowMissingServices"),
        });
      },
    },
    {
      name: "gate",
      description: "evaluate the policy against the latest evidence bundle",
      options: [
        bundleOption,
        taskOption,
        expectBaseOption,
        postMergeOption,
        allowTrivialBaseOption,
        allowMissingServicesOption,
        signatureOption,
        trustKeyOption,
        requireSignatureOption,
        notesRefOption,
        {
          key: "allowOverride",
          long: "allow-override",
          description:
            "accept an attested stacked-PR base that carries a human override",
        },
        {
          key: "allowDirty",
          long: "allow-dirty",
          description:
            "downgrade a dirty worktree to a local-only warning; never for merge or deploy",
        },
      ],
      action: async (options, context) => {
        process.exitCode = await gateCommand({
          cwd: context.cwd,
          vouchDir: context.vouchDir,
          bundle: optionString(options, "bundle"),
          task: optionString(options, "task"),
          expectBase: optionString(options, "expectBase"),
          postMerge: optionBool(options, "postMerge"),
          allowTrivialBase: optionBool(options, "allowTrivialBase"),
          allowDirty: optionBool(options, "allowDirty"),
          allowMissingServices: optionBool(options, "allowMissingServices"),
          signature: optionString(options, "signature"),
          trustKey: optionString(options, "trustKey"),
          requireSignature: optionBool(options, "requireSignature"),
          notesRef: optionString(options, "notesRef"),
          allowOverride: optionBool(options, "allowOverride"),
        });
      },
    },
    {
      name: "review",
      description: "render a human review from the bundle and gate result",
      options: [
        bundleOption,
        {
          key: "out",
          long: "out",
          valueName: "path",
          description: "write the review to a file instead of stdout",
        },
      ],
      action: (options, context) => {
        process.exitCode = reviewCommand({
          cwd: context.cwd,
          vouchDir: context.vouchDir,
          bundle: optionString(options, "bundle"),
          out: optionString(options, "out"),
        });
      },
    },
    {
      name: "sign",
      description: "sign an evidence bundle with an Ed25519 key",
      options: [bundleOption, signingKeyOption, outOption, gateOption],
      action: async (options, context) => {
        process.exitCode = await signCommand({
          cwd: context.cwd,
          vouchDir: context.vouchDir,
          bundle: optionString(options, "bundle"),
          key: optionString(options, "key"),
          out: optionString(options, "out"),
          gate: optionString(options, "gate"),
        });
      },
    },
    {
      name: "override",
      description:
        "create a signed human override record for a red gate (certifiable, never a green gate)",
      options: [
        bundleOption,
        gateOption,
        outOption,
        signingKeyOption,
        approverOption,
        {
          key: "id",
          long: "id",
          valueName: "id",
          description: "override id (default: O-<date>-<commit>)",
        },
        {
          key: "kind",
          long: "kind",
          valueName: "kind",
          description: "human_override (default) or trust_base_approval",
        },
        {
          key: "reason",
          long: "reason",
          valueName: "text",
          description: "reason for the human exception (required)",
        },
        {
          key: "expiresAt",
          long: "expires-at",
          valueName: "iso",
          description: "expiry timestamp ISO (default: 24h)",
        },
      ],
      action: async (options, context) => {
        process.exitCode = await overrideCommand({
          cwd: context.cwd,
          vouchDir: context.vouchDir,
          bundle: optionString(options, "bundle"),
          gate: optionString(options, "gate"),
          out: optionString(options, "out"),
          id: optionString(options, "id"),
          kind: optionString(options, "kind") as
            "human_override" | "trust_base_approval" | undefined,
          reason: optionString(options, "reason"),
          approver: optionString(options, "approver"),
          expiresAt: optionString(options, "expiresAt"),
          key: optionString(options, "key"),
        });
      },
    },
    {
      name: "attest",
      description: "record a passing evidence bundle in git notes",
      options: [
        bundleOption,
        notesRefOption,
        expectBaseOption,
        postMergeOption,
        signatureOption,
        trustKeyOption,
        requireSignatureOption,
        signingKeyOption,
        outOption,
        {
          key: "fromFile",
          long: "from-file",
          valueName: "path",
          description:
            "verify a portable attestation file and write it to git notes",
        },
        {
          key: "override",
          long: "override",
          valueName: "path",
          description: "signed human override record for a red gate",
        },
        {
          key: "allowOverride",
          long: "allow-override",
          description:
            "accept an attested stacked-PR base that carries a human override",
        },
      ],
      action: async (options, context) => {
        process.exitCode = await attestCommand({
          cwd: context.cwd,
          vouchDir: context.vouchDir,
          bundle: optionString(options, "bundle"),
          notesRef: optionString(options, "notesRef"),
          expectBase: optionString(options, "expectBase"),
          postMerge: optionBool(options, "postMerge"),
          signature: optionString(options, "signature"),
          trustKey: optionString(options, "trustKey"),
          requireSignature: optionBool(options, "requireSignature"),
          override: optionString(options, "override"),
          allowOverride: optionBool(options, "allowOverride"),
          out: optionString(options, "out"),
          key: optionString(options, "key"),
          fromFile: optionString(options, "fromFile"),
        });
      },
    },
    {
      name: "verify",
      description:
        "verify bundle hashes, artifacts, commit binding, a signature, or a git-notes attestation",
      options: [
        bundleOption,
        notesRefOption,
        sinceOption,
        expectBaseOption,
        signatureOption,
        trustKeyOption,
        requireSignatureOption,
        {
          key: "commit",
          long: "commit",
          valueName: "ref",
          description:
            "commit to bind a git-note or portable-file attestation to (default HEAD)",
        },
        {
          key: "attestation",
          long: "attestation",
          valueName: "path",
          description: "verify a portable attestation file without git notes",
        },
        {
          key: "allowOverride",
          long: "allow-override",
          description:
            "accept a human-override attestation after verifying its signature, approver, and covered codes",
        },
      ],
      action: async (options, context) => {
        process.exitCode = await verifyCommand({
          cwd: context.cwd,
          vouchDir: context.vouchDir,
          bundle: optionString(options, "bundle"),
          notesRef: optionString(options, "notesRef"),
          commit: optionString(options, "commit"),
          since: optionString(options, "since"),
          expectBase: optionString(options, "expectBase"),
          signature: optionString(options, "signature"),
          trustKey: optionString(options, "trustKey"),
          requireSignature: optionBool(options, "requireSignature"),
          allowOverride: optionBool(options, "allowOverride"),
          attestation: optionString(options, "attestation"),
        });
      },
    },
    {
      name: "compare",
      description: "compare two evidence bundles and classify failures",
      options: [
        {
          key: "base",
          long: "base",
          valueName: "path",
          description: "base evidence bundle",
        },
        {
          key: "head",
          long: "head",
          valueName: "path",
          description: "head evidence bundle",
        },
        {
          key: "json",
          long: "json",
          description: "print the comparison as JSON",
        },
        {
          key: "strict",
          long: "strict",
          description: "exit non-zero on new or changed failures",
        },
      ],
      action: (options, context) => {
        process.exitCode = compareCommand({
          cwd: context.cwd,
          base: optionString(options, "base"),
          head: optionString(options, "head"),
          json: optionBool(options, "json"),
          strict: optionBool(options, "strict"),
        });
      },
    },
  ],
};

function fail(message: string, helpPath: string[]): void {
  console.error(pc.red(`error: ${message}`));
  console.error();
  console.error(formatHelp(root, commandAt(root, helpPath), helpPath));
  process.exitCode = 1;
}

async function main(): Promise<void> {
  let invocation: ParsedInvocation;
  try {
    invocation = parseInvocation(root, process.argv.slice(2));
  } catch (error) {
    if (error instanceof CliError) {
      fail(error.message, error.helpPath);
      return;
    }
    throw error;
  }

  if (invocation.version) {
    console.log(VERSION);
    return;
  }

  if (invocation.help) {
    console.log(formatHelp(root, invocation.command ?? root, invocation.path));
    return;
  }

  if (!invocation.command || !invocation.command.action) {
    console.error(
      formatHelp(root, invocation.command ?? root, invocation.path),
    );
    process.exitCode = 1;
    return;
  }

  await invocation.command.action(invocation.options, {
    ...invocation.globals,
    path: invocation.path,
  });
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

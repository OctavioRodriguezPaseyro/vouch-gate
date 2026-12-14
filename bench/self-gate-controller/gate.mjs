import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  accessSync,
  chmodSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
} from "node:fs";
import { constants as fsConstants } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { ControllerError } from "./controller.mjs";

export function sha256File(path) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

export function inspectVouchCli(cliPath) {
  const cli = resolve(cliPath);
  if (!existsSync(cli)) {
    throw new ControllerError(
      "CLI_UNAVAILABLE",
      `published Vouch CLI not found: ${cli}`,
    );
  }
  const stat = statSync(cli);
  if (!stat.isFile()) {
    throw new ControllerError(
      "CLI_UNAVAILABLE",
      `published Vouch CLI is not a file: ${cli}`,
    );
  }
  try {
    accessSync(cli, fsConstants.X_OK);
  } catch {
    throw new ControllerError(
      "CLI_UNAVAILABLE",
      `published Vouch CLI is not executable: ${cli}`,
    );
  }
  const versionRun = spawnSync(cli, ["--version"], {
    encoding: "utf8",
    timeout: 10_000,
  });
  const version = `${versionRun.stdout ?? ""}${versionRun.stderr ?? ""}`.trim();
  if (versionRun.status !== 0 || !version) {
    throw new ControllerError(
      "CLI_UNAVAILABLE",
      `cannot read published Vouch CLI version: ${cli}`,
    );
  }
  return {
    path: cli,
    version,
    sha256: sha256File(cli),
  };
}

export function runPublishedGate({
  cli,
  workspace,
  bundlePath,
  expectBase,
  timeoutMs = 120_000,
  env = {},
}) {
  const result = spawnSync(
    cli.path,
    [
      "gate",
      "--cwd",
      workspace,
      "--bundle",
      bundlePath,
      "--expect-base",
      expectBase,
    ],
    {
      cwd: workspace,
      env: { ...process.env, ...env },
      encoding: "utf8",
      timeout: timeoutMs,
      maxBuffer: 16 * 1024 * 1024,
    },
  );
  const timedOut = result.error?.code === "ETIMEDOUT";
  return {
    exitCode: timedOut ? null : (result.status ?? 1),
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
    timedOut,
    cli,
  };
}

export function prepareGateWorkspace({ repoRoot, headSha, baseSha }) {
  const baseDir = mkdtempSync(join(tmpdir(), "vouch-gate-workspace-"));
  const worktree = join(baseDir, "repo");
  const add = spawnSync(
    "git",
    ["-C", repoRoot, "worktree", "add", "--detach", worktree, headSha],
    { encoding: "utf8" },
  );
  if (add.status !== 0) {
    rmSync(baseDir, { recursive: true, force: true });
    throw new ControllerError(
      "GATE_WORKSPACE_FAILED",
      add.stderr || add.stdout || "git worktree add failed",
    );
  }

  const archive = spawnSync(
    "git",
    ["-C", repoRoot, "archive", "--format=tar", baseSha, ".vouch"],
    { encoding: null, maxBuffer: 32 * 1024 * 1024 },
  );
  if (archive.status !== 0) {
    spawnSync("git", [
      "-C",
      repoRoot,
      "worktree",
      "remove",
      "--force",
      worktree,
    ]);
    rmSync(baseDir, { recursive: true, force: true });
    throw new ControllerError(
      "GATE_WORKSPACE_FAILED",
      "cannot archive the base trust base",
    );
  }
  const extract = spawnSync("tar", ["-x", "-C", worktree], {
    input: archive.stdout,
    encoding: "utf8",
  });
  if (extract.status !== 0) {
    spawnSync("git", [
      "-C",
      repoRoot,
      "worktree",
      "remove",
      "--force",
      worktree,
    ]);
    rmSync(baseDir, { recursive: true, force: true });
    throw new ControllerError(
      "GATE_WORKSPACE_FAILED",
      extract.stderr || "cannot overlay the base trust base",
    );
  }

  const nodeModules = join(repoRoot, "node_modules");
  const nodeModulesTarget = join(worktree, "node_modules");
  if (existsSync(nodeModules) && !existsSync(nodeModulesTarget)) {
    symlinkSync(nodeModules, nodeModulesTarget, "dir");
  }
  chmodSync(baseDir, 0o700);

  return {
    worktree,
    baseDir,
    cleanup() {
      spawnSync(
        "git",
        ["-C", repoRoot, "worktree", "remove", "--force", worktree],
        { encoding: "utf8" },
      );
      rmSync(baseDir, { recursive: true, force: true });
    },
  };
}

export function runVouchWorker({
  cli,
  repoRoot,
  headSha,
  baseSha,
  mergeBase,
  timeoutMs = 180_000,
  skipBuild = false,
}) {
  const workspace = prepareGateWorkspace({ repoRoot, headSha, baseSha });
  try {
    if (!skipBuild) {
      const build = spawnSync("npm", ["run", "build"], {
        cwd: workspace.worktree,
        env: {
          ...process.env,
          NODE_PATH: join(repoRoot, "node_modules"),
        },
        encoding: "utf8",
        timeout: 120_000,
        maxBuffer: 32 * 1024 * 1024,
      });
      if (build.status !== 0) {
        throw new ControllerError(
          "WORKER_UNAVAILABLE",
          `npm run build failed: ${(build.stderr || build.stdout || "").slice(0, 500)}`,
        );
      }
    }
    const result = spawnSync(
      cli.path,
      ["--cwd", workspace.worktree, "run", "--base", mergeBase],
      {
        cwd: workspace.worktree,
        env: {
          ...process.env,
          NODE_PATH: join(repoRoot, "node_modules"),
        },
        encoding: "utf8",
        timeout: timeoutMs,
        maxBuffer: 32 * 1024 * 1024,
      },
    );
    const timedOut = result.error?.code === "ETIMEDOUT";
    if (timedOut || result.status !== 0) {
      throw new ControllerError(
        "WORKER_UNAVAILABLE",
        `vouch run failed: ${(result.stderr || result.stdout || "").slice(0, 500)}`,
      );
    }
    const bundlePath = join(workspace.worktree, ".vouch", "evidence.json");
    if (!existsSync(bundlePath)) {
      throw new ControllerError(
        "EVIDENCE_MISSING",
        "vouch run did not write .vouch/evidence.json",
      );
    }
    return {
      workspace: workspace.worktree,
      baseDir: workspace.baseDir,
      bundlePath,
      bundleSha256: sha256File(bundlePath),
      run: {
        exitCode: result.status ?? 1,
        stdout: result.stdout ?? "",
        stderr: result.stderr ?? "",
        timedOut,
      },
      cleanup: workspace.cleanup,
    };
  } catch (error) {
    workspace.cleanup();
    throw error;
  }
}

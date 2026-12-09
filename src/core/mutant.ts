import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { isAbsolute, join, relative, resolve } from "node:path";
import type { CalibrationMutant } from "../schema/index.js";
import { VouchError } from "./errors.js";
import { runProcess } from "./process.js";

export class MutantApplyError extends VouchError {
  constructor(
    readonly code: "MUTANT_STALE" | "MUTANT_INVALID",
    message: string,
  ) {
    super(message);
    this.name = "MutantApplyError";
  }
}

export interface MutantWorktree {
  dir: string;
  description: string;
  mutantHash: string;
  cleanup: () => Promise<void>;
}

export function mutantDescription(mutant: CalibrationMutant): string {
  return "patch" in mutant
    ? `patch ${mutant.patch}`
    : `revert ${mutant.revert} (${mutant.paths.join(", ")})`;
}

interface GitResult {
  stdout: string;
  stderr: string;
  exitCode: number | null;
}

async function git(
  cwd: string,
  args: string[],
  allowFailure = false,
): Promise<GitResult> {
  const result = await runProcess("git", args, { cwd });
  if (result.exitCode !== 0 && !allowFailure) {
    throw new VouchError(
      `git ${args.join(" ")} failed: ${result.stderr.trim() || result.stdout.trim()}`,
    );
  }
  return result;
}

function assertRepoRelativePath(path: string, label: string): void {
  if (
    path.length === 0 ||
    isAbsolute(path) ||
    path.split(/[\\/]/).some((segment) => segment === "..")
  ) {
    throw new VouchError(`${label} must be a repo-relative path: ${path}`);
  }
}

function resolveRepoPath(
  repoRoot: string,
  path: string,
  label: string,
): string {
  assertRepoRelativePath(path, label);
  const absolute = resolve(repoRoot, path);
  const rel = relative(repoRoot, absolute);
  if (rel.startsWith("..") || isAbsolute(rel)) {
    throw new VouchError(`${label} escapes the repository: ${path}`);
  }
  return absolute;
}

function linkDependencies(repoRoot: string, worktreeDir: string): void {
  for (const name of ["node_modules", ".venv", "venv"]) {
    const source = join(repoRoot, name);
    const target = join(worktreeDir, name);
    if (!existsSync(source) || existsSync(target)) continue;
    try {
      symlinkSync(source, target, "dir");
    } catch {
      // The check will fail with a clear error if it needs the dependency tree.
    }
  }
}

function copyTrustBase(
  repoRoot: string,
  worktreeDir: string,
  vouchDir: string,
): void {
  const source = vouchDir;
  if (!existsSync(source)) return;
  const relativeVouch = relative(repoRoot, source);
  assertRepoRelativePath(relativeVouch, "vouchDir");
  const target = join(worktreeDir, relativeVouch);
  mkdirSync(target, { recursive: true });
  for (const name of [
    "claims.yaml",
    "change.yaml",
    "policy.yaml",
    "waivers.yaml",
    "checks",
    "fixtures",
    "mutants",
    "changes",
  ]) {
    const from = join(source, name);
    if (!existsSync(from)) continue;
    const to = join(target, name);
    if (["checks", "fixtures", "mutants", "changes"].includes(name)) {
      rmSync(to, { recursive: true, force: true });
    }
    cpSync(from, to, { recursive: true, force: true });
  }
}

function sha256Text(text: string): string {
  return `sha256:${createHash("sha256").update(text).digest("hex")}`;
}

function patchPaths(patch: string): string[] {
  const paths = new Set<string>();
  for (const line of patch.split("\n")) {
    if (line.startsWith("+++ b/")) paths.add(line.slice(6));
  }
  return [...paths];
}

function resolveConflictsToTheirs(filePath: string): boolean {
  if (!existsSync(filePath)) return false;
  const text = readFileSync(filePath, "utf8");
  if (!text.includes("<<<<<<<")) return false;

  const lines = text.split("\n");
  const resolved: string[] = [];
  let section: "normal" | "ours" | "theirs" = "normal";
  for (const line of lines) {
    if (line.startsWith("<<<<<<<")) {
      section = "ours";
      continue;
    }
    if (section === "ours" && line.startsWith("=======")) {
      section = "theirs";
      continue;
    }
    if (section === "theirs" && line.startsWith(">>>>>>>")) {
      section = "normal";
      continue;
    }
    if (section === "normal" || section === "theirs") resolved.push(line);
  }

  const output = resolved.join("\n");
  if (output.includes("<<<<<<<") || output.includes(">>>>>>>")) return false;
  writeFileSync(filePath, output);
  return true;
}

async function applyPatch(
  worktreeDir: string,
  patchPath: string,
  patchText: string,
  label: string,
  reverse: boolean,
): Promise<void> {
  const args = ["apply", "--whitespace=nowarn", ...(reverse ? ["-R"] : [])];
  const plain = await git(worktreeDir, [...args, "--check", patchPath], true);
  if (plain.exitCode === 0) {
    await git(worktreeDir, [...args, patchPath]);
    return;
  }

  const threeWay = await git(worktreeDir, [...args, "-3", patchPath], true);
  let resolved = 0;
  for (const path of patchPaths(patchText)) {
    const absolute = resolveRepoPath(worktreeDir, path, "patch path");
    if (resolveConflictsToTheirs(absolute)) resolved += 1;
  }
  if (resolved > 0) {
    for (const path of patchPaths(patchText)) {
      const absolute = resolveRepoPath(worktreeDir, path, "patch path");
      if (
        existsSync(absolute) &&
        readFileSync(absolute, "utf8").includes("<<<<<<<")
      ) {
        throw new MutantApplyError(
          "MUTANT_STALE",
          `${label} left unresolved conflicts`,
        );
      }
    }
    return;
  }
  if (threeWay.exitCode === 0) {
    return;
  }

  const detail = (threeWay.stderr || plain.stderr)
    .trim()
    .split("\n")
    .slice(-3)
    .join(" ");
  throw new MutantApplyError(
    "MUTANT_STALE",
    `${label} no longer applies to the current code${detail ? `: ${detail}` : ""}`,
  );
}

async function applyMutant(
  repoRoot: string,
  worktreeDir: string,
  parentDir: string,
  commit: string,
  mutant: CalibrationMutant,
  patchRoot?: string,
): Promise<{ description: string; mutantHash: string }> {
  if ("patch" in mutant) {
    const patchPath = resolveRepoPath(repoRoot, mutant.patch, "mutant.patch");
    if (patchRoot) {
      const rel = relative(patchRoot, patchPath);
      if (rel.startsWith("..") || isAbsolute(rel)) {
        throw new MutantApplyError(
          "MUTANT_INVALID",
          `mutant patch must live under ${patchRoot}: ${mutant.patch}`,
        );
      }
    }
    if (!existsSync(patchPath)) {
      throw new MutantApplyError(
        "MUTANT_INVALID",
        `mutant patch not found: ${mutant.patch}`,
      );
    }
    const patch = readFileSync(patchPath, "utf8");
    await applyPatch(
      worktreeDir,
      patchPath,
      patch,
      `mutant patch ${mutant.patch}`,
      false,
    );
    return {
      description: `patch ${mutant.patch}`,
      mutantHash: sha256Text(patch),
    };
  }

  for (const path of mutant.paths) {
    assertRepoRelativePath(path, "mutant.paths");
  }
  const parent = `${mutant.revert}^`;
  const parentExists = await git(
    repoRoot,
    ["rev-parse", "--verify", parent],
    true,
  );
  if (parentExists.exitCode !== 0) {
    throw new MutantApplyError(
      "MUTANT_INVALID",
      `mutant revert ${mutant.revert} has no parent commit`,
    );
  }
  const ancestor = await git(
    repoRoot,
    ["merge-base", "--is-ancestor", mutant.revert, commit],
    true,
  );
  if (ancestor.exitCode !== 0) {
    throw new MutantApplyError(
      "MUTANT_INVALID",
      `mutant revert ${mutant.revert} is not an ancestor of ${commit.slice(0, 12)}`,
    );
  }

  const diff = await git(repoRoot, [
    "diff",
    parent,
    mutant.revert,
    "--",
    ...mutant.paths,
  ]);
  if (diff.stdout.trim() === "") {
    throw new MutantApplyError(
      "MUTANT_INVALID",
      `mutant revert ${mutant.revert} changed none of the declared paths`,
    );
  }
  const patchPath = join(parentDir, "revert.patch");
  writeFileSync(patchPath, diff.stdout);
  await applyPatch(
    worktreeDir,
    patchPath,
    diff.stdout,
    `mutant revert ${mutant.revert.slice(0, 12)}`,
    true,
  );
  return {
    description: `revert ${mutant.revert.slice(0, 12)} (${mutant.paths.join(", ")})`,
    mutantHash: sha256Text(diff.stdout),
  };
}

export async function createMutantWorktree(
  repoRoot: string,
  commit: string,
  mutant: CalibrationMutant,
  patchRoot?: string,
  vouchDir = join(repoRoot, ".vouch"),
): Promise<MutantWorktree> {
  const parentDir = mkdtempSync(join(tmpdir(), "vouch-mutant-"));
  const worktreeDir = join(parentDir, "worktree");
  let created = false;

  const cleanup = async (): Promise<void> => {
    if (created) {
      await git(repoRoot, ["worktree", "remove", "--force", worktreeDir], true);
      created = false;
    }
    rmSync(parentDir, { recursive: true, force: true });
    await git(repoRoot, ["worktree", "prune"], true);
  };

  try {
    await git(repoRoot, ["worktree", "add", "--detach", worktreeDir, commit]);
    created = true;
    linkDependencies(repoRoot, worktreeDir);
    copyTrustBase(repoRoot, worktreeDir, vouchDir);
    const applied = await applyMutant(
      repoRoot,
      worktreeDir,
      parentDir,
      commit,
      mutant,
      patchRoot,
    );
    return {
      dir: worktreeDir,
      description: applied.description,
      mutantHash: applied.mutantHash,
      cleanup,
    };
  } catch (error) {
    await cleanup();
    throw error;
  }
}

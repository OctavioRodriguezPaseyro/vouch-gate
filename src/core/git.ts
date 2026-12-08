import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { runProcess } from "./process.js";
import { VouchError } from "./errors.js";
import { toPosix } from "./paths.js";

async function git(
  cwd: string,
  args: string[],
  options: { allowFailure?: boolean } = {},
): Promise<string> {
  const result = await runProcess("git", args, { cwd });
  if (result.exitCode !== 0 && !options.allowFailure) {
    throw new VouchError(
      `git ${args.join(" ")} failed: ${result.stderr.trim() || result.stdout.trim()}`,
    );
  }
  return result.stdout.trim();
}

export async function getHead(repoRoot: string): Promise<string> {
  try {
    return await git(repoRoot, ["rev-parse", "HEAD"]);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (
      /not a git repository|ambiguous argument 'HEAD'|Needed a single revision|unknown revision/i.test(
        message,
      )
    ) {
      throw new VouchError(
        "Vouch requires a git repository with at least one commit. Run `git init` and commit before `vouch run`.",
        2,
        [message],
      );
    }
    throw error;
  }
}

export async function getBranch(repoRoot: string): Promise<string> {
  return git(repoRoot, ["rev-parse", "--abbrev-ref", "HEAD"]);
}

export async function getCommit(
  repoRoot: string,
  ref: string,
): Promise<string> {
  return git(repoRoot, ["rev-parse", "--verify", `${ref}^{commit}`]);
}

export async function getParentCount(
  repoRoot: string,
  ref = "HEAD",
): Promise<number> {
  const line = await git(repoRoot, ["rev-list", "--parents", "-n", "1", ref]);
  return line.trim().split(/\s+/).filter(Boolean).length - 1;
}

export async function getRepoRoot(cwd: string): Promise<string> {
  const result = await runProcess("git", ["rev-parse", "--show-toplevel"], {
    cwd,
  });
  if (result.exitCode !== 0) {
    throw new VouchError(
      `Not a git repository: ${cwd}. Vouch requires git for note verification.`,
      2,
    );
  }
  return result.stdout.trim();
}

export async function isDirty(
  repoRoot: string,
  exclude: string[] = [],
): Promise<boolean> {
  const args = ["status", "--porcelain", "--", "."];
  for (const path of exclude) {
    args.push(`:(exclude)${path}`);
  }
  const status = await git(repoRoot, args);
  return status.length > 0;
}

export async function getBase(
  repoRoot: string,
  explicit?: string,
): Promise<string> {
  if (explicit) {
    return git(repoRoot, ["rev-parse", "--verify", `${explicit}^{commit}`]);
  }

  const candidates = ["origin/HEAD", "origin/main", "main", "master", "HEAD~1"];
  for (const candidate of candidates) {
    const verified = await git(
      repoRoot,
      ["rev-parse", "--verify", `${candidate}^{commit}`],
      { allowFailure: true },
    );
    if (!verified) continue;
    const mergeBase = await git(repoRoot, ["merge-base", "HEAD", candidate], {
      allowFailure: true,
    });
    if (mergeBase) return mergeBase;
  }

  // A repository with a single commit has no merge-base. Use the root commit.
  const root = await git(repoRoot, ["rev-list", "--max-parents=0", "HEAD"], {
    allowFailure: true,
  });
  if (root) return root.split("\n")[0]!;
  throw new VouchError("Could not determine a base commit. Pass --base <ref>.");
}

export async function isAncestor(
  repoRoot: string,
  ancestor: string,
  descendant: string,
): Promise<boolean> {
  const result = await runProcess(
    "git",
    ["merge-base", "--is-ancestor", ancestor, descendant],
    { cwd: repoRoot },
  );
  return result.exitCode === 0;
}

export async function getChangedFiles(
  repoRoot: string,
  base: string,
): Promise<string[]> {
  const tracked = await git(repoRoot, [
    "diff",
    "--name-only",
    "--no-renames",
    base,
  ]);
  const untracked = await git(repoRoot, [
    "ls-files",
    "--others",
    "--exclude-standard",
  ]);
  return uniquePaths([...tracked.split("\n"), ...untracked.split("\n")]);
}

export interface DiffStats {
  files: number;
  changed_lines: number;
}

export async function getDiffStats(
  repoRoot: string,
  base: string,
  files: string[],
): Promise<DiffStats> {
  const included = new Set(files.map((path) => toPosix(path)));
  const numstat = await git(repoRoot, [
    "diff",
    "--numstat",
    "--no-renames",
    base,
  ]);
  let changedLines = 0;

  for (const line of numstat.split("\n")) {
    if (!line.trim()) continue;
    const [added, deleted, ...pathParts] = line.split("\t");
    const path = toPosix(pathParts.join("\t"));
    if (!included.has(path)) continue;
    if (added === "-" || deleted === "-") continue;
    changedLines += Number(added) + Number(deleted);
  }

  // Untracked files are not in `git diff`; count their lines so a new file
  // cannot silently bypass the diff budget.
  const untracked = await git(repoRoot, [
    "ls-files",
    "--others",
    "--exclude-standard",
  ]);
  for (const path of untracked.split("\n")) {
    if (!path.trim()) continue;
    if (!included.has(toPosix(path))) continue;
    const absolute = resolve(repoRoot, path);
    try {
      const buffer = readFileSync(absolute);
      if (!buffer.includes(0)) {
        changedLines += buffer.toString("utf8").split("\n").length;
      }
    } catch {
      // Ignore unreadable untracked paths; they will show up as scope entries.
    }
  }

  return {
    files: files.length,
    changed_lines: changedLines,
  };
}

export async function getFileAtRef(
  repoRoot: string,
  ref: string,
  relativePath: string,
): Promise<string | null> {
  const result = await runProcess("git", ["show", `${ref}:${relativePath}`], {
    cwd: repoRoot,
  });
  if (result.exitCode !== 0) return null;
  return result.stdout;
}

function uniquePaths(paths: string[]): string[] {
  return [
    ...new Set(paths.map((path) => toPosix(path.trim())).filter(Boolean)),
  ].sort();
}

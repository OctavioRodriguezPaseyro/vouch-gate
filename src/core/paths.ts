import { existsSync, mkdirSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { VouchError } from "./errors.js";

export const VOUCH_DIR_NAME = ".vouch";

export function findVouchDir(cwd = process.cwd()): string {
  let current = resolve(cwd);
  for (;;) {
    const candidate = join(current, VOUCH_DIR_NAME);
    if (existsSync(candidate)) return candidate;
    const parent = dirname(current);
    if (parent === current) break;
    current = parent;
  }
  throw new VouchError(
    `No ${VOUCH_DIR_NAME} directory found. Run \`vouch init\` first.`,
  );
}

export function repoRootFromVouchDir(vouchDir: string): string {
  return dirname(resolve(vouchDir));
}

export function resolveVouchDir(options: { cwd?: string; vouchDir?: string }): {
  vouchDir: string;
  repoRoot: string;
} {
  if (options.vouchDir) {
    const vouchDir = resolve(options.cwd ?? process.cwd(), options.vouchDir);
    if (!existsSync(vouchDir)) {
      throw new VouchError(`Vouch directory does not exist: ${vouchDir}`);
    }
    return { vouchDir, repoRoot: repoRootFromVouchDir(vouchDir) };
  }
  const vouchDir = findVouchDir(options.cwd);
  return { vouchDir, repoRoot: repoRootFromVouchDir(vouchDir) };
}

export function ensureDir(path: string): void {
  mkdirSync(path, { recursive: true });
}

export function toPosix(path: string): string {
  return path.split("\\").join("/");
}

export function displayPath(repoRoot: string, path: string): string {
  const absolute = isAbsolute(path) ? path : resolve(repoRoot, path);
  return toPosix(relative(repoRoot, absolute));
}

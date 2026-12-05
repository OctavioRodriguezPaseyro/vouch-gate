import { matchesGlob } from "node:path";

const DOT_PREFIX = "__vouch_dot__";

function dotSafe(value: string): string {
  return value
    .replace(/\\/g, "/")
    .split("/")
    .map((segment) =>
      segment.startsWith(".") ? `${DOT_PREFIX}${segment.slice(1)}` : segment,
    )
    .join("/");
}

/**
 * Match a repository-relative path against a glob with dot:true semantics.
 * Node's built-in matcher does not match dotfiles with `*`/`**`; rewriting
 * leading dots keeps the Vouch scope behavior stable without a dependency.
 */
export function isMatch(path: string, pattern: string): boolean {
  return matchesGlob(dotSafe(path), dotSafe(pattern));
}

export function matchesAny(path: string, patterns: string[]): boolean {
  return patterns.some((pattern) => isMatch(path, pattern));
}

export function validatePattern(pattern: string): void {
  matchesGlob("__vouch_probe__", dotSafe(pattern));
}

import path from "node:path";
import { VouchError } from "./errors.js";

const DOT_PREFIX = "__vouch_dot__";

type GlobMatcher = (path: string, pattern: string) => boolean;

function globMatcher(): GlobMatcher {
  const matcher = (path as unknown as { matchesGlob?: GlobMatcher })
    .matchesGlob;
  if (typeof matcher !== "function") {
    throw new VouchError(
      `Vouch requires Node.js 22.5.0 or newer; this process is ${process.version}.`,
      2,
    );
  }
  return matcher;
}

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
  return globMatcher()(dotSafe(path), dotSafe(pattern));
}

export function matchesAny(path: string, patterns: string[]): boolean {
  return patterns.some((pattern) => isMatch(path, pattern));
}

export function validatePattern(pattern: string): void {
  globMatcher()("__vouch_probe__", dotSafe(pattern));
}

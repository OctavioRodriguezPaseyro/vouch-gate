import { matchesAny } from "./glob.js";
import type { Scope, ScopeResult } from "../schema/index.js";
import { toPosix } from "./paths.js";

export function evaluateScope(files: string[], scope: Scope): ScopeResult {
  const allow = (path: string): boolean => matchesAny(path, scope.allow);
  const deny = (path: string): boolean => matchesAny(path, scope.deny);

  const violations: ScopeResult["violations"] = [];
  const actual = files.map(toPosix).sort();

  for (const path of actual) {
    if (scope.deny.length > 0 && deny(path)) {
      violations.push({ path, reason: "matches a denied path" });
      continue;
    }
    if (!allow(path)) {
      violations.push({ path, reason: "outside the allowed scope" });
    }
  }

  return {
    allowed: scope.allow,
    actual,
    violations,
  };
}

import { createHash } from "node:crypto";

const FINGERPRINT_VERSION = "mutation-fingerprint/v2";
const MATCH_KEY_VERSION = "mutation-match/v2";

function digest(parts) {
  return createHash("sha256").update(parts.join("\0")).digest("hex");
}

/**
 * Strict mutation identity. Two mutants in the same execution must not share
 * this value. It binds the subject (repository, source hash, head commit), the
 * mutation, the full source range, and the original span text.
 */
export function mutationFingerprint({
  source,
  mutator,
  replacement,
  startLine,
  startColumn,
  endLine,
  endColumn,
  sourceSpan,
  sourceSha256,
  repository,
  headCommit,
}) {
  return digest([
    FINGERPRINT_VERSION,
    repository ?? "",
    source ?? "",
    sourceSha256 ?? "",
    headCommit ?? "",
    mutator ?? "",
    replacement ?? "",
    String(startLine ?? ""),
    String(startColumn ?? ""),
    String(endLine ?? ""),
    String(endColumn ?? ""),
    sourceSpan ?? "",
  ]);
}

/**
 * Line-shift-tolerant comparison key. This is not an adjudication identity; it
 * exists only to match the same mutation across base/head versions. It excludes
 * line numbers and subject identity on purpose.
 */
export function mutationMatchKey({ source, mutator, replacement, line }) {
  return digest([
    MATCH_KEY_VERSION,
    source ?? "",
    mutator ?? "",
    replacement ?? "",
    (line ?? "").trim(),
  ]);
}

export function fingerprintCollisions(mutants) {
  const byFingerprint = new Map();
  for (const mutant of mutants) {
    if (typeof mutant.fingerprint !== "string" || mutant.fingerprint === "") {
      continue;
    }
    const ids = byFingerprint.get(mutant.fingerprint) ?? [];
    ids.push(String(mutant.id ?? "unknown"));
    byFingerprint.set(mutant.fingerprint, ids);
  }
  return [...byFingerprint.entries()]
    .filter(([, ids]) => ids.length > 1)
    .map(([fingerprint, ids]) => ({ fingerprint, ids }));
}

/**
 * One-to-one matching by line-shift-tolerant key. Duplicate identities are
 * paired in input order; no line-proximity or fuzzy matching is performed.
 */
export function matchMutationSets(baseMutants, headMutants, source) {
  const byKey = new Map();
  for (const mutant of baseMutants) {
    const key = mutationMatchKey({
      source,
      mutator: mutant.mutatorName,
      replacement: mutant.replacement,
      line: mutant.line,
    });
    const queue = byKey.get(key) ?? [];
    queue.push(mutant);
    byKey.set(key, queue);
  }

  const matched = [];
  const added = [];
  for (const mutant of headMutants) {
    const key = mutationMatchKey({
      source,
      mutator: mutant.mutatorName,
      replacement: mutant.replacement,
      line: mutant.line,
    });
    const queue = byKey.get(key);
    if (queue && queue.length > 0) {
      matched.push({ base: queue.shift(), head: mutant, matchKey: key });
    } else {
      added.push({ head: mutant, matchKey: key });
    }
  }

  const removed = [];
  for (const queue of byKey.values()) {
    for (const mutant of queue) {
      removed.push({
        base: mutant,
        matchKey: mutationMatchKey({
          source,
          mutator: mutant.mutatorName,
          replacement: mutant.replacement,
          line: mutant.line,
        }),
      });
    }
  }

  return { matched, added, removed };
}

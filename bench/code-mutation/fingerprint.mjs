import { createHash } from "node:crypto";

/**
 * Conservative mutation identity. A mutation matches only when the source
 * path, mutator, replacement, and trimmed original source line are identical.
 * Line numbers are intentionally excluded so insertions before the mutation
 * do not break identity.
 */
export function mutationFingerprint({ source, mutator, replacement, line }) {
  return createHash("sha256")
    .update(`${source}\0${mutator}\0${replacement}\0${line.trim()}`)
    .digest("hex")
    .slice(0, 16);
}

function keyOf(mutant) {
  return mutationFingerprint({
    source: mutant.source ?? "",
    mutator: mutant.mutator ?? mutant.mutatorName,
    replacement: mutant.replacement,
    line: mutant.line ?? "",
  });
}

/**
 * One-to-one matching by exact fingerprint. Duplicate identities are paired in
 * input order; no line-proximity or fuzzy matching is performed.
 */
export function matchMutationSets(baseMutants, headMutants, source) {
  const byFingerprint = new Map();
  for (const mutant of baseMutants) {
    const key = mutationFingerprint({
      source,
      mutator: mutant.mutatorName,
      replacement: mutant.replacement,
      line: mutant.line,
    });
    const queue = byFingerprint.get(key) ?? [];
    queue.push(mutant);
    byFingerprint.set(key, queue);
  }

  const matched = [];
  const added = [];
  for (const mutant of headMutants) {
    const key = mutationFingerprint({
      source,
      mutator: mutant.mutatorName,
      replacement: mutant.replacement,
      line: mutant.line,
    });
    const queue = byFingerprint.get(key);
    if (queue && queue.length > 0) {
      matched.push({ base: queue.shift(), head: mutant, fingerprint: key });
    } else {
      added.push({ head: mutant, fingerprint: key });
    }
  }

  const removed = [];
  for (const queue of byFingerprint.values()) {
    for (const mutant of queue) {
      removed.push({
        base: mutant,
        fingerprint: mutationFingerprint({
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

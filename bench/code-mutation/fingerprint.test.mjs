import assert from "node:assert/strict";
import { test } from "node:test";
import { matchMutationSets, mutationFingerprint } from "./fingerprint.mjs";

const base = {
  source: "src/a.ts",
  mutator: "ConditionalExpression",
  replacement: "false",
  line: "if (ready) return value;",
};

test("matches the same mutation when code shifts lines", () => {
  const shifted = { ...base, lineNumber: 42 };
  assert.equal(mutationFingerprint(base), mutationFingerprint(shifted));
});

test("does not match across a renamed file", () => {
  assert.notEqual(
    mutationFingerprint(base),
    mutationFingerprint({ ...base, source: "src/b.ts" }),
  );
});

test("does not approximate a formatting or content change", () => {
  assert.notEqual(
    mutationFingerprint(base),
    mutationFingerprint({ ...base, line: "if ( ready ) return value;" }),
  );
});

test("pairs duplicate identities one-to-one", () => {
  const baseMutants = [
    {
      line: base.line,
      mutatorName: base.mutator,
      replacement: base.replacement,
    },
    {
      line: base.line,
      mutatorName: base.mutator,
      replacement: base.replacement,
    },
  ];
  const headMutants = [
    {
      line: base.line,
      mutatorName: base.mutator,
      replacement: base.replacement,
    },
  ];
  const result = matchMutationSets(baseMutants, headMutants, base.source);
  assert.equal(result.matched.length, 1);
  assert.equal(result.added.length, 0);
  assert.equal(result.removed.length, 1);
});

test("reports added and removed mutations without fuzzy matches", () => {
  const baseMutants = [
    {
      line: base.line,
      mutatorName: base.mutator,
      replacement: base.replacement,
    },
  ];
  const headMutants = [
    {
      line: "if (ready) return other;",
      mutatorName: base.mutator,
      replacement: base.replacement,
    },
  ];
  const result = matchMutationSets(baseMutants, headMutants, base.source);
  assert.equal(result.matched.length, 0);
  assert.equal(result.added.length, 1);
  assert.equal(result.removed.length, 1);
});

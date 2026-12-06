import assert from "node:assert/strict";
import { test } from "node:test";
import {
  fingerprintCollisions,
  matchMutationSets,
  mutationFingerprint,
  mutationMatchKey,
} from "./fingerprint.mjs";

const base = {
  source: "src/a.ts",
  mutator: "ConditionalExpression",
  replacement: "false",
  startLine: 10,
  startColumn: 3,
  endLine: 10,
  endColumn: 12,
  sourceSpan: "if (ready) return value;",
  sourceSha256: "source-a",
  repository: "github.com/acme/repo",
  headCommit: "head-a",
  line: "if (ready) return value;",
};

test("strict identity changes when code shifts lines", () => {
  const shifted = { ...base, startLine: 42, endLine: 42 };
  assert.notEqual(mutationFingerprint(base), mutationFingerprint(shifted));
  assert.equal(mutationMatchKey(base), mutationMatchKey(shifted));
});

test("strict identity does not match across a renamed file", () => {
  assert.notEqual(
    mutationFingerprint(base),
    mutationFingerprint({ ...base, source: "src/b.ts" }),
  );
  assert.notEqual(
    mutationMatchKey(base),
    mutationMatchKey({ ...base, source: "src/b.ts" }),
  );
});

test("strict identity does not approximate a formatting or content change", () => {
  assert.notEqual(
    mutationFingerprint(base),
    mutationFingerprint({
      ...base,
      sourceSpan: "if ( ready ) return value;",
      line: "if ( ready ) return value;",
    }),
  );
  assert.notEqual(
    mutationMatchKey(base),
    mutationMatchKey({ ...base, line: "if ( ready ) return value;" }),
  );
});

test("strict identity includes the full source range", () => {
  assert.notEqual(
    mutationFingerprint(base),
    mutationFingerprint({ ...base, endColumn: 26 }),
  );
});

test("strict identity includes the subject source version", () => {
  assert.notEqual(
    mutationFingerprint(base),
    mutationFingerprint({ ...base, sourceSha256: "source-b" }),
  );
  assert.notEqual(
    mutationFingerprint(base),
    mutationFingerprint({ ...base, headCommit: "head-b" }),
  );
});

test("fingerprint collisions are fail-closed", () => {
  const collisions = fingerprintCollisions([
    { id: "7", fingerprint: "same" },
    { id: "10", fingerprint: "same" },
    { id: "11", fingerprint: "other" },
  ]);
  assert.deepEqual(collisions, [{ fingerprint: "same", ids: ["7", "10"] }]);
  assert.deepEqual(fingerprintCollisions([{ id: "1", fingerprint: "a" }]), []);
});

test("pairs duplicate match keys one-to-one", () => {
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

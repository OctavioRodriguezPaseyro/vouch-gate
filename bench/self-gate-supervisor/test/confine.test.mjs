import assert from "node:assert/strict";
import {
  mkdtempSync,
  mkdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { readConfinedCheck } from "../supervisor.mjs";

const MAX_CHECK_BYTES = 1_048_576;

function makeRoot() {
  const base = mkdtempSync(join(tmpdir(), "vouch-confine-"));
  const checks = join(base, "checks");
  mkdirSync(checks);
  return { base, checks };
}

test("accepts a regular check inside the allowed root", () => {
  const { base, checks } = makeRoot();
  try {
    const file = join(checks, "ok.sh");
    writeFileSync(file, "#!/bin/sh\necho ok\n");
    assert.equal(
      readConfinedCheck(file, checks).toString(),
      "#!/bin/sh\necho ok\n",
    );
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test("rejects a check outside the allowed root", () => {
  const { base, checks } = makeRoot();
  const outsideBase = mkdtempSync(join(tmpdir(), "vouch-confine-outside-"));
  try {
    const outside = join(outsideBase, "outside.sh");
    writeFileSync(outside, "#!/bin/sh\necho outside\n");
    assert.throws(() => readConfinedCheck(outside, checks), /escapes/);
  } finally {
    rmSync(base, { recursive: true, force: true });
    rmSync(outsideBase, { recursive: true, force: true });
  }
});

test("rejects a symlink check", () => {
  const { base, checks } = makeRoot();
  const outsideBase = mkdtempSync(join(tmpdir(), "vouch-confine-target-"));
  try {
    const target = join(outsideBase, "target.sh");
    writeFileSync(target, "#!/bin/sh\necho target\n");
    const link = join(checks, "link.sh");
    symlinkSync(target, link);
    assert.throws(() => readConfinedCheck(link, checks));
  } finally {
    rmSync(base, { recursive: true, force: true });
    rmSync(outsideBase, { recursive: true, force: true });
  }
});

test("rejects a check over the size limit", () => {
  const { base, checks } = makeRoot();
  try {
    const file = join(checks, "large.sh");
    writeFileSync(file, Buffer.alloc(MAX_CHECK_BYTES + 1, 0x20));
    assert.throws(() => readConfinedCheck(file, checks), /exceeds/);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

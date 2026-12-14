import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  inspectVouchCli,
  prepareGateWorkspace,
  runPublishedGate,
  runVouchWorker,
} from "../gate.mjs";

function fakeCli({ gateExit = 0 } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "vouch-fake-cli-"));
  const path = join(dir, "vouch");
  writeFileSync(
    path,
    `#!/bin/sh
if [ "$1" = "--version" ]; then echo "0.13.7"; exit 0; fi
if [ "$1" = "gate" ]; then
  echo "gate args: $@"
  ${gateExit === 0 ? 'echo "Vouch gate passed."' : 'echo "Vouch gate failed." >&2'}
  exit ${gateExit}
fi
if [ "$1" = "--cwd" ]; then
  cwd="$2"; shift 2
  if [ "$1" = "run" ]; then
    mkdir -p "$cwd/.vouch"
    printf '{"fake":true}\\n' > "$cwd/.vouch/evidence.json"
    echo "run ok"
    exit 0
  fi
fi
exit 2
`,
    { mode: 0o755 },
  );
  chmodSync(path, 0o755);
  return { path, dir };
}

function git(cwd, ...args) {
  const result = spawnSync("git", args, { cwd, encoding: "utf8" });
  if (result.status !== 0) {
    throw new Error(result.stderr || `git ${args.join(" ")} failed`);
  }
  return result.stdout.trim();
}

function tempRepo() {
  const dir = mkdtempSync(join(tmpdir(), "vouch-gate-test-"));
  git(dir, "init", "-q");
  git(dir, "config", "user.email", "test@example.com");
  git(dir, "config", "user.name", "Test");
  writeFileSync(join(dir, "base.txt"), "base\n");
  spawnSync("mkdir", ["-p", join(dir, ".vouch")]);
  writeFileSync(join(dir, ".vouch", "policy.yaml"), "version: 1\n");
  git(dir, "add", ".");
  git(dir, "commit", "-qm", "base");
  const base = git(dir, "rev-parse", "HEAD");
  writeFileSync(join(dir, "head.txt"), "head\n");
  writeFileSync(join(dir, ".vouch", "policy.yaml"), "version: 2\n");
  git(dir, "add", ".");
  git(dir, "commit", "-qm", "head");
  const head = git(dir, "rev-parse", "HEAD");
  return { dir, base, head };
}

test("inspects and runs the published CLI adapter", () => {
  const fake = fakeCli();
  try {
    const cli = inspectVouchCli(fake.path);
    assert.equal(cli.version, "0.13.7");
    assert.match(cli.sha256, /^[0-9a-f]{64}$/);
    const workspace = mkdtempSync(join(tmpdir(), "vouch-gate-run-"));
    try {
      writeFileSync(join(workspace, "evidence.json"), "{}\n");
      const result = runPublishedGate({
        cli,
        workspace,
        bundlePath: join(workspace, "evidence.json"),
        expectBase: "b".repeat(40),
      });
      assert.equal(result.exitCode, 0);
      assert.match(result.stdout, /Vouch gate passed/);
    } finally {
      rmSync(workspace, { recursive: true, force: true });
    }
  } finally {
    rmSync(fake.dir, { recursive: true, force: true });
  }
});

test("maps a red published gate to a non-zero exit", () => {
  const fake = fakeCli({ gateExit: 1 });
  try {
    const cli = inspectVouchCli(fake.path);
    const workspace = mkdtempSync(join(tmpdir(), "vouch-gate-run-"));
    try {
      const result = runPublishedGate({
        cli,
        workspace,
        bundlePath: join(workspace, "evidence.json"),
        expectBase: "b".repeat(40),
      });
      assert.equal(result.exitCode, 1);
      assert.match(result.stderr, /Vouch gate failed/);
    } finally {
      rmSync(workspace, { recursive: true, force: true });
    }
  } finally {
    rmSync(fake.dir, { recursive: true, force: true });
  }
});

test("prepares a worktree with the base trust base and head code", () => {
  const repo = tempRepo();
  try {
    const workspace = prepareGateWorkspace({
      repoRoot: repo.dir,
      headSha: repo.head,
      baseSha: repo.base,
    });
    try {
      assert.equal(
        readFileSync(join(workspace.worktree, ".vouch", "policy.yaml"), "utf8"),
        "version: 1\n",
      );
      assert.equal(
        readFileSync(join(workspace.worktree, "head.txt"), "utf8"),
        "head\n",
      );
    } finally {
      workspace.cleanup();
    }
    assert.equal(existsSync(workspace.worktree), false);
  } finally {
    rmSync(repo.dir, { recursive: true, force: true });
  }
});

test("runs the worker and hashes the bundle", () => {
  const repo = tempRepo();
  const fake = fakeCli();
  try {
    const cli = inspectVouchCli(fake.path);
    const worker = runVouchWorker({
      cli,
      repoRoot: repo.dir,
      headSha: repo.head,
      baseSha: repo.base,
      mergeBase: repo.base,
      skipBuild: true,
    });
    try {
      assert.match(worker.bundleSha256, /^[0-9a-f]{64}$/);
      assert.equal(readFileSync(worker.bundlePath, "utf8"), '{"fake":true}\n');
    } finally {
      worker.cleanup();
    }
  } finally {
    rmSync(fake.dir, { recursive: true, force: true });
    rmSync(repo.dir, { recursive: true, force: true });
  }
});

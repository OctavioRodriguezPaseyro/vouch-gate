#!/usr/bin/env node
import { spawnSync } from "node:child_process";

function usage() {
  console.error(
    "usage: node scripts/check-dco.mjs --base <commit> [--head <commit>]",
  );
  process.exit(2);
}

const args = process.argv.slice(2);
let base = "";
let head = "HEAD";
for (let index = 0; index < args.length; index += 1) {
  if (args[index] === "--base") {
    base = args[index + 1] ?? "";
    index += 1;
  } else if (args[index] === "--head") {
    head = args[index + 1] ?? "";
    index += 1;
  } else {
    usage();
  }
}
if (!base) usage();

function git(gitArgs) {
  const result = spawnSync("git", gitArgs, { encoding: "utf8" });
  if (result.status !== 0) {
    console.error(result.stderr.trim() || `git ${gitArgs.join(" ")} failed`);
    process.exit(2);
  }
  return result.stdout.trim();
}

const commits = git(["rev-list", `${base}..${head}`])
  .split("\n")
  .map((line) => line.trim())
  .filter(Boolean);

if (commits.length === 0) {
  console.log("DCO: no commits in range.");
  process.exit(0);
}

let missing = 0;
for (const commit of commits) {
  const message = git(["log", "-1", "--format=%B", commit]);
  if (!/^Signed-off-by: .+$/m.test(message)) {
    console.error(`Missing Signed-off-by in ${commit}`);
    missing = 1;
  }
}

if (missing) process.exit(1);
console.log(`DCO: ${commits.length} commit(s) carry Signed-off-by.`);

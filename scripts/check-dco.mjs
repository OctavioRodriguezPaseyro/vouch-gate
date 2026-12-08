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

function trailerLines(message) {
  const parsed = spawnSync("git", ["interpret-trailers", "--parse"], {
    input: message,
    encoding: "utf8",
  });
  if (parsed.status !== 0) {
    console.error(parsed.stderr.trim() || "git interpret-trailers failed");
    process.exit(2);
  }
  const lines = parsed.stdout
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.some((line) => /^Signed-off-by:\s*/i.test(line))) return lines;

  // Dependabot and some bots put the sign-off in a metadata paragraph that
  // `git interpret-trailers` does not recognize because of the `...` marker.
  // Fall back to the final paragraph, never to an arbitrary earlier line.
  const paragraphs = message.trim().split(/\n\s*\n/);
  const last = paragraphs[paragraphs.length - 1] ?? "";
  return last
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

const BOT_SIGNOFFS = new Map([
  ["49699333+dependabot[bot]@users.noreply.github.com", "support@github.com"],
]);

function signoffEmail(line) {
  const value = line.replace(/^Signed-off-by:\s*/i, "").trim();
  const match = /^.+?\s*<([^>]+)>$/.exec(value);
  return match ? match[1].trim().toLowerCase() : null;
}

let failed = 0;
for (const commit of commits) {
  const message = git(["log", "-1", "--format=%B", commit]);
  const authorEmail = git(["log", "-1", "--format=%ae", commit]).toLowerCase();
  const trailers = trailerLines(message);
  const signoffs = trailers.filter((line) => /^Signed-off-by:\s*/i.test(line));

  if (signoffs.length === 0) {
    console.error(
      `Missing Signed-off-by in the final trailer block of ${commit}`,
    );
    failed = 1;
    continue;
  }

  const allowedBotEmail = BOT_SIGNOFFS.get(authorEmail);
  if (
    !signoffs.some((line) => {
      const email = signoffEmail(line);
      return email === authorEmail || email === allowedBotEmail;
    })
  ) {
    console.error(
      `Signed-off-by in ${commit} does not match the author email ${authorEmail}`,
    );
    failed = 1;
  }
}

if (failed) process.exit(1);
console.log(
  `DCO: ${commits.length} commit(s) carry an author-matching Signed-off-by trailer.`,
);

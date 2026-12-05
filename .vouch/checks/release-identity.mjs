import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";

const root = process.env.VOUCH_REPO_ROOT ?? process.cwd();
const fixturePath = process.env.VOUCH_FIXTURE;

function emit(status, code, summary, details = {}) {
  const result = { status, code, summary, details };
  const resultFile = process.env.VOUCH_RESULT_FILE;
  if (resultFile) writeFileSync(resultFile, JSON.stringify(result));
  else console.log(JSON.stringify(result));
  process.exit(status === "pass" ? 0 : 1);
}

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function sha256File(path) {
  return `sha256:${createHash("sha256").update(readFileSync(path)).digest("hex")}`;
}

function git(args) {
  const result = spawnSync("git", args, {
    cwd: root,
    encoding: "utf8",
  });
  return result.status === 0 ? result.stdout.trim() : null;
}

function realIdentity() {
  const pkg = readJson(join(root, "package.json"));
  const lock = readJson(join(root, "package-lock.json"));
  const versionSource = readFileSync(join(root, "src", "version.ts"), "utf8");
  const sourceVersion =
    versionSource.match(/VERSION\s*=\s*"([^"]+)"/)?.[1] ?? null;
  const action = parse(readFileSync(join(root, "action.yml"), "utf8"));
  const actionVersion = action?.inputs?.version?.default ?? null;
  const tags = git(["tag", "--list", "v*"])?.split("\n").filter(Boolean) ?? [];
  const described = git(["describe", "--tags", "--always"]);
  const head = git(["rev-parse", "HEAD"]);
  const candidateTag = tags.includes(`v${pkg.version}`)
    ? `v${pkg.version}`
    : (tags.find((tag) => tag.startsWith("v")) ?? null);
  const tagCommit = candidateTag
    ? git(["rev-parse", `${candidateTag}^{commit}`])
    : null;
  const tagIsAncestor =
    tagCommit && head
      ? git(["merge-base", "--is-ancestor", tagCommit, head]) !== null
      : false;
  const cli = join(root, "dist", "cli.js");
  const cliSha = existsSync(cli) ? sha256File(cli) : null;
  const releasePath = join(root, "release.json");
  const release = existsSync(releasePath) ? readJson(releasePath) : null;

  return {
    package_version: pkg.version,
    lock_version: lock.version,
    source_version: sourceVersion,
    action_version: actionVersion,
    tag: candidateTag,
    head,
    tag_commit: tagCommit,
    tag_is_ancestor: tagIsAncestor,
    head_is_release_commit: head === tagCommit,
    described,
    cli_sha256: cliSha,
    recorded_cli_sha256: release?.cli_sha256 ?? null,
    recorded_version: release?.version ?? null,
    recorded_tag: release?.tag ?? null,
    release_manifest: release !== null,
  };
}

const identity = fixturePath ? readJson(fixturePath) : realIdentity();

const issues = [];
const add = (code, message) => issues.push({ code, message });

const versions = [
  ["package_version", identity.package_version],
  ["lock_version", identity.lock_version],
  ["source_version", identity.source_version],
].filter(([, value]) => value !== identity.package_version);
if (versions.length > 0) {
  add(
    "SOURCE_VERSION_MISMATCH",
    `version mismatch: ${versions.map(([key, value]) => `${key}=${value}`).join(", ")}`,
  );
}
if (identity.action_version !== identity.package_version) {
  add(
    "ACTION_VERSION_MISMATCH",
    `action.yml default ${identity.action_version} != package ${identity.package_version}`,
  );
}
const expectedTag = `v${identity.package_version}`;
if (!identity.tag || identity.tag !== expectedTag) {
  add("TAG_MISMATCH", `tag ${identity.tag ?? "(none)"} != ${expectedTag}`);
} else if (identity.tag_commit !== identity.head && !identity.tag_is_ancestor) {
  add(
    "HEAD_NOT_TAGGED",
    `tag ${identity.tag} points at ${identity.tag_commit?.slice(0, 12)}, which is not an ancestor of HEAD ${identity.head?.slice(0, 12)}`,
  );
}
if (!identity.release_manifest) {
  add(
    "RELEASE_MANIFEST_MISSING",
    "release.json is missing; CLI hash is not recorded",
  );
} else {
  if (identity.recorded_version !== identity.package_version) {
    add(
      "RELEASE_MANIFEST_VERSION_MISMATCH",
      `release.json version ${identity.recorded_version} != package ${identity.package_version}`,
    );
  }
  if (identity.recorded_tag !== expectedTag) {
    add(
      "RELEASE_MANIFEST_TAG_MISMATCH",
      `release.json tag ${identity.recorded_tag} != ${expectedTag}`,
    );
  }
  // A feature branch after the release may change the CLI without changing
  // the released artifact. Only the release commit must match release.json.
  if (
    identity.head === identity.tag_commit &&
    identity.cli_sha256 !== identity.recorded_cli_sha256
  ) {
    add(
      "CLI_HASH_MISMATCH",
      `CLI hash ${identity.cli_sha256} != recorded ${identity.recorded_cli_sha256}`,
    );
  }
}

if (issues.length > 0) {
  emit(
    "fail",
    "RELEASE_IDENTITY_MISMATCH",
    `release identity has ${issues.length} issue(s)`,
    { issues, identity },
  );
}

emit("pass", "OK", "release identity is consistent", { identity });

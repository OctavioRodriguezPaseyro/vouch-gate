import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const errors: string[] = [];

function read(path: string): string {
  return readFileSync(join(root, path), "utf8");
}

function requireText(path: string, needle: string, label: string): void {
  if (!read(path).includes(needle)) {
    errors.push(`${path}: missing ${label} (${needle})`);
  }
}

const pkg = JSON.parse(read("package.json")) as { version: string };
const release = JSON.parse(read("release.json")) as {
  version: string;
  tag: string;
};
const version = pkg.version;

if (release.version !== version) {
  errors.push(
    `release.json version ${release.version} != package.json ${version}`,
  );
}
if (release.tag !== `v${version}`) {
  errors.push(`release.json tag ${release.tag} != v${version}`);
}

requireText("src/version.ts", `VERSION = "${version}"`, "source version");
requireText("action.yml", `default: "${version}"`, "action version");
requireText(
  "src/commands/init.ts",
  `vouch-gate@${version}`,
  "init workflow version",
);
requireText("README.md", `vouch-gate@${version}`, "README install version");
requireText(
  "docs/quickstart.md",
  `vouch-gate@${version}`,
  "quickstart install version",
);
requireText(
  "docs/pilot/install.md",
  `vouch-gate@${version}`,
  "pilot install version",
);
requireText("docs/github-action.md", `@v${version}`, "action tag example");
requireText(
  "docs/github-action.md",
  `version: "${version}"`,
  "action input example",
);
requireText("CHANGELOG.md", `## [${version}]`, "changelog entry");

if (errors.length > 0) {
  console.error("Release documentation is inconsistent:");
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

console.log(`Release documentation matches v${version}.`);

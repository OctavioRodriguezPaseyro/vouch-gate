import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";
import { createFakeWorker, runController } from "./controller.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(HERE, "../..");
const git = (...args) =>
  execFileSync("git", args, { cwd: repoRoot, encoding: "utf8" }).trim();

const headSha = git("rev-parse", "HEAD");
let baseSha;
try {
  baseSha = git("rev-parse", "origin/main");
} catch {
  baseSha = git("rev-parse", "main");
}
const mergeBaseSha = git("merge-base", headSha, baseSha);

const event = {
  action: "completed",
  repository: { full_name: "OctavioRodriguezPaseyro/vouch-gate" },
  workflow_run: {
    id: 999_001,
    run_attempt: 1,
    name: "vouch",
    path: ".github/workflows/vouch.yml",
    event: "pull_request",
    status: "completed",
    conclusion: "success",
    head_sha: headSha,
    head_branch: "prototype/self-gate-controller",
    pull_requests: [{ number: 42 }],
  },
};

const pr = {
  number: 42,
  state: "open",
  head: { sha: headSha },
  base: { sha: baseSha },
};

const result = await runController({
  event,
  pr,
  repoRoot,
  checkPath: join(HERE, "fixtures", "demo-check.sh"),
  checkName: "controller-demo",
  worker: createFakeWorker({ exitCode: 0 }),
  defaultSha: baseSha,
  outDir: "/tmp/vouch-self-gate-controller-demo",
});

console.log(JSON.stringify(result.checkResult, null, 2));
console.log(`head:    ${headSha}`);
console.log(`base:    ${baseSha}`);
console.log(`merge:   ${mergeBaseSha}`);
console.log(`default: ${baseSha} (must not be the check target)`);
console.log(`result:  ${result.checkResultPath}`);
if (result.controllerEvidencePath) {
  console.log(`evidence: ${result.controllerEvidencePath}`);
}

if (
  !result.ok ||
  result.checkResult.head_sha !== headSha ||
  result.checkResult.head_sha === baseSha
) {
  console.error("controller demo failed");
  process.exit(1);
}

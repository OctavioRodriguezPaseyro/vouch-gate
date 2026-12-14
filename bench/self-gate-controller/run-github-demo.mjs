import { GitHubClient, resolveGithubContext } from "./github.mjs";

const args = process.argv.slice(2);
const options = {
  repository: "OctavioRodriguezPaseyro/vouch-gate",
  run: 49_279_691_572,
  pr: 113,
};
for (let index = 0; index < args.length; index += 1) {
  if (args[index] === "--repo") options.repository = args[++index];
  else if (args[index] === "--run") options.run = Number(args[++index]);
  else if (args[index] === "--pr") options.pr = Number(args[++index]);
  else throw new Error(`unknown argument: ${args[index]}`);
}

const client = new GitHubClient({ token: process.env.GITHUB_TOKEN });
const run = await client.getWorkflowRun(options.repository, options.run);
const event = {
  action: "completed",
  repository: { full_name: options.repository },
  workflow_run: {
    id: run.id,
    run_attempt: run.run_attempt,
    name: run.name,
    event: run.event,
    status: run.status,
    head_sha: run.head_sha,
    pull_requests: run.pull_requests,
  },
};
const context = await resolveGithubContext({ event, client });
console.log(
  JSON.stringify(
    {
      repository: context.eventInfo.repository,
      workflow_run: {
        id: context.run.id,
        attempt: context.run.run_attempt,
        event: context.run.event,
        status: context.run.status,
        head_sha: context.run.head_sha,
      },
      pull_request: context.prInfo,
    },
    null,
    2,
  ),
);

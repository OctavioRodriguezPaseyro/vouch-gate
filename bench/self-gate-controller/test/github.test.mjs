import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import test from "node:test";
import {
  GitHubClient,
  GitHubError,
  publishCheckResult,
  resolveGithubContext,
} from "../github.mjs";

const head = "a".repeat(40);
const base = "b".repeat(40);
const repository = "owner/repo";

const event = {
  action: "completed",
  repository: { full_name: repository },
  workflow_run: {
    id: 42,
    run_attempt: 1,
    name: "vouch",
    path: ".github/workflows/vouch.yml",
    event: "pull_request",
    status: "completed",
    head_sha: head,
    pull_requests: [{ number: 7 }],
  },
};

const run = {
  id: 42,
  run_attempt: 1,
  event: "pull_request",
  status: "completed",
  head_sha: head,
  repository: { full_name: repository },
  pull_requests: [{ number: 7 }],
};

const pr = {
  number: 7,
  state: "open",
  head: { sha: head },
  base: { sha: base },
};

const checkResult = {
  name: "vouch/trusted-gate",
  head_sha: head,
  conclusion: "success",
  title: "Trusted gate passed",
  summary: "authorized evidence",
  external_id: "42",
  controller_evidence_sha256: "c".repeat(64),
  created_at: "2026-12-10T00:00:00.000Z",
};

async function withServer(handler, callback) {
  const requests = [];
  const server = createServer(async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const body = chunks.length
      ? JSON.parse(Buffer.concat(chunks).toString())
      : null;
    requests.push({
      method: request.method,
      url: request.url,
      headers: request.headers,
      body,
    });
    await handler(request, response, body);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address();
  try {
    await callback(`http://127.0.0.1:${port}`, requests);
  } finally {
    server.close();
    await once(server, "close");
  }
}

test("resolves the PR context through the GitHub API", async () => {
  await withServer(
    (request, response) => {
      if (request.url === "/repos/owner/repo/actions/runs/42") {
        response.setHeader("content-type", "application/json");
        response.end(JSON.stringify(run));
        return;
      }
      if (request.url === "/repos/owner/repo/pulls/7") {
        response.setHeader("content-type", "application/json");
        response.end(JSON.stringify(pr));
        return;
      }
      response.statusCode = 404;
      response.end("{}");
    },
    async (apiBase, requests) => {
      const client = new GitHubClient({ token: "secret-token", apiBase });
      const context = await resolveGithubContext({ event, client });
      assert.equal(context.eventInfo.repository, repository);
      assert.equal(context.prInfo.headSha, head);
      assert.equal(context.prInfo.baseSha, base);
      assert.equal(requests.length, 2);
      assert.equal(requests[0].headers.authorization, "Bearer secret-token");
      assert.equal(requests[0].headers["x-github-api-version"], "2022-11-28");
    },
  );
});

test("rejects a workflow run with a different head", async () => {
  await withServer(
    (request, response) => {
      if (request.url.endsWith("/actions/runs/42")) {
        response.setHeader("content-type", "application/json");
        response.end(JSON.stringify({ ...run, head_sha: "f".repeat(40) }));
        return;
      }
      response.statusCode = 404;
      response.end("{}");
    },
    async (apiBase) => {
      const client = new GitHubClient({ token: "secret-token", apiBase });
      await assert.rejects(
        () => resolveGithubContext({ event, client }),
        /does not match event/,
      );
    },
  );
});

test("publishes a check run against the PR head", async () => {
  await withServer(
    (request, response, body) => {
      assert.equal(request.method, "POST");
      assert.equal(request.url, "/repos/owner/repo/check-runs");
      assert.equal(body.head_sha, head);
      assert.equal(body.name, "vouch/trusted-gate");
      assert.equal(body.status, "completed");
      assert.equal(body.conclusion, "success");
      response.statusCode = 201;
      response.setHeader("content-type", "application/json");
      response.end(JSON.stringify({ id: 1, ...body }));
    },
    async (apiBase, requests) => {
      const client = new GitHubClient({ token: "secret-token", apiBase });
      const published = await publishCheckResult({
        client,
        repository,
        checkResult,
      });
      assert.equal(published.response.id, 1);
      assert.equal(requests[0].body.head_sha, head);
      assert.equal(requests[0].headers.authorization, "Bearer secret-token");
    },
  );
});

test("rejects a check-run response for a different head", async () => {
  await withServer(
    (request, response, body) => {
      response.statusCode = 201;
      response.setHeader("content-type", "application/json");
      response.end(
        JSON.stringify({ id: 1, ...body, head_sha: "f".repeat(40) }),
      );
    },
    async (apiBase) => {
      const client = new GitHubClient({ token: "secret-token", apiBase });
      await assert.rejects(
        () =>
          publishCheckResult({
            client,
            repository,
            checkResult,
          }),
        /does not match/,
      );
    },
  );
});

test("surfaces GitHub API errors without exposing the token", async () => {
  await withServer(
    (request, response) => {
      response.statusCode = 403;
      response.end("forbidden");
    },
    async (apiBase) => {
      const client = new GitHubClient({ token: "secret-token", apiBase });
      await assert.rejects(
        () => client.getWorkflowRun(repository, 42),
        (error) => {
          assert.ok(error instanceof GitHubError);
          assert.equal(error.status, 403);
          assert.doesNotMatch(error.message, /secret-token/);
          return true;
        },
      );
    },
  );
});

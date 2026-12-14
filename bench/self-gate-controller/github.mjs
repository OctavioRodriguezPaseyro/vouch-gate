import { ControllerError, validateEvent, validatePr } from "./controller.mjs";

const API_VERSION = "2022-11-28";
const CHECK_NAME = "vouch/trusted-gate";

export class GitHubError extends Error {
  constructor(message, { status, method, path, body } = {}) {
    super(message);
    this.name = "GitHubError";
    this.status = status;
    this.method = method;
    this.path = path;
    this.body = body;
  }
}

export function splitRepo(fullName) {
  const parts = String(fullName ?? "").split("/");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new ControllerError(
      "EVENT_INVALID",
      `invalid repository full name: ${fullName}`,
    );
  }
  return parts;
}

export class GitHubClient {
  constructor({
    token,
    apiBase = "https://api.github.com",
    fetchImpl = globalThis.fetch,
  } = {}) {
    this.token = token ?? null;
    this.apiBase = apiBase.replace(/\/+$/, "");
    this.fetchImpl = fetchImpl;
    if (typeof this.fetchImpl !== "function") {
      throw new Error("GitHubClient requires fetch");
    }
  }

  async request(method, path, body) {
    const url = `${this.apiBase}${path.startsWith("/") ? path : `/${path}`}`;
    const headers = {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": API_VERSION,
      "User-Agent": "vouch-self-gate-controller-prototype",
    };
    if (this.token) headers.Authorization = `Bearer ${this.token}`;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const response = await this.fetchImpl(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }
    if (!response.ok) {
      throw new GitHubError(
        `GitHub API ${method} ${path} failed with ${response.status}`,
        {
          status: response.status,
          method,
          path,
          body: typeof data === "string" ? data.slice(0, 500) : data,
        },
      );
    }
    return data;
  }

  getWorkflowRun(repository, runId) {
    const [owner, repo] = splitRepo(repository);
    return this.request("GET", `/repos/${owner}/${repo}/actions/runs/${runId}`);
  }

  getPullRequest(repository, number) {
    const [owner, repo] = splitRepo(repository);
    return this.request("GET", `/repos/${owner}/${repo}/pulls/${number}`);
  }

  createCheckRun(repository, payload) {
    const [owner, repo] = splitRepo(repository);
    return this.request("POST", `/repos/${owner}/${repo}/check-runs`, payload);
  }
}

export function verifyWorkflowRun(run, eventInfo) {
  if (!run || typeof run !== "object") {
    throw new ControllerError(
      "EVENT_INVALID",
      "GitHub workflow run is missing",
    );
  }
  if (run.id !== eventInfo.runId) {
    throw new ControllerError(
      "EVENT_INVALID",
      `workflow run id mismatch: ${run.id} != ${eventInfo.runId}`,
    );
  }
  if (run.run_attempt !== eventInfo.runAttempt) {
    throw new ControllerError(
      "EVENT_INVALID",
      `workflow run attempt mismatch: ${run.run_attempt} != ${eventInfo.runAttempt}`,
    );
  }
  if (run.event !== "pull_request") {
    throw new ControllerError(
      "EVENT_INVALID",
      `workflow run event is not pull_request: ${run.event}`,
    );
  }
  if (run.status !== "completed") {
    throw new ControllerError(
      "EVENT_INVALID",
      `workflow run is not completed: ${run.status}`,
    );
  }
  if (run.head_sha !== eventInfo.headSha) {
    throw new ControllerError(
      "PR_HEAD_MISMATCH",
      `workflow run head ${run.head_sha} does not match event ${eventInfo.headSha}`,
    );
  }
  if (
    run.repository?.full_name &&
    run.repository.full_name !== eventInfo.repository
  ) {
    throw new ControllerError(
      "EVENT_INVALID",
      `workflow run repository ${run.repository.full_name} does not match ${eventInfo.repository}`,
    );
  }
  const prs = run.pull_requests;
  if (
    !Array.isArray(prs) ||
    !prs.some((entry) => entry?.number === eventInfo.prNumber)
  ) {
    throw new ControllerError(
      "EVENT_INVALID",
      "workflow run does not reference the expected pull request",
    );
  }
  return run;
}

export async function resolveGithubContext({ event, client }) {
  const eventInfo = validateEvent(event);
  const run = await client.getWorkflowRun(
    eventInfo.repository,
    eventInfo.runId,
  );
  verifyWorkflowRun(run, eventInfo);
  const pr = await client.getPullRequest(
    eventInfo.repository,
    eventInfo.prNumber,
  );
  const prInfo = validatePr(pr, eventInfo);
  return { eventInfo, prInfo, run };
}

export function checkRunPayload(checkResult) {
  if (!checkResult || checkResult.name !== CHECK_NAME) {
    throw new ControllerError(
      "CHECK_PUBLISH_INVALID",
      `unexpected check name: ${checkResult?.name}`,
    );
  }
  if (
    checkResult.conclusion !== "success" &&
    checkResult.conclusion !== "failure"
  ) {
    throw new ControllerError(
      "CHECK_PUBLISH_INVALID",
      `invalid check conclusion: ${checkResult.conclusion}`,
    );
  }
  return {
    name: checkResult.name,
    head_sha: checkResult.head_sha,
    status: "completed",
    conclusion: checkResult.conclusion,
    external_id:
      checkResult.external_id === null || checkResult.external_id === undefined
        ? undefined
        : String(checkResult.external_id),
    output: {
      title: String(checkResult.title ?? "").slice(0, 255),
      summary: String(checkResult.summary ?? "").slice(0, 60_000),
    },
  };
}

export async function publishCheckResult({ client, repository, checkResult }) {
  const payload = checkRunPayload(checkResult);
  const response = await client.createCheckRun(repository, payload);
  if (!response || typeof response !== "object") {
    throw new ControllerError(
      "CHECK_PUBLISH_FAILED",
      "GitHub check run response is empty",
    );
  }
  if (response.head_sha && response.head_sha !== payload.head_sha) {
    throw new ControllerError(
      "CHECK_PUBLISH_FAILED",
      `check run head ${response.head_sha} does not match ${payload.head_sha}`,
    );
  }
  if (response.name && response.name !== payload.name) {
    throw new ControllerError(
      "CHECK_PUBLISH_FAILED",
      `check run name ${response.name} does not match ${payload.name}`,
    );
  }
  return { payload, response };
}

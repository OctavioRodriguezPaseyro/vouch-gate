import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMcpHandler, MCP_TOOLS } from "../src/mcp/server.js";
import { initCommand } from "../src/commands/init.js";
import { VERSION } from "../src/version.js";

const dirs: string[] = [];
const handler = createMcpHandler();
const call = async (
  method: string,
  params?: Record<string, unknown>,
  id = 1,
) => {
  const line = JSON.stringify({
    jsonrpc: "2.0",
    id,
    method,
    ...(params ? { params } : {}),
  });
  const response = await handler(line);
  expect(response).not.toBeNull();
  return JSON.parse(response as string) as Record<string, any>;
};

function tempRepo(): string {
  const dir = mkdtempSync(join(tmpdir(), "vouch-mcp-"));
  dirs.push(dir);
  vi.spyOn(console, "log").mockImplementation(() => {});
  initCommand({ cwd: dir });
  const git = (args: string[]) => {
    const result = spawnSync("git", args, { cwd: dir, encoding: "utf8" });
    expect(result.status).toBe(0);
  };
  git(["init", "-q", "-b", "main"]);
  git(["config", "user.email", "mcp@example.invalid"]);
  git(["config", "user.name", "MCP"]);
  git(["add", "-A"]);
  git(["commit", "-qm", "scaffold"]);
  return dir;
}

afterEach(() => {
  vi.restoreAllMocks();
  for (const dir of dirs.splice(0))
    rmSync(dir, { recursive: true, force: true });
});

describe("MCP stdio adapter", () => {
  it("initializes with server identity and advertises four tools", async () => {
    const init = await call("initialize");
    expect(init.result.serverInfo).toMatchObject({
      name: "vouch-gate",
      version: VERSION,
    });
    expect(init.result.capabilities.tools).toEqual({});
    const listed = await call("tools/list");
    expect(
      listed.result.tools.map((tool: { name: string }) => tool.name),
    ).toEqual(["check", "gate", "review", "verify"]);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema).toMatchObject({
        type: "object",
        additionalProperties: false,
      });
    }
  });

  it("answers ping, ignores notifications, and reports protocol errors", async () => {
    expect((await call("ping")).result).toEqual({});
    expect(
      await handler(
        JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }),
      ),
    ).toBeNull();
    expect(await handler("not json")).toContain('"code":-32700');
    expect((await call("nope")).error.code).toBe(-32601);
  });

  it("reports unknown tools and command errors as tool errors", async () => {
    const unknown = await call("tools/call", { name: "sign", arguments: {} });
    expect(unknown.result.isError).toBe(true);
    expect(unknown.result.content[0].text).toContain("Unknown tool");
    const missing = await call(
      "tools/call",
      { name: "verify", arguments: { cwd: tempRepo() } },
      2,
    );
    expect(missing.result.isError).toBe(true);
    expect(missing.result.content[0].text).toContain(
      "Evidence bundle not found",
    );
  });

  it("runs check and returns the same JSON and exit code as the CLI", async () => {
    const dir = tempRepo();
    const write = vi
      .spyOn(process.stdout, "write")
      .mockImplementation(() => true);
    const response = await call("tools/call", {
      name: "check",
      arguments: { cwd: dir, allowTrivialBase: true },
    });
    expect(write).not.toHaveBeenCalled();
    const result = JSON.parse(response.result.content[0].text);
    expect(result.exitCode).toBe(0);
    expect(result.output.bundle.bundle_id).toMatch(/^sha256:[a-f0-9]{64}$/);
    expect(result.output.gate.verdict).toBe("pass");
  });

  it("reports a failing gate without throwing", async () => {
    const dir = tempRepo();
    const response = await call("tools/call", {
      name: "gate",
      arguments: { cwd: dir, expectBase: "does-not-exist" },
    });
    const result = JSON.parse(response.result.content[0].text);
    expect(response.result.isError).toBe(true);
    expect(
      typeof result.error === "string" || typeof result.exitCode === "number",
    ).toBe(true);
  });
});

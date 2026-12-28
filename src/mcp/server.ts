/**
 * Thin MCP (stdio JSON-RPC) adapter over the existing commands.
 * It is a view of the CLI, not a second source of truth: every tool calls the
 * same command function and reports its exit code. No signing or approval.
 */
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { checkCommand } from "../commands/check.js";
import { gateCommand } from "../commands/gate.js";
import { reviewCommand } from "../commands/review.js";
import { verifyCommand } from "../commands/verify.js";
import { configPaths } from "../core/config.js";
import { resolveVouchDir } from "../core/paths.js";
import { GateResultSchema } from "../schema/index.js";
import { VERSION } from "../version.js";

type Args = Record<string, unknown>;
interface Request {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Args;
}

export interface McpOptions {
  cwd?: string;
}

const str = (value: unknown): string | undefined =>
  typeof value === "string" ? value : undefined;
const bool = (value: unknown): boolean | undefined =>
  typeof value === "boolean" ? value : undefined;
const list = (value: unknown): string[] | undefined =>
  Array.isArray(value) && value.every((item) => typeof item === "string")
    ? (value as string[])
    : undefined;
const isArgs = (value: unknown): value is Args =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const STRING = { type: "string" } as const;
const BOOLEAN = { type: "boolean" } as const;
const STRINGS = { type: "array", items: STRING } as const;
const shape = (properties: Record<string, unknown>) => ({
  type: "object",
  properties,
  additionalProperties: false,
});
const SCOPE = { cwd: STRING, vouchDir: STRING };

export const MCP_TOOLS = [
  {
    name: "check",
    description: "Run selected claims and gate them in one step.",
    inputSchema: shape({
      ...SCOPE,
      all: BOOLEAN,
      base: STRING,
      claims: STRINGS,
      task: STRING,
      postMerge: BOOLEAN,
      allowDirty: BOOLEAN,
      allowTrivialBase: BOOLEAN,
    }),
  },
  {
    name: "gate",
    description: "Evaluate the current evidence bundle against policy.",
    inputSchema: shape({
      ...SCOPE,
      bundle: STRING,
      task: STRING,
      expectBase: STRING,
      postMerge: BOOLEAN,
      allowDirty: BOOLEAN,
      allowTrivialBase: BOOLEAN,
      signature: STRING,
      trustKey: STRING,
      requireSignature: BOOLEAN,
    }),
  },
  {
    name: "review",
    description: "Render the human review for the current bundle.",
    inputSchema: shape({ ...SCOPE, bundle: STRING }),
  },
  {
    name: "verify",
    description: "Verify bundle hashes, artifacts, commit, or a git note.",
    inputSchema: shape({
      ...SCOPE,
      bundle: STRING,
      notesRef: STRING,
      commit: STRING,
      expectBase: STRING,
      signature: STRING,
      trustKey: STRING,
      requireSignature: BOOLEAN,
    }),
  },
];

const rpcResult = (id: string | number | null, result: unknown): string =>
  JSON.stringify({ jsonrpc: "2.0", id, result });
const rpcError = (
  id: string | number | null,
  code: number,
  message: string,
): string => JSON.stringify({ jsonrpc: "2.0", id, error: { code, message } });
const toolResult = (value: unknown, isError = false) => ({
  content: [{ type: "text", text: JSON.stringify(value) }],
  ...(isError ? { isError: true } : {}),
});

/** Capture command output so it cannot corrupt the JSON-RPC stream. */
async function captured<T>(
  fn: () => Promise<T> | T,
): Promise<{ value: T; out: string; err: string }> {
  const log = console.log;
  const error = console.error;
  const out: string[] = [];
  const err: string[] = [];
  console.log = (...items: unknown[]) => out.push(items.map(String).join(" "));
  console.error = (...items: unknown[]) =>
    err.push(items.map(String).join(" "));
  try {
    return { value: await fn(), out: out.join("\n"), err: err.join("\n") };
  } finally {
    console.log = log;
    console.error = error;
  }
}

async function callTool(
  name: string,
  args: Args,
  options: McpOptions,
): Promise<ReturnType<typeof toolResult>> {
  if (!MCP_TOOLS.some((tool) => tool.name === name)) {
    return toolResult({ error: `Unknown tool: ${name}` }, true);
  }
  const common = {
    cwd: str(args.cwd) ?? options.cwd,
    vouchDir: str(args.vouchDir),
  };
  try {
    if (name === "check") {
      const { value: code, out } = await captured(() =>
        checkCommand({
          ...common,
          all: bool(args.all),
          base: str(args.base),
          claims: list(args.claims),
          task: str(args.task),
          postMerge: bool(args.postMerge),
          allowDirty: bool(args.allowDirty),
          allowTrivialBase: bool(args.allowTrivialBase),
          json: true,
        }),
      );
      let output: unknown = out;
      try {
        output = JSON.parse(out);
      } catch {
        // Keep raw output when a command could not produce its JSON summary.
      }
      return toolResult({ exitCode: code, output }, code !== 0);
    }
    if (name === "gate") {
      const code = await gateCommand({
        ...common,
        bundle: str(args.bundle),
        task: str(args.task),
        expectBase: str(args.expectBase),
        postMerge: bool(args.postMerge),
        allowDirty: bool(args.allowDirty),
        allowTrivialBase: bool(args.allowTrivialBase),
        signature: str(args.signature),
        trustKey: str(args.trustKey),
        requireSignature: bool(args.requireSignature),
        silent: true,
      });
      const { vouchDir, repoRoot } = resolveVouchDir(common);
      const gatePath = configPaths(repoRoot, vouchDir).gatePath;
      let gate: unknown = null;
      if (existsSync(gatePath)) {
        const parsed = GateResultSchema.safeParse(
          JSON.parse(readFileSync(gatePath, "utf8")),
        );
        if (parsed.success) gate = parsed.data;
      }
      return toolResult({ exitCode: code, gate }, code !== 0);
    }
    if (name === "review") {
      const dir = mkdtempSync(join(tmpdir(), "vouch-mcp-"));
      try {
        const outPath = join(dir, "review.md");
        const code = reviewCommand({
          ...common,
          bundle: str(args.bundle),
          out: outPath,
        });
        const review = existsSync(outPath) ? readFileSync(outPath, "utf8") : "";
        return toolResult({ exitCode: code, review }, code !== 0);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    }
    const {
      value: code,
      out,
      err,
    } = await captured(() =>
      verifyCommand({
        ...common,
        bundle: str(args.bundle),
        notesRef: str(args.notesRef),
        commit: str(args.commit),
        expectBase: str(args.expectBase),
        signature: str(args.signature),
        trustKey: str(args.trustKey),
        requireSignature: bool(args.requireSignature),
      }),
    );
    return toolResult({ exitCode: code, output: out || err }, code !== 0);
  } catch (error) {
    return toolResult(
      { error: error instanceof Error ? error.message : String(error) },
      true,
    );
  }
}

/** Pure JSON-RPC handler: one input line in, one response line or null. */
export function createMcpHandler(
  options: McpOptions = {},
): (line: string) => Promise<string | null> {
  return async (line) => {
    let request: Request;
    try {
      request = JSON.parse(line) as Request;
    } catch {
      return rpcError(null, -32700, "Parse error");
    }
    if (
      typeof request !== "object" ||
      request === null ||
      Array.isArray(request)
    ) {
      return rpcError(null, -32600, "Invalid Request");
    }
    if (request.jsonrpc !== undefined && request.jsonrpc !== "2.0") {
      return rpcError(request.id ?? null, -32600, "Invalid Request");
    }
    const id = request.id ?? null;
    if (id === null) return null; // notification
    switch (request.method) {
      case "initialize":
        return rpcResult(id, {
          protocolVersion: "2024-11-05",
          capabilities: { tools: {} },
          serverInfo: { name: "vouch-gate", version: VERSION },
        });
      case "ping":
        return rpcResult(id, {});
      case "tools/list":
        return rpcResult(id, { tools: MCP_TOOLS });
      case "tools/call": {
        const params = isArgs(request.params) ? request.params : {};
        return rpcResult(
          id,
          await callTool(
            str(params.name) ?? "",
            isArgs(params.arguments) ? params.arguments : {},
            options,
          ),
        );
      }
      default:
        return rpcError(id, -32601, `Method not found: ${request.method}`);
    }
  };
}

/** Serve newline-delimited JSON-RPC on stdin/stdout. */
export function startMcpServer(options: McpOptions = {}): void {
  const handler = createMcpHandler(options);
  const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
  let chain = Promise.resolve();
  input.on("line", (line) => {
    if (!line.trim()) return;
    chain = chain
      .then(() => handler(line))
      .then((response) => {
        if (response !== null) process.stdout.write(`${response}\n`);
      });
  });
}

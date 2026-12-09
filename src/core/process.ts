import { spawn, spawnSync } from "node:child_process";

export interface ProcessOptions {
  cwd: string;
  env?: NodeJS.ProcessEnv;
  timeoutMs?: number;
  shell?: boolean;
}

export interface ProcessResult {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  signal: NodeJS.Signals | null;
  timedOut: boolean;
  error?: string;
}

function killTree(
  child: ReturnType<typeof spawn>,
  signal: NodeJS.Signals,
): void {
  if (child.pid === undefined) return;
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
      stdio: "ignore",
    });
    return;
  }
  try {
    process.kill(-child.pid, signal);
  } catch {
    try {
      child.kill(signal);
    } catch {
      // The process already exited.
    }
  }
}

/**
 * Small process runner. Vouch only needs capture, exit code, timeout, and a
 * shell flag; keeping this local avoids a large dependency tree.
 */
export function runProcess(
  command: string,
  args: string[],
  options: ProcessOptions,
): Promise<ProcessResult> {
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      env: options.env,
      shell: options.shell ?? false,
      stdio: ["ignore", "pipe", "pipe"],
      detached: process.platform !== "win32",
    });

    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let settled = false;
    const maxCapture = 10 * 1024 * 1024;

    const capture = (current: string, chunk: Buffer): string =>
      current.length >= maxCapture
        ? current
        : current +
          chunk.toString("utf8").slice(0, maxCapture - current.length);

    child.stdout?.on("data", (chunk: Buffer) => {
      stdout = capture(stdout, chunk);
    });
    child.stderr?.on("data", (chunk: Buffer) => {
      stderr = capture(stderr, chunk);
    });

    let killTimer: NodeJS.Timeout | undefined;
    const timer = options.timeoutMs
      ? setTimeout(() => {
          timedOut = true;
          killTree(child, "SIGTERM");
          killTimer = setTimeout(() => killTree(child, "SIGKILL"), 1000);
          killTimer.unref();
        }, options.timeoutMs)
      : undefined;
    timer?.unref();

    const finish = (result: ProcessResult): void => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      if (killTimer) clearTimeout(killTimer);
      resolve(result);
    };

    child.on("error", (error) => {
      finish({
        stdout,
        stderr,
        exitCode: null,
        signal: null,
        timedOut,
        error: error.message,
      });
    });

    child.on("close", (exitCode, signal) => {
      finish({ stdout, stderr, exitCode, signal, timedOut });
    });
  });
}

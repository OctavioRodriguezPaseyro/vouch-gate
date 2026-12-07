import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { VouchError } from "./errors.js";
import { runProcess } from "./process.js";

export const DEFAULT_NOTES_REF = "refs/notes/vouch";

export async function readNote(
  repoRoot: string,
  notesRef: string,
  commit: string,
): Promise<string | null> {
  const result = await runProcess(
    "git",
    ["notes", "--ref", notesRef, "show", commit],
    { cwd: repoRoot },
  );
  if (result.exitCode !== 0) return null;
  return result.stdout;
}

export async function writeNote(
  repoRoot: string,
  notesRef: string,
  commit: string,
  content: string,
): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), "vouch-note-"));
  const path = join(dir, "note.json");
  try {
    writeFileSync(path, content);
    const result = await runProcess(
      "git",
      ["notes", "--ref", notesRef, "add", "-f", "-F", path, commit],
      { cwd: repoRoot },
    );
    if (result.exitCode !== 0) {
      throw new VouchError(
        `git notes write failed: ${result.stderr.trim() || result.stdout.trim()}`,
      );
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

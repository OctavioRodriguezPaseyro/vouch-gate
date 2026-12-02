import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { canonicalJson } from "./canonical.js";

export function sha256(data: string | Buffer): string {
  return createHash("sha256").update(data).digest("hex");
}

export function sha256File(path: string): string {
  return sha256(readFileSync(path));
}

export function hashObject(value: unknown): string {
  return `sha256:${sha256(canonicalJson(value))}`;
}

import { readFileSync } from "node:fs";
import YAML from "yaml";
import type { Schema, SchemaError } from "../schema/validate.js";
import { VouchError } from "./errors.js";
import { displayPath } from "./paths.js";

export function formatSchemaIssues(error: SchemaError): string[] {
  return error.issues.map((issue) => {
    const path = issue.path.length > 0 ? issue.path.join(".") : "<root>";
    return `${path}: ${issue.message}`;
  });
}

export function parseYamlText<T>(
  text: string,
  schema: Schema<T>,
  source: string,
): T {
  let raw: unknown;
  try {
    raw = YAML.parse(text);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new VouchError(`Invalid YAML in ${source}: ${message}`);
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new VouchError(
      `Invalid configuration in ${source}`,
      2,
      formatSchemaIssues(parsed.error),
    );
  }
  return parsed.data;
}

export function readYamlFile<T>(
  path: string,
  schema: Schema<T>,
  repoRoot: string,
): T {
  const text = readFileSync(path, "utf8");
  return parseYamlText(text, schema, displayPath(repoRoot, path));
}

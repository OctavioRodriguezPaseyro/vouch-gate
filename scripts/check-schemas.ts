import { readFileSync } from "node:fs";
import { join } from "node:path";

const files = [
  "claims.schema.json",
  "change.schema.json",
  "policy.schema.json",
  "evidence.schema.json",
  "gate.schema.json",
];

const root = join(process.cwd(), "schema");
let failed = false;

for (const file of files) {
  const path = join(root, file);
  try {
    const parsed = JSON.parse(readFileSync(path, "utf8")) as {
      $schema?: unknown;
      type?: unknown;
      properties?: unknown;
      additionalProperties?: unknown;
    };
    if (parsed.$schema !== "https://json-schema.org/draft/2020-12/schema") {
      console.error(`${file}: expected draft 2020-12 $schema`);
      failed = true;
    }
    if (parsed.type !== "object") {
      console.error(`${file}: expected a top-level object schema`);
      failed = true;
    }
    if (
      typeof parsed.properties !== "object" ||
      parsed.properties === null ||
      Array.isArray(parsed.properties)
    ) {
      console.error(`${file}: expected a top-level properties object`);
      failed = true;
    }
    if (parsed.additionalProperties !== false) {
      console.error(`${file}: expected additionalProperties: false`);
      failed = true;
    }
  } catch (error) {
    console.error(
      `${file}: ${error instanceof Error ? error.message : String(error)}`,
    );
    failed = true;
  }
}

if (failed) process.exit(1);
console.log("Checked-in JSON Schemas are valid.");

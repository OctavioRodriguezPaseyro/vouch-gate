import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Ajv2020, type AnySchema } from "ajv/dist/2020.js";

const files = [
  "claims.schema.json",
  "change.schema.json",
  "policy.schema.json",
  "evidence.schema.json",
  "gate.schema.json",
];

const fixtures = [
  ["claims.schema.json", "claims.valid.json", "claims.invalid.json"],
  ["change.schema.json", "change.valid.json", "change.invalid.json"],
  ["policy.schema.json", "policy.valid.json", "policy.invalid.json"],
  ["evidence.schema.json", "evidence.valid.json", "evidence.invalid.json"],
  ["gate.schema.json", "gate.valid.json", "gate.invalid.json"],
] as const;

const root = join(process.cwd(), "schema");
const fixtureRoot = join(process.cwd(), "tests", "fixtures", "schema");
const ajv = new Ajv2020({ allErrors: true, strict: false });
let failed = false;

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, "utf8"));
}

for (const file of files) {
  const path = join(root, file);
  try {
    const parsed = readJson(path) as {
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
    ajv.compile(parsed as AnySchema);
  } catch (error) {
    console.error(
      `${file}: ${error instanceof Error ? error.message : String(error)}`,
    );
    failed = true;
  }
}

for (const [schemaFile, validFile, invalidFile] of fixtures) {
  try {
    const schema = readJson(join(root, schemaFile)) as AnySchema;
    const validate = ajv.compile(schema);
    if (!validate(readJson(join(fixtureRoot, validFile)))) {
      console.error(
        `${validFile}: expected valid, got ${ajv.errorsText(validate.errors)}`,
      );
      failed = true;
    }
    if (validate(readJson(join(fixtureRoot, invalidFile)))) {
      console.error(
        `${invalidFile}: expected invalid, but the schema accepted it`,
      );
      failed = true;
    }
  } catch (error) {
    console.error(
      `${schemaFile} fixtures: ${error instanceof Error ? error.message : String(error)}`,
    );
    failed = true;
  }
}

if (failed) process.exit(1);
console.log("Checked-in JSON Schemas are valid and match their fixtures.");

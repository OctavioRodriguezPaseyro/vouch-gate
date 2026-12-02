import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import {
  ClaimsFileSchema,
  ChangeFileSchema,
  EvidenceBundleSchema,
  GateResultSchema,
  PolicySchema,
} from "../src/schema/index.js";

const outDir = join(process.cwd(), "schema");
mkdirSync(outDir, { recursive: true });

const schemas = {
  "claims.schema": { schema: ClaimsFileSchema, io: "input" },
  "change.schema": { schema: ChangeFileSchema, io: "input" },
  "policy.schema": { schema: PolicySchema, io: "input" },
  "evidence.schema": { schema: EvidenceBundleSchema, io: "output" },
  "gate.schema": { schema: GateResultSchema, io: "output" },
} as const;

for (const [name, entry] of Object.entries(schemas)) {
  const json = z.toJSONSchema(entry.schema, {
    target: "draft-2020-12",
    io: entry.io,
    unrepresentable: "any",
  });
  const path = join(outDir, `${name}.json`);
  writeFileSync(path, `${JSON.stringify(json, null, 2)}\n`);
  console.log(`wrote ${path}`);
}

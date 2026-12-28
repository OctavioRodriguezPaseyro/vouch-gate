import { mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runPrototype } from "./supervisor.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const outDir = mkdtempSync(join(tmpdir(), "vouch-self-gate-timeout-"));
const countEvidence = () =>
  readdirSync(outDir).filter((name) => name.startsWith("authorized-")).length;
const before = countEvidence();
const startedAt = Date.now();

try {
  await runPrototype({
    checkPath: join(HERE, "checks", "hang.sh"),
    checkName: "timeout-30s",
    outDir,
    timeoutMs: 30_000,
  });
  console.error("expected a timeout, but authorized evidence was written");
  process.exit(1);
} catch (error) {
  if (!/timed out|reported a timeout/.test(error.message)) {
    console.error(`unexpected timeout error: ${error.message}`);
    process.exit(1);
  }
  if (countEvidence() !== before) {
    console.error("timeout wrote authorized evidence");
    process.exit(1);
  }
  console.log(
    `timeout rejected after ~${Date.now() - startedAt}ms; no evidence written`,
  );
  console.log(`reason: ${error.message}`);
}

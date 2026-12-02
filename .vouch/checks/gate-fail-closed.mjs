import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { emit, fixture, makeRepo, removeRepo, vouch } from "./lib/meta.mjs";

const { data } = fixture(
  new URL("../fixtures/gate-fail-closed/good.json", import.meta.url),
);
const repo = makeRepo({ normalOk: false });

try {
  const run = vouch(repo, ["run", "--base", "HEAD"]);
  const gate = vouch(repo, ["gate"]);
  const gatePath = join(repo, ".vouch", "gate.json");
  const gateResult = existsSync(gatePath)
    ? JSON.parse(readFileSync(gatePath, "utf8"))
    : null;
  const codes = (gateResult?.reasons ?? []).map((reason) => reason.code);

  if (
    gateResult?.verdict !== data.expectVerdict ||
    !codes.includes(data.expectCode)
  ) {
    emit(
      "fail",
      "GATE_FAIL_CLOSED_VIOLATION",
      `expected ${data.expectVerdict} with ${data.expectCode}, got ${gateResult?.verdict ?? "missing"} with ${codes.join(";") || "no codes"}`,
      { run: run.status, gate: gate.status, codes },
    );
  }

  emit(
    "pass",
    "OK",
    `gate returned ${gateResult.verdict} with ${data.expectCode}`,
    { codes },
  );
} finally {
  removeRepo(repo);
}

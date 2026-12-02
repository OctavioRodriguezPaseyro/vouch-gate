import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { emit, fixture, makeRepo, removeRepo, vouch } from "./lib/meta.mjs";

const { data } = fixture(
  new URL("../fixtures/bundle-integrity/good.json", import.meta.url),
);
const repo = makeRepo({ normalOk: true });

try {
  const run = vouch(repo, ["run", "--base", "HEAD"]);
  if (run.status !== 0) {
    emit("error", "BUNDLE_RUN_FAILED", `vouch run failed: ${run.stderr}`);
  }

  const bundlePath = join(repo, ".vouch", "evidence.json");
  const baseline = vouch(repo, [
    "verify",
    "--bundle",
    ".vouch/evidence.json",
  ]);
  if (baseline.status !== 0) {
    emit(
      "fail",
      "BUNDLE_BASELINE_REJECTED",
      `a valid bundle was rejected: ${baseline.stderr}`,
    );
  }

  const bundle = JSON.parse(readFileSync(bundlePath, "utf8"));
  bundle.claims[0].summary = "tampered after the bundle was written";
  writeFileSync(bundlePath, JSON.stringify(bundle, null, 2));

  const tampered = vouch(repo, [
    "verify",
    "--bundle",
    ".vouch/evidence.json",
  ]);
  const expectedRejection = data.expectVerify === "fail";

  if (expectedRejection && tampered.status === 0) {
    emit(
      "fail",
      "BUNDLE_TAMPER_ACCEPTED",
      "a tampered bundle was accepted by vouch verify",
    );
  }
  if (!expectedRejection && tampered.status !== 0) {
    emit(
      "fail",
      "BUNDLE_TAMPER_REJECTED",
      "the fixture expected the tampered bundle to be accepted",
    );
  }

  emit("pass", "OK", "a tampered bundle is rejected by vouch verify", {
    baseline: baseline.status,
    tampered: tampered.status,
  });
} finally {
  removeRepo(repo);
}

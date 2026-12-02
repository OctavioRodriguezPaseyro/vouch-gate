import { emit, fixture, makeRepo, removeRepo, vouch } from "./lib/meta.mjs";

const { data } = fixture(
  new URL("../fixtures/validate-honesty/good.json", import.meta.url),
);
const repo = makeRepo({ normalOk: true, withCalibration: true });

try {
  const result = vouch(repo, ["validate"]);
  const output = `${result.stdout}\n${result.stderr}`;
  const contains = output.includes(data.mustContain);
  const forbidden = data.mustNotMatch
    ? new RegExp(data.mustNotMatch).test(output)
    : false;

  if (!contains || forbidden) {
    emit(
      "fail",
      "CALIBRATION_OVERCLAIM",
      `validate output did not match the honesty contract`,
      { contains, forbidden, output: output.slice(0, 800) },
    );
  }

  emit("pass", "OK", "validate reports calibration as configured, not executed", {
    output: output.slice(0, 800),
  });
} finally {
  removeRepo(repo);
}

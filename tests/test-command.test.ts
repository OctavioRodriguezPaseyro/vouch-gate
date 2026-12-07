import { describe, expect, it } from "vitest";
import { parseJestReport } from "../src/commands/test.js";

describe("parseJestReport", () => {
  it("passes when enough tests pass", () => {
    const result = parseJestReport(
      { numPassedTests: 3, numFailedTests: 0, numPendingTests: 0 },
      3,
    );
    expect(result.status).toBe("pass");
    expect(result.metrics.tests).toBe(3);
    expect(result.failing).toEqual([]);
  });

  it("fails and reports the failing test names", () => {
    const result = parseJestReport(
      {
        numPassedTests: 1,
        numFailedTests: 1,
        testResults: [
          {
            assertionResults: [
              { fullName: "suite > passes", status: "passed" },
              { fullName: "suite > fails", status: "failed" },
            ],
          },
        ],
      },
      1,
    );
    expect(result.status).toBe("fail");
    expect(result.code).toBe("TEST_FAILED");
    expect(result.failing).toEqual(["suite > fails"]);
  });

  it("errors when the filter matched fewer than the minimum", () => {
    const result = parseJestReport({ numPassedTests: 0, numFailedTests: 0 }, 3);
    expect(result.status).toBe("error");
    expect(result.code).toBe("NOT_ENOUGH_TESTS");
  });

  it("counts pending tests separately and requires real tests", () => {
    const result = parseJestReport(
      { numPassedTests: 0, numFailedTests: 0, numPendingTests: 2 },
      1,
    );
    expect(result.status).toBe("error");
    expect(result.metrics.pending).toBe(2);
  });
});

import { describe, expect, it } from "vitest";
import { createColors } from "../src/core/colors.js";

describe("colors", () => {
  it("wraps text when enabled", () => {
    const colors = createColors(true);
    expect(colors.red("x")).toBe("\u001b[31mx\u001b[0m");
    expect(colors.green("x")).toBe("\u001b[32mx\u001b[0m");
    expect(colors.yellow("x")).toBe("\u001b[33mx\u001b[0m");
    expect(colors.dim("x")).toBe("\u001b[2mx\u001b[0m");
    expect(colors.bold("x")).toBe("\u001b[1mx\u001b[0m");
  });

  it("leaves text unchanged when disabled", () => {
    const colors = createColors(false);
    expect(colors.red("x")).toBe("x");
    expect(colors.green("x")).toBe("x");
    expect(colors.dim("x")).toBe("x");
  });
});

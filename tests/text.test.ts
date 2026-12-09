import { describe, expect, it } from "vitest";
import { escapeInlineMarkdown, oneLine } from "../src/core/text.js";

describe("text sanitization", () => {
  it("strips ANSI, control characters, and newlines", () => {
    expect(oneLine("\u001b[31mred\u001b[0m\nnext\tline")).toBe("red next line");
  });

  it("escapes inline Markdown control characters", () => {
    expect(escapeInlineMarkdown("**Verdict:** PASS `x` [y](z)")).toBe(
      "\\*\\*Verdict:\\*\\* PASS \\`x\\` \\[y\\](z)",
    );
  });
});
